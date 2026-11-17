import { useState } from "react";
import { Link } from "react-router-dom";
import { useApp } from "../../hooks/useApp";
import { shares, states, date, percent } from "../../lib/format";
export default function Dashboard() {
  const { data, wallet, loading, transact, busy } = useApp();
  const [filter, setFilter] = useState("all");
  const [page, setPage] = useState(1);
  const filtered = data.items.filter(
    (i) => filter === "all" || String(i.state) === filter,
  );
  const visible = filtered.slice((page - 1) * 6, page * 6);
  return (
    <>
      <section className="hero">
        <div>
          <p className="eyebrow">CỔ PHẦN CỦA BẠN. TIẾNG NÓI CỦA BẠN.</p>
          <h1>
            Quản trị bằng
            <br />
            <em>sự đồng thuận.</em>
          </h1>
          <p className="intro">
            Biểu quyết nghị quyết và lựa chọn Hội đồng quản trị. Mỗi quyết định
            được ghi nhận, mỗi lá phiếu có thể kiểm chứng.
          </p>
          <div className="hero-actions">
            <a className="button" href="#ballots">
              Xem cuộc biểu quyết ↓
            </a>
            <span className="muted">Theo trọng số cổ phần tại snapshot</span>
          </div>
        </div>
        <div className="share-art" aria-label="Minh họa sổ cổ phần">
          <div className="art-top">
            COMPANY SHARE <span>ON-CHAIN</span>
          </div>
          <div className="art-number">
            1<span>cổ phần</span>
          </div>
          <div className="art-lines">
            <i />
            <i />
            <i />
            <i />
            <i />
          </div>
          <div className="art-bottom">
            = 1 đơn vị biểu quyết <span>CSH ↗</span>
          </div>
        </div>
      </section>
      <section className="stats" aria-label="Thống kê">
        <div>
          <span className="eyebrow">TỔNG CỔ PHẦN</span>
          <strong>
            {shares(data.supply)} <small>CSH</small>
          </strong>
        </div>
        <div>
          <span className="eyebrow">CỔ PHẦN CỦA BẠN</span>
          <strong>
            {wallet.account ? shares(data.balance) : "—"} <small>CSH</small>
          </strong>
        </div>
        <div>
          <span className="eyebrow">QUYỀN BIỂU QUYẾT HIỆN TẠI</span>
          <strong>{wallet.account ? shares(data.power) : "—"}</strong>
          {wallet.account && data.balance > data.power && (
            <button
              className="text-button"
              disabled={busy}
              onClick={() =>
                transact(({ token }) => token.delegate(wallet.account))
              }
            >
              Kích hoạt quyền biểu quyết ↗
            </button>
          )}
        </div>
        <div>
          <span className="eyebrow">TỔNG CUỘC BIỂU QUYẾT</span>
          <strong>
            {loading ? "—" : data.items.length.toString().padStart(2, "0")}{" "}
            <small>cuộc</small>
          </strong>
          {!loading && (
            <p className="hint" style={{ marginTop: 12 }}>
              {data.items.filter((i) => i.state === 1).length} đang diễn ra ·{" "}
              {data.items.filter((i) => i.state === 0).length} sắp diễn ra
            </p>
          )}
        </div>
      </section>
      <section id="ballots" className="ballots">
        <div className="section-head">
          <div>
            <p className="eyebrow">QUYẾT ĐỊNH TẬP THỂ</p>
            <h2>Các cuộc biểu quyết</h2>
          </div>
          {data.secretary && (
            <Link className="button outline" to="/proposals/create">
              Tạo cuộc biểu quyết +
            </Link>
          )}
        </div>
        <div className="tabs" role="group" aria-label="Lọc trạng thái">
          {[
            ["all", "Tất cả"],
            ["1", "Đang diễn ra"],
            ["0", "Sắp diễn ra"],
            ["3", "Thông qua"],
            ["4", "Không thông qua"],
            ["2", "Không đạt quorum"],
            ["5", "Đã hủy"],
            ["6", "Hòa phiếu"],
          ].map(([v, label]) => (
            <button
              key={v}
              className={filter === v ? "selected" : ""}
              onClick={() => {
                setFilter(v);
                setPage(1);
              }}
            >
              {label}
            </button>
          ))}
        </div>
        {loading ? (
          <div className="empty">Đang đọc dữ liệu blockchain…</div>
        ) : visible.length === 0 ? (
          <div className="empty">Chưa có cuộc biểu quyết trong mục này.</div>
        ) : (
          <div className="ballot-grid">
            {visible.map((item) => (
              <Link
                className="ballot-card"
                key={`${item.kind}-${item.id}`}
                to={`/${item.kind === "proposal" ? "proposals" : "elections"}/${item.id}`}
              >
                <div className="card-meta">
                  <span>
                    {item.kind === "proposal" ? "NGHỊ QUYẾT" : "BẦU HĐQT"} / #
                    {item.id.toString().padStart(3, "0")}
                  </span>
                  <span className={`badge state-${item.state}`}>
                    {states[item.state]}
                  </span>
                </div>
                <h3>{item.title}</h3>
                <p>{item.description}</p>
                <div className="card-progress">
                  <div
                    style={{
                      width: `${Math.min(100, Number(percent(item.participation, item.quorumVotes)))}%`,
                    }}
                  />
                </div>
                <div className="card-meta">
                  <span>
                    {shares(item.participation)} / {shares(item.quorumVotes)}{" "}
                    quorum
                  </span>
                  <span>↗</span>
                </div>
                <div className="card-date">Kết thúc {date(item.endTime)}</div>
              </Link>
            ))}
          </div>
        )}
        {filtered.length > 6 && (
          <div className="pagination">
            <button disabled={page === 1} onClick={() => setPage((p) => p - 1)}>
              ← Trước
            </button>
            <span>Trang {page}</span>
            <button
              disabled={page * 6 >= filtered.length}
              onClick={() => setPage((p) => p + 1)}
            >
              Sau →
            </button>
          </div>
        )}
      </section>
      <div className="principles">
        <b>01 / Snapshot cố định</b>
        <span>
          Chuyển cổ phần sau snapshot không thay đổi quyền của cuộc bầu.
        </span>
        <b>02 / Phiếu công khai</b>
        <span>Ví và lựa chọn có thể truy vết trên blockchain.</span>
      </div>
    </>
  );
}
