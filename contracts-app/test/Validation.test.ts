import { expect } from "chai";
import { ethers, network } from "hardhat";
async function setup() {
  const [admin, a] = await ethers.getSigners();
  const t = await ethers.deployContract("ShareToken", [admin.address]);
  await t.issue(a.address, 101);
  await t.connect(a).delegate(a.address);
  const snapshot = await ethers.provider.getBlockNumber();
  await network.provider.send("evm_mine");
  const v = await ethers.deployContract("BoardVoting", [
    await t.getAddress(),
    admin.address,
  ]);
  const now = (await ethers.provider.getBlock("latest"))!.timestamp;
  return { admin, a, t, v, snapshot, start: now + 100, end: now + 200 };
}
describe("Validation and draft regressions", () => {
  it("rounds quorum upwards and preserves configured percentage", async () => {
    const { v, snapshot, start, end } = await setup();
    await v.createProposal("X", "", snapshot, start, end, 75);
    expect((await v.proposals(1)).quorumVotes).eq(76);
    expect(await v.proposalQuorumPercent(1)).eq(75);
    await v.updateProposal(1, "Edited", "New", start, end, 75);
    expect((await v.proposals(1)).quorumVotes).eq(76);
    await v.createElection("X", "", ["A", "B"], 1, snapshot, start, end, 75);
    await v.updateElection(1, "Edited", "", ["A", "B"], 1, start, end, 75);
    expect(await v.electionQuorumPercent(1)).eq(75);
    expect((await v.getElection(1)).quorumVotes).eq(76);
  });
  it("uses the most recently confirmed delegation checkpoint", async () => {
    const { v, t, a, start, end } = await setup();
    await t.issue(a.address, 50);
    await t.connect(a).delegate(a.address);
    const snapshot = await ethers.provider.getBlockNumber();
    await v.createProposal("New", "", snapshot, start, end, 50);
    expect(
      await t.getPastVotes(a.address, (await v.proposals(1)).snapshotBlock),
    ).eq(151);
  });
  it("rejects invalid election candidates, seats and unauthorized actions", async () => {
    const { v, a, snapshot, start, end } = await setup();
    for (const [names, seats] of [
      [[], 1],
      [["A"], 0],
      [["A"], 2],
      [[""], 1],
    ] as [string[], number][])
      await expect(
        v.createElection("X", "", names, seats, snapshot, start, end, 50),
      ).to.be.reverted;
    await expect(
      v.connect(a).createElection("X", "", ["A"], 1, snapshot, start, end, 50),
    ).to.be.reverted;
    await v.createElection("X", "", ["A", "B"], 1, snapshot, start, end, 50);
    await expect(
      v.connect(a).updateElection(1, "X", "", ["A", "B"], 1, start, end, 50),
    ).to.be.reverted;
    await v.pause();
    await expect(v.createElection("X", "", ["A"], 1, snapshot, start, end, 50))
      .to.be.reverted;
    await v.cancelElection(1, "incident");
    expect(await v.electionState(1)).eq(5);
  });
  it("rejects zero-supply snapshots, missing ids and zero power", async () => {
    const { v, admin, snapshot, start, end } = await setup();
    await expect(v.createProposal("X", "", 0, start, end, 50)).to.be.reverted;
    await expect(v.state(99)).to.be.reverted;
    await expect(v.getElection(99)).to.be.reverted;
    await v.createProposal("X", "", snapshot, start, end, 50);
    await network.provider.send("evm_setNextBlockTimestamp", [start]);
    await expect(v.connect(admin).vote(1, 1)).to.be.reverted;
  });
  it("revokes secretary access and restricts edits after opening", async () => {
    const { v, a, snapshot, start, end } = await setup();
    const role = await v.SECRETARY_ROLE();
    await v.grantRole(role, a.address);
    await v.connect(a).createProposal("X", "", snapshot, start, end, 50);
    await v.revokeRole(role, a.address);
    await expect(v.connect(a).createProposal("X", "", snapshot, start, end, 50))
      .to.be.reverted;
    await network.provider.send("evm_setNextBlockTimestamp", [start]);
    await expect(v.updateProposal(1, "Y", "", start + 1, end, 50)).to.be
      .reverted;
    await expect(v.cancelProposal(1, "")).to.be.reverted;
  });
});
