import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import type { ContractTransactionResponse } from "ethers";
import { contracts, config, rpc } from "../lib/contracts";
import { watchChainUpdates } from "../services/chainUpdates";
import { wrapWallet } from "../services/wallet";
import { useWallet } from "./useWallet";
import { useWalletStore } from "../store/walletStore";
import { listItems, publicStats } from "../services/voting";
import type { Item } from "../types/voting";
type Data = {
  items: Item[];
  supply: bigint;
  balance: bigint;
  power: bigint;
  admin: boolean;
  owner: boolean;
  secretary: boolean;
  paused: boolean;
  block: number;
};
const empty: Data = {
  items: [],
  supply: 0n,
  balance: 0n,
  power: 0n,
  admin: false,
  owner: false,
  secretary: false,
  paused: false,
  block: 0,
};
function useAppValue() {
  const wallet = useWallet();
  const [data, setData] = useState(empty);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [tx, setTx] = useState({ state: "", hash: "", block: 0 });
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let live = true;
    let fetching = false;
    let queued = false;
    const refresh = async () => {
      if (!live) return;
      if (fetching) {
        queued = true;
        return;
      }
      fetching = true;
      try {
        const [items, stats] = await Promise.all([listItems(), publicStats()]);
        let personal = {
          balance: 0n,
          power: 0n,
          admin: false,
          owner: false,
          secretary: false,
        };
        if (wallet.account) {
          const { token, voting } = contracts();
          const [balance, power, admin, secretary, owner] = await Promise.all([
            token.balanceOf(wallet.account),
            token.getVotes(wallet.account),
            voting.hasRole(await voting.DEFAULT_ADMIN_ROLE(), wallet.account),
            voting.hasRole(await voting.SECRETARY_ROLE(), wallet.account),
            token.owner(),
          ]);
          personal = {
            balance,
            power,
            admin,
            secretary,
            owner: owner.toLowerCase() === wallet.account.toLowerCase(),
          };
        }
        if (live) {
          setData({ items, ...stats, ...personal });
          setError("");
        }
      } catch (e: any) {
        if (live) setError(e.shortMessage || e.message);
      } finally {
        if (live) setLoading(false);
        fetching = false;
        if (queued && live) {
          queued = false;
          void refresh();
        }
      }
    };
    refresh();
    const stopWatching = watchChainUpdates(rpc, () => {
      void refresh();
    });
    const timer = setInterval(refresh, 8000);
    return () => {
      live = false;
      stopWatching();
      clearInterval(timer);
    };
  }, [wallet.account, wallet.revision, version]);
  useEffect(() => {
    setTx({ state: "", hash: "", block: 0 });
    setData(empty);
  }, [wallet.revision]);
  async function transact(
    action: (
      c: ReturnType<typeof contracts>,
    ) => Promise<ContractTransactionResponse>,
  ) {
    if (!wallet.account || !wallet.provider) {
      setError("Kết nối Rabby trước khi thực hiện.");
      return false;
    }
    if (wallet.chainId !== config.chainId) {
      setError("Ví đang ở sai mạng. Hãy chuyển mạng.");
      return false;
    }
    const revision = useWalletStore.getState().revision;
    setError("");
    setTx({ state: "Chờ xác nhận trong Rabby…", hash: "", block: 0 });
    try {
      const signer = await wrapWallet(wallet.provider).getSigner(
        wallet.account,
      );
      const response = await action(contracts(signer));
      if (useWalletStore.getState().revision === revision)
        setTx({
          state: "Đang chờ blockchain xác nhận…",
          hash: response.hash,
          block: 0,
        });
      const receipt = await response.wait();
      if (!receipt || receipt.status !== 1) throw Error("Giao dịch thất bại.");
      if (useWalletStore.getState().revision !== revision) return false;
      setTx({
        state: "Giao dịch đã được xác nhận",
        hash: receipt.hash,
        block: receipt.blockNumber,
      });
      setVersion((v) => v + 1);
      return true;
    } catch (e: any) {
      if (useWalletStore.getState().revision === revision) {
        setError(
          e.code === "ACTION_REJECTED"
            ? "Bạn đã từ chối giao dịch trong ví."
            : e.reason || e.shortMessage || e.message,
        );
        setTx({ state: "", hash: "", block: 0 });
      }
      return false;
    }
  }
  return {
    wallet,
    data,
    error,
    setError,
    loading,
    tx,
    transact,
    busy: tx.state.startsWith("Chờ") || tx.state.startsWith("Đang"),
    refresh: () => setVersion((v) => v + 1),
  };
}
type AppValue = ReturnType<typeof useAppValue>;
const Context = createContext<AppValue | null>(null);
export function AppProvider({ children }: { children: ReactNode }) {
  const value = useAppValue();
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useApp() {
  return useContext(Context)!;
}
