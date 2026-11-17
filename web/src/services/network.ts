import type { WalletProvider } from "./wallet";
function unknownChain(error: any): boolean {
  if (Number(error?.code) === 4001) return false;
  return (
    Number(error?.code) === 4902 ||
    /unrecognized chain|unknown chain|chain (?:is )?not (?:added|recognized|configured)/i.test(
      error?.message || "",
    ) ||
    [error?.data?.originalError, error?.error, error?.cause].some(
      (e) => e && unknownChain(e),
    )
  );
}
export async function switchWalletNetwork(
  provider: WalletProvider,
  target: { chainId: number; rpc: string },
): Promise<void> {
  const chainId = "0x" + target.chainId.toString(16);
  const switchChain = () =>
    provider.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId }],
    });
  try {
    await switchChain();
  } catch (error) {
    if (!unknownChain(error)) throw error;
    await provider.request({
      method: "wallet_addEthereumChain",
      params: [
        {
          chainId,
          chainName:
            target.chainId === 31337 ? "Board Voting Local" : "Sepolia",
          rpcUrls: [target.rpc],
          nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
        },
      ],
    });
    await switchChain();
  }
  const actual = Number(await provider.request({ method: "eth_chainId" }));
  if (actual !== target.chainId)
    throw Error(
      `Ví chưa chuyển sang chain ${target.chainId}. Hãy chọn Board Voting Local trong Rabby rồi thử lại.`,
    );
}
