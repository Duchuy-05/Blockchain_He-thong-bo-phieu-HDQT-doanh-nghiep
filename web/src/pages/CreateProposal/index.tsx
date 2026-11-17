import { useState, type FormEvent } from "react";
import { useNavigate, useSearchParams, useLocation } from "react-router-dom";
import { useApp } from "../../hooks/useApp";
import { rpc } from "../../lib/contracts";
const localDate = (offset: number) => {
  const d = new Date(Date.now() + offset);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
};
export default function CreateProposal() {
  const { data, wallet, transact, busy, setError } = useApp();
  const [params] = useSearchParams();
  const location = useLocation();
  const [kind, setKind] = useState(
    location.pathname.startsWith("/elections") ||
      params.get("kind") === "election"
      ? "election"
      : "proposal",
  );
  const navigate = useNavigate();
  const [start, setStart] = useState(() => localDate(600000));
  const [end, setEnd] = useState(() => localDate(86400000));
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      const f = new FormData(event.currentTarget);
      const title = String(f.get("title")).trim(),
        description = String(f.get("description")).trim(),
        quorum = Number(f.get("quorum"));
      const startTime = Math.floor(new Date(start).getTime() / 1000),
        endTime = Math.floor(new Date(end).getTime() / 1000);
      const block = await rpc.getBlock("latest");
      if (
        !title ||
        !Number.isInteger(quorum) ||
        quorum < 1 ||
        quorum > 100 ||
        !block ||
        startTime <= block.timestamp ||
        endTime <= startTime
      )
        throw Error(
          "Kiểm tra tiêu đề, thời gian trong tương lai và quorum 1–100%.",
        );
      const snapshot = block.number;
      const names = String(f.get("candidates") || "")
        .split("\n")
        .map((n) => n.trim())
        .filter(Boolean);
      const seats = Number(f.get("seats"));
      if (
        kind === "election" &&
        (names.length < 1 ||
          names.length > 100 ||
          seats < 1 ||
          seats > names.length)
      )
        throw Error("Cần 1–100 ứng viên, số ghế từ 1 đến số ứng viên.");
      const ok = await transact(({ voting }) =>
        kind === "proposal"
          ? voting.createProposal(
              title,
              description,
              snapshot,
              startTime,
              endTime,
              quorum,
            )
          : voting.createElection(
              title,
              description,
              names,
              seats,
              snapshot,
              startTime,
              endTime,
              quorum,
            ),
      );
      if (ok) navigate("/");
    } catch (e: any) {
      setError(e.message);
    }
  }
  if (!wallet.account)
    return (
      <div className="empty">
        <h2>Kết nối ví để tạo cuộc biểu quyết</h2>
        <p>Chỉ ví có quyền Secretary được thực hiện thao tác này.</p>
      </div>
    );
  if (!data.secretary)
    return (
      <div className="empty">
        <h2>Ví chưa có quyền Secretary</h2>
        <p>Admin có thể cấp quyền tại trang Cổ đông.</p>
      </div>
    );
  return (
    <section className="page narrow">
      <p className="eyebrow">SECRETARY / TẠO MỚI</p>
      <h1 className="page-title">
        Một quyết định <em>mới.</em>
      </h1>
      <p className="intro">
        Thông tin được lưu trực tiếp trên blockchain. Kiểm tra nội dung và thời
        gian trước khi ký trong Rabby.
      </p>
      <form onSubmit={submit} className="form panel">
        <label>
          Loại biểu quyết
          <select value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="proposal">Biểu quyết nghị quyết</option>
            <option value="election">Bầu ứng viên HĐQT</option>
          </select>
        </label>
        <label>
          Tiêu đề
          <input
            name="title"
            required
            maxLength={240}
            placeholder="Ví dụ: Phê duyệt kế hoạch kinh doanh 2027"
          />
        </label>
        <label>
          Nội dung
          <textarea
            name="description"
            rows={5}
            placeholder="Mô tả nội dung cần biểu quyết…"
          />
        </label>
        {kind === "election" && (
          <>
            <label>
              Ứng viên · mỗi người một dòng
              <textarea
                name="candidates"
                required
                rows={5}
                placeholder={"Nguyễn Minh Anh\nTrần Quốc Bảo\nLê Thu Hà"}
              />
            </label>
            <label>
              Số ghế
              <input
                name="seats"
                type="number"
                min={1}
                max={100}
                defaultValue={1}
                required
              />
            </label>
            <p className="hint">
              Không dồn phiếu. Mỗi ứng viên được chọn nhận toàn bộ trọng số của
              ví. Hòa ở ghế cuối: cần bầu lại.
            </p>
          </>
        )}
        <div className="form-row">
          <label>
            Bắt đầu · giờ máy của bạn
            <input
              type="datetime-local"
              value={start}
              onChange={(e) => setStart(e.target.value)}
              required
            />
          </label>
          <label>
            Kết thúc · giờ máy của bạn
            <input
              type="datetime-local"
              value={end}
              onChange={(e) => setEnd(e.target.value)}
              required
            />
          </label>
        </div>
        <label>
          Quorum · % tổng cổ phần snapshot
          <input
            name="quorum"
            type="number"
            min={1}
            max={100}
            defaultValue={50}
            required
          />
        </label>
        <p className="hint">
          Snapshot tự chọn block lịch sử gần nhất. Delegate sau snapshot không
          tăng quyền cho cuộc bầu này. Quorum làm tròn lên đến số cổ phần
          nguyên. Mọi mốc thời gian lưu bằng UTC.
        </p>
        <button className="button" disabled={busy || data.paused}>
          Tạo trên blockchain ↗
        </button>
        <p className="hint">
          Phí gas do Rabby hiển thị trước khi bạn xác nhận.
        </p>
      </form>
    </section>
  );
}
