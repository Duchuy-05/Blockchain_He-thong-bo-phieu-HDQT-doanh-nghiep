import { readEvents } from "../../services/events";
import { useEffect, useState, type FormEvent } from "react";
import { Link, useParams, useLocation } from "react-router-dom";
import { useApp } from "../../hooks/useApp";
import { contracts, rpc } from "../../lib/contracts";
import { getItem } from "../../services/voting";
import { shares, date, states, percent } from "../../lib/format";
import type { Item, Candidate } from "../../types/voting";
export default function ProposalDetail() {
  const { id } = useParams();
  const kind = useLocation().pathname.startsWith("/elections")
    ? "election"
    : "proposal";
  const { wallet, data, transact, busy, setError, tx } = useApp();
  const [item, setItem] = useState<Item | null>(null);
  const [error, setLocalError] = useState("");
  const [power, setPower] = useState(0n);
  const [voted, setVoted] = useState(false);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [selected, setSelected] = useState<number[]>([]);
  const [winners, setWinners] = useState<number[]>([]);
  const [history, setHistory] = useState<
    { hash: string; block: number; account: string; choice: string }[]
  >([]);
  useEffect(() => {
    let live = true;
    setItem(null);
    setLocalError("");
    const load = async () => {
      try {
        if (!id || !/^\d+$/.test(id) || BigInt(id) < 1n)
          throw Error("Không tìm thấy cuộc biểu quyết.");
        const item = await getItem(kind, BigInt(id));
        const { token, voting } = contracts();
        const power = wallet.account
          ? await token.getPastVotes(wallet.account, item.snapshotBlock)
          : 0n;
        const voted = wallet.account
          ? await (kind === "proposal"
              ? voting.hasVoted(id, wallet.account)
              : voting.hasVotedElection(id, wallet.account))
          : false;
        const candidates =
          kind === "election" ? await voting.getCandidates(id) : [];
        const winners =
          kind === "election" ? (await voting.getWinners(id)).map(Number) : [];
        if (live) {
          setItem(item);
          setPower(power);
          setVoted(voted);
          setCandidates(
            candidates.map((c: any) => ({ name: c.name, votes: c.votes })),
          );
          setWinners(winners);
        }
        try {
          const filter =
            kind === "proposal"
              ? voting.filters.VoteCast(id)
              : voting.filters.ElectionVoteCast(id);
          const logs = await readEvents(voting, filter);
          if (live)
            setHistory(
              logs.map((l: any) => ({
                hash: l.transactionHash,
                block: l.blockNumber,
                account: l.args.voter,
                choice:
                  kind === "proposal"
                    ? ["Không đồng ý", "Đồng ý", "Trắng"][Number(l.args.choice)]
                    : `Ứng viên ${[...l.args.choices].map((x: any) => Number(x) + 1).join(", ")}`,
              })),
            );
        } catch {
          if (live) setHistory([]);
        }
      } catch (e: any) {
        if (live) setLocalError(e.reason || e.message);
      }
    };
    load();
    const timer = setInterval(load, 8000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [kind, id, wallet.account, wallet.revision, tx.state]);
  async function edit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const f = new FormData(event.currentTarget);
    try {
      const title = String(f.get("title")).trim(),
        description = String(f.get("description")),
        start = Math.floor(new Date(String(f.get("start"))).getTime() / 1000),
        end = Math.floor(new Date(String(f.get("end"))).getTime() / 1000),
        q = Number(f.get("quorum"));
      const block = await rpc.getBlock("latest");
      if (
        !title ||
        !block ||
        start <= block.timestamp ||
        end <= start ||
        q < 1 ||
        q > 100
      )
        throw Error("Thông tin cập nhật không hợp lệ.");
      const names = String(f.get("candidates") || "")
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean);
      const seats = Number(f.get("seats"));
      await transact(({ voting }) =>
        kind === "proposal"
          ? voting.updateProposal(id, title, description, start, end, q)
          : voting.updateElection(
              id,
              title,
              description,
              names,
              seats,
              start,
              end,
              q,
            ),
      );
    } catch (e: any) {
      setError(e.message);
    }
  }
  if (error)
    return (
      <div className="empty">
        <h2>Không thể mở cuộc biểu quyết</h2>
        <p>{error}</p>
        <Link to="/">Về tổng quan</Link>
      </div>
    );
  if (!item) return <div className="empty">Đang đọc dữ liệu blockchain…</div>;
  const canVote =
    wallet.account &&
    item.state === 1 &&
    !voted &&
    power > 0n &&
    !data.paused &&
    !busy;
  const total = item.participation;
  const allowCancel =
    item.state < 2 && (data.admin || (data.secretary && item.state === 0));
  const timeInput = (n: bigint) => {
    const d = new Date(Number(n) * 1000);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);
  };
  return (
    <section className="page">
      <Link className="back" to="/">
        ← Tổng quan
      </Link>
      <div className="section-head">
        <p className="eyebrow">
          {kind === "proposal" ? "NGHỊ QUYẾT" : "BẦU HĐQT"} / #{id}
        </p>
        <span className={`badge state-${item.state}`}>
          {states[item.state]}
        </span>
      </div>
      <h1 className="detail-title">{item.title}</h1>
      <div className="detail-grid">
        <div>
          <div className="panel">
            <h2>Nội dung</h2>
            <p className="description">
              {item.description || "Chưa có mô tả."}
            </p>
            <dl className="metadata">
              <dt>Snapshot</dt>
              <dd>Block {item.snapshotBlock.toString()}</dd>
              <dt>Bắt đầu</dt>
              <dd>{date(item.startTime)}</dd>
              <dt>Kết thúc</dt>
              <dd>{date(item.endTime)}</dd>
              <dt>Quorum tối thiểu</dt>
              <dd>{shares(item.quorumVotes)} cổ phần</dd>
              {kind === "election" && (
                <>
                  <dt>Số ghế</dt>
                  <dd>{item.seatCount}</dd>
                </>
              )}
            </dl>
          </div>
          <div className="panel">
            <h2>
              {kind === "proposal" ? "Ghi nhận lựa chọn" : "Lựa chọn ứng viên"}
            </h2>
            <p>
              Quyền của ví tại snapshot: <strong>{shares(power)}</strong> cổ
              phần
            </p>
            {!wallet.account && (
              <p className="hint">
                Kết nối Rabby để kiểm tra quyền và bỏ phiếu.
              </p>
            )}
            {voted && (
              <p className="notice">Ví đã bỏ phiếu. Không thể đổi lựa chọn.</p>
            )}
            {wallet.account && power === 0n && (
              <p className="hint">
                Ví chưa có quyền tại snapshot. Delegate hoặc nhận cổ phần lúc
                này chỉ có tác dụng cho cuộc bầu sau.
              </p>
            )}
            {kind === "proposal" ? (
              <div className="vote-buttons">
                {["Không đồng ý", "Đồng ý", "Trắng"].map((label, choice) => (
                  <button
                    key={choice}
                    className={`button ${choice === 1 ? "" : "outline"}`}
                    disabled={!canVote}
                    onClick={() =>
                      transact(({ voting }) => voting.vote(id, choice))
                    }
                  >
                    {label}
                  </button>
                ))}
              </div>
            ) : (
              <>
                <p className="hint">
                  Chọn từ 1 đến {item.seatCount} ứng viên. Mỗi người nhận{" "}
                  {shares(power)} phiếu, mức tham gia chỉ tính ví một lần.
                </p>
                {candidates
                  .map((c, index) => ({ ...c, index }))
                  .sort((a, b) =>
                    item.state >= 2
                      ? a.votes > b.votes
                        ? -1
                        : a.votes < b.votes
                          ? 1
                          : 0
                      : a.index - b.index,
                  )
                  .map((c) => (
                    <label className="candidate" key={c.index}>
                      <input
                        type="checkbox"
                        checked={selected.includes(c.index)}
                        disabled={
                          !canVote ||
                          (!selected.includes(c.index) &&
                            selected.length >= item.seatCount)
                        }
                        onChange={(e) =>
                          setSelected((s) =>
                            e.target.checked
                              ? [...s, c.index]
                              : s.filter((n) => n !== c.index),
                          )
                        }
                      />
                      <span>{c.name}</span>
                      <strong>{shares(c.votes)}</strong>
                      {winners.includes(c.index) && (
                        <span className="badge">Trúng cử</span>
                      )}
                    </label>
                  ))}
                <button
                  className="button"
                  disabled={!canVote || selected.length === 0}
                  onClick={() =>
                    transact(({ voting }) => voting.voteElection(id, selected))
                  }
                >
                  Xác nhận {selected.length} ứng viên ↗
                </button>
              </>
            )}
            {item.state !== 1 && (
              <p className="hint">Cuộc biểu quyết hiện không mở nhận phiếu.</p>
            )}
            <p className="hint">
              Rabby hiển thị phí gas trước khi ký. Lá phiếu và địa chỉ ví công
              khai trên blockchain.
            </p>
          </div>
        </div>
        <aside className="panel results">
          <p className="eyebrow">KẾT QUẢ TRÊN CHAIN</p>
          <h2>Mức tham gia</h2>
          <div className="result-number">
            {shares(total)}
            <small>cổ phần</small>
          </div>
          <div className="card-progress">
            <div
              style={{
                width: `${Math.min(100, Number(percent(total, item.quorumVotes)))}%`,
              }}
            />
          </div>
          <p className="hint">
            {percent(total, item.quorumVotes)}% ngưỡng quorum ·{" "}
            {total >= item.quorumVotes ? "Đã đạt" : "Chưa đạt"}
          </p>
          {kind === "proposal" && (
            <>
              {[
                ["Đồng ý", item.forVotes],
                ["Không đồng ý", item.againstVotes],
                ["Trắng", item.abstainVotes],
              ].map(([label, value]) => (
                <div className="result-row" key={String(label)}>
                  <span>{String(label)}</span>
                  <strong>{shares(value as bigint)}</strong>
                  <small>{percent(value as bigint, total)}%</small>
                </div>
              ))}
              <p className="hint">
                Phần trăm trên tổng trọng số đã bỏ phiếu. Thông qua khi hết hạn,
                đạt quorum và For &gt; Against. Phiếu trắng tính vào quorum.
              </p>
            </>
          )}
          {item.state === 6 && (
            <div className="notice warning">
              Hòa phiếu ở ghế cuối. Cần tổ chức bầu lại theo quy tắc đã công bố.
            </div>
          )}
        </aside>
      </div>
      {data.secretary && item.state === 0 && (
        <details className="panel">
          <summary>Sửa bản nháp · chỉ trước giờ bắt đầu</summary>
          <form className="form" onSubmit={edit}>
            <label>
              Tiêu đề
              <input name="title" defaultValue={item.title} required />
            </label>
            <label>
              Nội dung
              <textarea name="description" defaultValue={item.description} />
            </label>
            <div className="form-row">
              <label>
                Bắt đầu
                <input
                  name="start"
                  type="datetime-local"
                  defaultValue={timeInput(item.startTime)}
                  required
                />
              </label>
              <label>
                Kết thúc
                <input
                  name="end"
                  type="datetime-local"
                  defaultValue={timeInput(item.endTime)}
                  required
                />
              </label>
            </div>
            <label>
              Quorum %
              <input
                name="quorum"
                type="number"
                min={1}
                max={100}
                required
                defaultValue={item.quorumPercent}
              />
            </label>
            {kind === "election" && (
              <>
                <label>
                  Ứng viên
                  <textarea
                    name="candidates"
                    defaultValue={candidates.map((c) => c.name).join("\n")}
                    required
                  />
                </label>
                <label>
                  Số ghế
                  <input
                    name="seats"
                    type="number"
                    min={1}
                    defaultValue={item.seatCount}
                  />
                </label>
              </>
            )}
            <button className="button" disabled={busy || data.paused}>
              Lưu thay đổi
            </button>
          </form>
        </details>
      )}
      {allowCancel && (
        <form
          className="panel inline-form"
          onSubmit={(e) => {
            e.preventDefault();
            const reason = String(
              new FormData(e.currentTarget).get("reason"),
            ).trim();
            if (reason)
              transact(({ voting }) =>
                kind === "proposal"
                  ? voting.cancelProposal(id, reason)
                  : voting.cancelElection(id, reason),
              );
          }}
        >
          <label>
            Lý do hủy
            <input
              name="reason"
              required
              placeholder="Ghi rõ lý do xử lý sự cố"
            />
          </label>
          <button className="button danger" disabled={busy}>
            Hủy cuộc biểu quyết
          </button>
        </form>
      )}
      <div className="panel">
        <h2>Lịch sử phiếu trên chain</h2>
        <p className="hint">
          Kết quả ở trên được đọc trực tiếp từ contract; lịch sử dưới đây tra từ
          event.
        </p>
        {history.length === 0 ? (
          <p className="hint">Chưa có phiếu hoặc RPC chưa trả được lịch sử.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Ví</th>
                  <th>Lựa chọn</th>
                  <th>Block</th>
                  <th>Transaction</th>
                </tr>
              </thead>
              <tbody>
                {history.map((h) => (
                  <tr key={h.hash}>
                    <td>
                      <code>{h.account}</code>
                    </td>
                    <td>{h.choice}</td>
                    <td>{h.block}</td>
                    <td>
                      <code>{h.hash}</code>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
