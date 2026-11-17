import { expect } from "chai";
import { ethers } from "hardhat";
describe("ShareToken", () => {
  it("requires self delegation and owner issuance", async () => {
    const [owner, a, b] = await ethers.getSigners();
    const token = await ethers.deployContract("ShareToken", [owner.address]);
    expect(await token.decimals()).to.equal(0);
    await token.issue(a.address, 1000);
    expect(await token.getVotes(a.address)).to.equal(0);
    await token.connect(a).delegate(a.address);
    expect(await token.getVotes(a.address)).to.equal(1000);
    await expect(token.connect(a).delegate(b.address)).to.be.reverted;
    await expect(token.connect(a).issue(a.address, 1)).to.be.reverted;
    await expect(token.issue(a.address, 0)).to.be.reverted;
  });
});
