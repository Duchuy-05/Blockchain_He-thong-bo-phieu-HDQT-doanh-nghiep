import { BrowserProvider, type Eip1193Provider } from "ethers";
export type WalletProvider = Eip1193Provider & {
  isRabby?: boolean;
  on?: (event: string, callback: (...args: any[]) => void) => void;
  removeListener?: (event: string, callback: (...args: any[]) => void) => void;
};
export function isRabbyAnnouncement(detail: any): boolean {
  return (
    detail?.info?.rdns === "io.rabby" &&
    typeof detail?.provider?.request === "function"
  );
}
export async function discoverRabby(): Promise<WalletProvider | null> {
  return new Promise((resolve) => {
    let found: WalletProvider | null = null;
    const listener = (event: Event) => {
      const d = (event as CustomEvent).detail;
      if (isRabbyAnnouncement(d)) found = d.provider;
    };
    window.addEventListener("eip6963:announceProvider", listener);
    window.dispatchEvent(new Event("eip6963:requestProvider"));
    setTimeout(() => {
      window.removeEventListener("eip6963:announceProvider", listener);
      const eth = (window as any).ethereum;
      resolve(
        found ||
          (eth?.isRabby ? eth : eth?.providers?.find((p: any) => p.isRabby)) ||
          null,
      );
    }, 400);
  });
}
export const wrapWallet = (provider: WalletProvider) =>
  new BrowserProvider(provider, "any");
