import { Contract, JsonRpcProvider, type ContractRunner } from "ethers";
import tokenAbi from "../abi/ShareToken.json";
import votingAbi from "../abi/BoardVoting.json";
export const config = {
  chainId: Number(import.meta.env.VITE_CHAIN_ID || 31337),
  rpc: import.meta.env.VITE_RPC_URL || "http://127.0.0.1:8545",
  token: import.meta.env.VITE_SHARE_TOKEN_ADDRESS,
  voting: import.meta.env.VITE_BOARD_VOTING_ADDRESS,
  explorer: import.meta.env.VITE_EXPLORER_URL || "",
};
export const rpc = new JsonRpcProvider(config.rpc, undefined, {
  cacheTimeout: -1,
});
export function contracts(runner: ContractRunner = rpc) {
  if (!config.token || !config.voting)
    throw Error("Chưa deploy contract. Chạy script deploy theo README.");
  return {
    token: new Contract(config.token, tokenAbi, runner),
    voting: new Contract(config.voting, votingAbi, runner),
  };
}
