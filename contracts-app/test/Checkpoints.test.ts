import { expect } from "chai";
import { ethers, network } from "hardhat";
describe("ShareToken checkpoints and signatures", () => {
  it("rejects delegation to another wallet even via signature", async () => {
    const [owner, a, b] = await ethers.getSigners();
    const t = await ethers.deployContract("ShareToken", [owner.address]);
    const n = await ethers.provider.getNetwork();
    const expiry = BigInt(Math.floor(Date.now() / 1000) + 86400);
    const sig = ethers.Signature.from(
      await a.signTypedData(
        {
          name: "Company Share",
          version: "1",
          chainId: n.chainId,
          verifyingContract: await t.getAddress(),
        },
        {
          Delegation: [
            { name: "delegatee", type: "address" },
            { name: "nonce", type: "uint256" },
            { name: "expiry", type: "uint256" },
          ],
        },
        { delegatee: b.address, nonce: 0, expiry },
      ),
    );
    await expect(t.delegateBySig(b.address, 0, expiry, sig.v, sig.r, sig.s)).to
      .be.reverted;
  });
  it("keeps historical total supply and voting power unchanged after issuance", async () => {
    const [owner, a] = await ethers.getSigners();
    const t = await ethers.deployContract("ShareToken", [owner.address]);
    await t.issue(a.address, 101);
    await t.connect(a).delegate(a.address);
    const snap = await ethers.provider.getBlockNumber();
    await network.provider.send("evm_mine");
    await t.issue(a.address, 999);
    expect(await t.getPastVotes(a.address, snap)).eq(101);
    expect(await t.getPastTotalSupply(snap)).eq(101);
  });
});
