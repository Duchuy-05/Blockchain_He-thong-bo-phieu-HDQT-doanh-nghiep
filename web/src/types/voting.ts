export type Item = {
  id: bigint;
  kind: "proposal" | "election";
  title: string;
  description: string;
  snapshotBlock: bigint;
  startTime: bigint;
  endTime: bigint;
  quorumVotes: bigint;
  state: number;
  participation: bigint;
  forVotes: bigint;
  againstVotes: bigint;
  abstainVotes: bigint;
  quorumPercent: number;
  seatCount: number;
};
export type Candidate = { name: string; votes: bigint };
