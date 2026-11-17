import { describe, it, expect, vi } from "vitest";
import { switchWalletNetwork } from "./network";
const target = { chainId: 31337, rpc: "http://127.0.0.1:8545" };
describe("Rabby network switching", () => {
  it("adds unknown chain despite Rabby non-4902 error, then switches and verifies", async () => {
    const request = vi
      .fn()
      .mockRejectedValueOnce({
        code: -32603,
        message:
          'Unrecognized chain ID "0x7a69". Try adding the chain using wallet_switchEthereumChain first.',
      })
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce("0x7a69");
    await switchWalletNetwork({ request }, target);
    expect(request.mock.calls.map((c) => c[0].method)).toEqual([
      "wallet_switchEthereumChain",
      "wallet_addEthereumChain",
      "wallet_switchEthereumChain",
      "eth_chainId",
    ]);
    expect(request.mock.calls[1][0].params[0].rpcUrls).toEqual([target.rpc]);
  });
  it("recognizes nested unknown-chain codes", async () => {
    const request = vi
      .fn()
      .mockRejectedValueOnce({
        code: -32603,
        data: { originalError: { code: 4902 } },
      })
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce("0x7a69");
    await switchWalletNetwork({ request }, target);
    expect(request).toHaveBeenCalledTimes(4);
  });
  it("does not add a network when the user rejects switching", async () => {
    const error = { code: 4001, message: "User rejected request" };
    const request = vi.fn().mockRejectedValue(error);
    await expect(switchWalletNetwork({ request }, target)).rejects.toEqual(
      error,
    );
    expect(request).toHaveBeenCalledTimes(1);
  });
  it("does not report success if wallet stays on old chain", async () => {
    const request = vi
      .fn()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce("0x1");
    await expect(switchWalletNetwork({ request }, target)).rejects.toThrow(
      "31337",
    );
  });
});
