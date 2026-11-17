import { ethers, network } from "hardhat";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
async function main() {
  if (network.name !== "localhost") throw Error("This helper is local-only.");
  if ((await ethers.provider.getNetwork()).chainId !== 31337n)
    throw Error("Expected disposable Hardhat chain 31337.");
  const address = process.env.DEMO_WALLET;
  if (!address || !ethers.isAddress(address))
    throw Error("Set DEMO_WALLET to a public wallet address.");
  const env = readFileSync(resolve(__dirname, "../../web/.env.local"), "utf8");
  const tokenAddress = env.match(/VITE_SHARE_TOKEN_ADDRESS=(.+)/)![1].trim();
  const votingAddress = env.match(/VITE_BOARD_VOTING_ADDRESS=(.+)/)![1].trim();
  const token = await ethers.getContractAt("ShareToken", tokenAddress);
  const voting = await ethers.getContractAt("BoardVoting", votingAddress);
  await network.provider.send("hardhat_setBalance", [
    address,
    "0x56BC75E2D63100000",
  ]);
  const owner = await token.owner();
  // Local provisioning only; browser writes always go through Rabby.
  await network.provider.send("hardhat_impersonateAccount", [owner]);
  try {
    const ownerSigner = await ethers.getSigner(owner);
    await network.provider.send("hardhat_setBalance", [owner, "0x56BC75E2D63100000"]);
    const ownedToken = token.connect(ownerSigner);
    if ((await token.balanceOf(address)) === 0n)
      await (await ownedToken.issue(address, 1000)).wait();
    if (process.env.DEMO_ROLE !== "shareholder") {
      await (await voting.grantRole(await voting.DEFAULT_ADMIN_ROLE(), address)).wait();
      await (await voting.grantRole(await voting.SECRETARY_ROLE(), address)).wait();
      if (owner.toLowerCase() !== address.toLowerCase())
        await (await ownedToken.transferOwnership(address)).wait();
    }
  } finally {
    await network.provider.send("hardhat_stopImpersonatingAccount", [owner]);
  }
  console.log("Prepared local wallet:", address);
  console.log(
    "Connect Rabby, activate voting power, then create a NEW proposal/election after activation.",
  );
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
