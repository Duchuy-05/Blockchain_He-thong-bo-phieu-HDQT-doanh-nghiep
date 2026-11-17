import type { Contract, ContractEventName } from "ethers";
import { rpc } from "../lib/contracts";
export async function readEvents(
  contract: Contract,
  filter: ContractEventName,
) {
  const end = await rpc.getBlockNumber();
  const start = Number(import.meta.env.VITE_DEPLOY_BLOCK || 0);
  const logs = [];
  for (let from = start; from <= end; from += 1000) {
    logs.push(
      ...(await contract.queryFilter(filter, from, Math.min(from + 999, end))),
    );
  }
  return logs;
}
