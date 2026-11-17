import { switchWalletNetwork } from "../services/network";
import { useEffect } from "react";
import { discoverRabby } from "../services/wallet";
import { useWalletStore } from "../store/walletStore";
import { config } from "../lib/contracts";
export function useWallet() {
  const store = useWalletStore();
  useEffect(() => {
    const p = store.provider;
    if (!p) return;
    const refresh = async () => {
      try {
        const accounts = await p.request({ method: "eth_accounts" });
        const chain = await p.request({ method: "eth_chainId" });
        store.setSession(accounts[0] || "", Number(chain), p);
      } catch {
        store.setSession("", 0, null);
      }
    };
    const disconnect = () => store.setSession("", 0, null);
    p.on?.("accountsChanged", refresh);
    p.on?.("chainChanged", refresh);
    p.on?.("disconnect", disconnect);
    return () => {
      p.removeListener?.("accountsChanged", refresh);
      p.removeListener?.("chainChanged", refresh);
      p.removeListener?.("disconnect", disconnect);
    };
  }, [store.provider]);
  const connect = async () => {
    const p = await discoverRabby();
    if (!p)
      throw Error(
        "Chưa tìm thấy Rabby Wallet. Cài ví tại https://rabby.io/ rồi tải lại trang.",
      );
    const accounts = await p.request({ method: "eth_requestAccounts" });
    const chain = await p.request({ method: "eth_chainId" });
    store.setSession(accounts[0] || "", Number(chain), p);
  };
  const switchNetwork = async () => {
    const p = store.provider;
    if (!p) return;
    await switchWalletNetwork(p, config);
    const accounts = await p.request({ method: "eth_accounts" });
    const chain = await p.request({ method: "eth_chainId" });
    store.setSession(accounts[0] || "", Number(chain), p);
  };
  return {
    ...store,
    connect,
    switchNetwork,
    disconnect: () => store.setSession("", 0, null),
  };
}
