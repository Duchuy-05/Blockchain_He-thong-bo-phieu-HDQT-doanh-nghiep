import { create } from "zustand";
import type { WalletProvider } from "../services/wallet";
type WalletState = {
  account: string;
  chainId: number;
  provider: WalletProvider | null;
  revision: number;
  setSession: (
    account: string,
    chainId: number,
    provider: WalletProvider | null,
  ) => void;
};
export const useWalletStore = create<WalletState>((set) => ({
  account: "",
  chainId: 0,
  provider: null,
  revision: 0,
  setSession: (account, chainId, provider) =>
    set((s) => ({ account, chainId, provider, revision: s.revision + 1 })),
}));
