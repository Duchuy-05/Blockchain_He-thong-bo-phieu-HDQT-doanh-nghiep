import { contracts, rpc } from "../lib/contracts";
import type { Item } from "../types/voting";
export async function getItem(kind: Item["kind"], id: bigint): Promise<Item> {
  const { voting } = contracts();
  const p = await (kind === "proposal"
    ? voting.proposals(id)
    : voting.getElection(id));
  if (!p.exists) throw Error("Không tìm thấy cuộc biểu quyết.");
  const state = Number(
    await (kind === "proposal" ? voting.state(id) : voting.electionState(id)),
  );
  const quorumPercent = Number(
    await (kind === "proposal"
      ? voting.proposalQuorumPercent(id)
      : voting.electionQuorumPercent(id)),
  );
  return {
    id,
    kind,
    quorumPercent,
    title: p.title,
    description: p.description,
    snapshotBlock: p.snapshotBlock,
    startTime: p.startTime,
    endTime: p.endTime,
    quorumVotes: p.quorumVotes,
    state,
    participation:
      kind === "proposal"
        ? p.forVotes + p.againstVotes + p.abstainVotes
        : p.participation,
    forVotes: p.forVotes ?? 0n,
    againstVotes: p.againstVotes ?? 0n,
    abstainVotes: p.abstainVotes ?? 0n,
    seatCount: Number(p.seatCount ?? 0),
  };
}
export async function listItems(): Promise<Item[]> {
  const { voting } = contracts();
  const [np, ne] = await Promise.all([
    voting.proposalCount(),
    voting.electionCount(),
  ]);
  const tasks: Promise<Item>[] = [];
  for (let i = 1n; i <= np; i++) tasks.push(getItem("proposal", i));
  for (let i = 1n; i <= ne; i++) tasks.push(getItem("election", i));
  return (await Promise.all(tasks)).sort((a, b) =>
    Number(b.startTime - a.startTime),
  );
}
export async function publicStats() {
  const { token, voting } = contracts();
  return {
    supply: (await token.totalSupply()) as bigint,
    paused: (await voting.paused()) as boolean,
    block: await rpc.getBlockNumber(),
  };
}
