import { NavLink, Outlet } from "react-router-dom";
import { useApp } from "../../hooks/useApp";
import { config } from "../../lib/contracts";
import { short } from "../../lib/format";
export default function AppLayout() {
  const { wallet, data, error, setError, tx, busy } = useApp();
  return (
    <>
      <header className="header">
        <NavLink to="/" className="brand">
          <span className="brand-mark">
            B<span>V</span>
          </span>
          <span>
            BOARD VOTING<small>QUẢN TRỊ MINH BẠCH</small>
          </span>
        </NavLink>
        <nav aria-label="Điều hướng chính">
          <NavLink to="/" end>
            Tổng quan
          </NavLink>
          <NavLink to="/shareholders">Cổ đông</NavLink>
          <NavLink to="/proposals/create">Tạo biểu quyết</NavLink>
        </nav>
        <div className="wallet">
          <span className="network">
            <i />
            {config.chainId === 31337 ? "Hardhat Local" : "Sepolia"}
          </span>
          {wallet.account ? (
            <>
              <button
                className="button outline"
                onClick={wallet.disconnect}
                title="Ngắt kết nối UI"
              >
                {short(wallet.account)} ↗
              </button>
            </>
          ) : (
            <button
              className="button"
              disabled={busy}
              onClick={() => wallet.connect().catch((e) => setError(e.message))}
            >
              Kết nối Rabby ↗
            </button>
          )}
        </div>
      </header>
      <main>
        {wallet.account && wallet.chainId !== config.chainId && (
          <div className="notice warning">
            Ví cần chuyển sang chain {config.chainId}.{" "}
            <button
              onClick={() =>
                wallet.switchNetwork().catch((e) => setError(e.message))
              }
            >
              Chuyển mạng
            </button>
          </div>
        )}
        {data.paused && (
          <div className="notice warning">
            Hệ thống đang tạm dừng. Thời hạn cuộc bầu không được gia hạn tự
            động.
          </div>
        )}
        {error && (
          <div className="notice error" role="alert">
            {error}{" "}
            {error.includes("Rabby") && (
              <a href="https://rabby.io/" target="_blank" rel="noreferrer">
                Tải Rabby
              </a>
            )}
            <button aria-label="Đóng thông báo" onClick={() => setError("")}>
              ×
            </button>
          </div>
        )}
        {tx.state && (
          <div className="notice" role="status">
            {tx.state}
            {tx.hash && (
              <>
                <br />
                {config.explorer ? (
                  <a
                    href={`${config.explorer}/tx/${tx.hash}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {tx.hash}
                  </a>
                ) : (
                  <code>{tx.hash}</code>
                )}
                {tx.block > 0 && <span> · Block {tx.block}</span>}
              </>
            )}
          </div>
        )}
        <Outlet />
      </main>
      <footer>
        <span>Board Voting / Company Share</span>
        <span>Dữ liệu trực tiếp từ blockchain · chain {config.chainId}</span>
      </footer>
    </>
  );
}
