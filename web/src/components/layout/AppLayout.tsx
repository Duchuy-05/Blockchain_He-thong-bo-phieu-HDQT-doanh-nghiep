import { useEffect, useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { useApp } from "../../hooks/useApp";
import { config } from "../../lib/contracts";
import { short } from "../../lib/format";
const CONFIRMED_NOTICE_MS = 5000;
export default function AppLayout() {
  const { wallet, data, error, setError, tx, busy } = useApp();
  // Only hide the notice: pages reload their data whenever tx.state changes.
  const [hiddenTx, setHiddenTx] = useState("");
  const confirmed = tx.block > 0;
  useEffect(() => {
    if (!confirmed) return;
    const timer = setTimeout(() => setHiddenTx(tx.hash), CONFIRMED_NOTICE_MS);
    return () => clearTimeout(timer);
  }, [confirmed, tx.hash]);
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
              Kết nối ví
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
        {tx.state && !(confirmed && hiddenTx === tx.hash) && (
          <div className="notice" role="status">
            {tx.state}
            {confirmed && (
              <button
                aria-label="Đóng thông báo"
                onClick={() => setHiddenTx(tx.hash)}
              >
                ×
              </button>
            )}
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
    </>
  );
}
