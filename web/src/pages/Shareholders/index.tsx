import { readEvents } from "../../services/events";
import { useEffect, useState, type FormEvent } from "react";
import { isAddress } from "ethers";
import { useApp } from "../../hooks/useApp";
import { contracts, config } from "../../lib/contracts";
import { shares } from "../../lib/format";
export default function Shareholders() {
  const { wallet, data, busy, transact, setError, tx } = useApp();
  const [holders, setHolders] = useState<
    { address: string; balance: bigint }[]
  >([]);
  const [historyError, setHistoryError] = useState("");
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const { token } = contracts();
        const logs = await readEvents(token, token.filters.Transfer());
        const addresses = new Set<string>();
        for (const l of logs as any[]) {
          if (BigInt(l.args.from) !== 0n) addresses.add(l.args.from);
          if (BigInt(l.args.to) !== 0n) addresses.add(l.args.to);
        }
        const values = await Promise.all(
          [...addresses].map(async (address) => ({
            address,
            balance: (await token.balanceOf(address)) as bigint,
          })),
        );
        if (live) setHolders(values.filter((x) => x.balance > 0n));
      } catch (e: any) {
        if (live) setHistoryError(e.message);
      } finally {
        if (live) setLoading(false);
      }
    })();
    return () => {
      live = false;
    };
  }, [tx.state]);
  async function issue(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    try {
      const f = new FormData(e.currentTarget);
      const address = String(f.get("address")).trim(),
        raw = String(f.get("amount"));
      if (!isAddress(address) || !/^\d+$/.test(raw) || BigInt(raw) <= 0n)
        throw Error("Nhập địa chỉ ví hợp lệ và số cổ phần nguyên dương.");
      await transact(({ token }) => token.issue(address, BigInt(raw)));
    } catch (e: any) {
      setError(e.message);
    }
  }
  async function role(e: FormEvent<HTMLFormElement>, grant: boolean) {
    e.preventDefault();
    const address = String(new FormData(e.currentTarget).get("address")).trim();
    if (!isAddress(address)) {
      setError("Địa chỉ ví không hợp lệ.");
      return;
    }
    await transact(async ({ voting }) =>
      grant
        ? voting.grantRole(await voting.SECRETARY_ROLE(), address)
        : voting.revokeRole(await voting.SECRETARY_ROLE(), address),
    );
  }
  return (
    <section className="page">
      <p className="eyebrow">SỔ CỔ PHẦN / QUẢN TRỊ</p>
      <h1 className="page-title">
        Quyền sở hữu.
        <br />
        <em>Quyền lên tiếng.</em>
      </h1>
      <div className="section-head">
        <p className="intro">
          Tổng cung {shares(data.supply)} CSH. Phân quyền được xác thực tại
          smart contract.
        </p>
        <span className="badge">
          {data.admin
            ? "Admin"
            : data.secretary
              ? "Secretary"
              : wallet.account
                ? "Ví kết nối"
                : "Khách truy cập"}
        </span>
      </div>
      {wallet.account && (
        <div className="panel inline-form">
          <div>
            <h2>Quyền biểu quyết của ví</h2>
            <p>
              {shares(data.balance)} cổ phần · {shares(data.power)} quyền hiện
              tại
            </p>
            <p className="hint">
              Kích hoạt trước snapshot để tham gia cuộc bầu tiếp theo.
            </p>
          </div>
          <button
            className="button"
            disabled={busy || data.balance === 0n}
            onClick={() =>
              transact(({ token }) => token.delegate(wallet.account))
            }
          >
            Kích hoạt quyền biểu quyết
          </button>
        </div>
      )}
      <div className="panel">
        <h2>Danh sách phân bổ</h2>
        {loading ? (
          <p>Đang tải…</p>
        ) : historyError ? (
          <p role="alert">{historyError}</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Ví cổ đông</th>
                  <th>Số cổ phần</th>
                </tr>
              </thead>
              <tbody>
                {holders.map((h) => (
                  <tr key={h.address}>
                    <td>
                      <code>{h.address}</code>
                    </td>
                    <td>{shares(h.balance)} CSH</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="hint">
          Địa chỉ từ event Transfer; số dư đối chiếu trực tiếp bằng balanceOf.
        </p>
      </div>
      {data.owner && (
        <form className="panel form" onSubmit={issue}>
          <h2>Phát hành cổ phần</h2>
          <label>
            Địa chỉ người nhận
            <input name="address" required placeholder="0x…" />
          </label>
          <label>
            Số cổ phần nguyên
            <input
              name="amount"
              inputMode="numeric"
              required
              placeholder="1000"
            />
          </label>
          <button className="button" disabled={busy}>
            Phát hành qua Rabby ↗
          </button>
        </form>
      )}
      {data.admin && (
        <>
          <div className="panel">
            <h2>Quản lý quyền Secretary</h2>
            <div className="form-row">
              <form className="form" onSubmit={(e) => role(e, true)}>
                <label>
                  Địa chỉ được cấp quyền
                  <input name="address" required placeholder="0x…" />
                </label>
                <button className="button" disabled={busy}>
                  Cấp quyền
                </button>
              </form>
              <form className="form" onSubmit={(e) => role(e, false)}>
                <label>
                  Địa chỉ cần thu hồi
                  <input name="address" required placeholder="0x…" />
                </label>
                <button className="button outline" disabled={busy}>
                  Thu hồi quyền
                </button>
              </form>
            </div>
          </div>
          <div className="panel inline-form">
            <div>
              <h2>Quản trị sự cố</h2>
              <p className="hint">
                Pause không xóa dữ liệu và không tự gia hạn deadline.
              </p>
            </div>
            <button
              className="button danger"
              disabled={busy}
              onClick={() =>
                transact(({ voting }) =>
                  data.paused ? voting.unpause() : voting.pause(),
                )
              }
            >
              {data.paused ? "Tiếp tục hệ thống" : "Tạm dừng hệ thống"}
            </button>
          </div>
        </>
      )}
      {config.chainId === 31337 && (
        <details className="panel">
          <summary>Thông tin mạng demo & chuẩn bị ví</summary>
          <p>
            RPC: <code>{config.rpc}</code> · Chain ID: 31337 · ETH
          </p>
          <p>
            Ví mới chưa tự có ETH, cổ phần hoặc quyền quản trị. Chạy lệnh chuẩn
            bị ví demo trong README với địa chỉ công khai của bạn.
          </p>
          <p>
            Ví đang kết nối: <code>{wallet.account || "Chưa kết nối"}</code>
          </p>
        </details>
      )}
    </section>
  );
}
