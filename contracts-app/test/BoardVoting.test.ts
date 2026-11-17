import { expect } from "chai";
import { ethers, network } from "hardhat";
describe("BoardVoting", () => {
  it("passes only after quorum and For > Against", async () => {
    const [a] = await ethers.getSigners();
    const t = await ethers.deployContract("ShareToken", [a.address]);
    await t.issue(a.address, 1000);
    await t.delegate(a.address);
    const snapshot = await ethers.provider.getBlockNumber();
    await network.provider.send("evm_mine");
    const v = await ethers.deployContract("BoardVoting", [
      await t.getAddress(),
      a.address,
    ]);
    const now = (await ethers.provider.getBlock("latest"))!.timestamp;
    await v.createProposal(
      "Test",
      "Description",
      snapshot,
      now + 10,
      now + 100,
      50,
    );
    await network.provider.send("evm_setNextBlockTimestamp", [now + 10]);
    await v.vote(1, 1);
    await expect(v.vote(1, 1)).to.be.reverted;
    await network.provider.send("evm_setNextBlockTimestamp", [now + 100]);
    await network.provider.send("evm_mine");
    expect(await v.state(1)).to.equal(3);
  });
});
