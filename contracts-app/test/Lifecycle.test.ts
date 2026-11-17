import { expect } from "chai";
import { ethers, network } from "hardhat";
async function fixture() {
  const [admin, a, b, secretary] = await ethers.getSigners();
  const t = await ethers.deployContract("ShareToken", [admin.address]);
  await t.issue(a.address, 1000);
  await t.issue(b.address, 200);
  await t.connect(a).delegate(a.address);
  await t.connect(b).delegate(b.address);
  const snapshot = await ethers.provider.getBlockNumber();
  await network.provider.send("evm_mine");
  const v = await ethers.deployContract("BoardVoting", [
    await t.getAddress(),
    admin.address,
  ]);
  await v.grantRole(await v.SECRETARY_ROLE(), secretary.address);
  const now = (await ethers.provider.getBlock("latest"))!.timestamp;
  return {
    admin,
    a,
    b,
    secretary,
    t,
    v,
    snapshot,
    start: now + 100,
    end: now + 200,
  };
}
async function at(time: number) {
  await network.provider.send("evm_setNextBlockTimestamp", [time]);
  await network.provider.send("evm_mine");
}
describe("BoardVoting complete lifecycle", () => {
  it("validates snapshots, quorum, permissions and timing", async () => {
    const { v, a, snapshot, start, end } = await fixture();
    await expect(v.connect(a).createProposal("X", "", snapshot, start, end, 50))
      .to.be.reverted;
    for (const q of [0, 101])
      await expect(v.createProposal("X", "", snapshot, start, end, q)).to.be
        .reverted;
    await expect(v.createProposal("", "", snapshot, start, end, 50)).to.be
      .reverted;
    await expect(v.createProposal("X", "", 999999, start, end, 50)).to.be
      .reverted;
    await v.createProposal("X", "", snapshot, start, end, 50);
    await expect(v.connect(a).vote(1, 1)).to.be.reverted;
    await at(start);
    await expect(v.connect(a).vote(1, 3)).to.be.reverted;
    await expect(v.connect(a).vote(999, 1)).to.be.reverted;
    await at(end);
    await expect(v.connect(a).vote(1, 1)).to.be.reverted;
    expect(await v.state(1)).eq(2);
  });
  it("counts historical shares once even after transfer and mint", async () => {
    const { v, t, a, b, snapshot, start, end } = await fixture();
    await v.createProposal("X", "", snapshot, start, end, 50);
    await t.connect(a).transfer(b.address, 1000);
    await t.issue(b.address, 2000);
    await at(start);
    await v.connect(a).vote(1, 1);
    await v.connect(b).vote(1, 0);
    await expect(v.connect(a).vote(1, 1)).to.be.reverted;
    const p = await v.proposals(1);
    expect(p.forVotes).eq(1000);
    expect(p.againstVotes).eq(200);
    await at(end);
    expect(await v.state(1)).eq(3);
  });
  it("counts abstain for quorum but rejects a tied resolution", async () => {
    const { v, a, b, snapshot, start, end } = await fixture();
    await v.createProposal("X", "", snapshot, start, end, 50);
    await at(start);
    await v.connect(a).vote(1, 2);
    await at(end);
    expect(await v.state(1)).eq(4);
  });
  it("edits drafts, restricts cancellations and preserves deadline during pause", async () => {
    const { v, a, secretary, snapshot, start, end } = await fixture();
    await v.createProposal("X", "", snapshot, start, end, 50);
    await v.connect(secretary).updateProposal(1, "Y", "New", start, end, 60);
    expect((await v.proposals(1)).title).eq("Y");
    await expect(v.connect(a).pause()).to.be.reverted;
    await v.pause();
    await at(start);
    await expect(v.connect(a).vote(1, 1)).to.be.reverted;
    await v.unpause();
    expect((await v.proposals(1)).endTime).eq(end);
    await expect(v.connect(secretary).cancelProposal(1, "incident")).to.be
      .reverted;
    await v.cancelProposal(1, "incident");
    expect(await v.state(1)).eq(5);
  });
  it("supports non-cumulative elections and counts participation only once", async () => {
    const { v, a, b, snapshot, start, end } = await fixture();
    await v.createElection(
      "Board",
      "",
      ["A", "B", "C"],
      2,
      snapshot,
      start,
      end,
      50,
    );
    await at(start);
    for (const ids of [[], [0, 0], [0, 1, 2], [3]])
      await expect(v.connect(a).voteElection(1, ids)).to.be.reverted;
    await v.connect(a).voteElection(1, [0, 1]);
    await v.connect(b).voteElection(1, [0]);
    await expect(v.connect(a).voteElection(1, [1])).to.be.reverted;
    expect((await v.getElection(1)).participation).eq(1200);
    expect((await v.getCandidates(1))[0].votes).eq(1200);
    await at(end);
    expect(await v.electionState(1)).eq(3);
    expect(await v.getWinners(1)).deep.eq([0n, 1n]);
  });
  it("does not select arbitrary winners at tied seat boundary", async () => {
    const { v, a, snapshot, start, end } = await fixture();
    await v.createElection(
      "Board",
      "",
      ["A", "B", "C"],
      1,
      snapshot,
      start,
      end,
      50,
    );
    await at(start);
    await v.connect(a).voteElection(1, [0]);
    await at(end);
    expect(await v.electionState(1)).eq(3);
  });
  it("reports a boundary tie and no-quorum election correctly", async () => {
    const { v, a, snapshot, start, end } = await fixture();
    await v.createElection(
      "Board",
      "",
      ["A", "B", "C"],
      2,
      snapshot,
      start,
      end,
      50,
    );
    await v.createElection(
      "Other",
      "",
      ["A", "B"],
      1,
      snapshot,
      start,
      end,
      50,
    );
    await at(start);
    await v.connect(a).voteElection(1, [0]);
    await at(end);
    expect(await v.electionState(1)).eq(6);
    expect(await v.getWinners(1)).deep.eq([]);
    expect(await v.electionState(2)).eq(2);
  });
});
