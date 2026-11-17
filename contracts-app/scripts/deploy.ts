import { ethers, artifacts, network } from "hardhat";
import { writeFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
async function main() {
  const [admin, a, b] = await ethers.getSigners();
  const token = await ethers.deployContract("ShareToken", [admin.address]);
  await token.waitForDeployment();
  const voting = await ethers.deployContract("BoardVoting", [
    await token.getAddress(),
    admin.address,
  ]);
  await voting.waitForDeployment();
  if (network.name === "localhost") {
    await network.provider.send("evm_setIntervalMining", [1000]);
    for (const [account, amount] of [
      [admin, 1000],
      [a, 600],
      [b, 400],
    ] as const) {
      await (await token.issue(account.address, amount)).wait();
      await (await token.connect(account).delegate(account.address)).wait();
    }
    const snapshot = await ethers.provider.getBlockNumber();
    await network.provider.send("evm_mine");
    const now = (await ethers.provider.getBlock("latest"))!.timestamp;
    await (
      await voting.createProposal(
        "Phê duyệt kế hoạch kinh doanh 2027",
        "Biểu quyết kế hoạch kinh doanh và ngân sách năm 2027.",
        snapshot,
        now + 15,
        now + 604800,
        50,
      )
    ).wait();
    await (
      await voting.createElection(
        "Bầu Hội đồng quản trị",
        "Chọn tối đa 2 ứng viên. Không bầu dồn phiếu; hòa ở ghế cuối cần bầu lại.",
        ["Nguyễn Minh Anh", "Trần Quốc Bảo", "Lê Thu Hà"],
        2,
        snapshot,
        now + 15,
        now + 604800,
        50,
      )
    ).wait();
  }
  const out = resolve(__dirname, "../../web/src/abi");
  mkdirSync(out, { recursive: true });
  for (const name of ["ShareToken", "BoardVoting"])
    writeFileSync(
      resolve(out, name + ".json"),
      JSON.stringify((await artifacts.readArtifact(name)).abi, null, 2),
    );
  const chainId = (await ethers.provider.getNetwork()).chainId.toString();
  writeFileSync(
    resolve(__dirname, "../../web/.env.local"),
    `VITE_CHAIN_ID=${chainId}\nVITE_RPC_URL=${network.config.url || "http://127.0.0.1:8545"}\nVITE_SHARE_TOKEN_ADDRESS=${await token.getAddress()}\nVITE_BOARD_VOTING_ADDRESS=${await voting.getAddress()}\nVITE_DEPLOY_BLOCK=${(await token.deploymentTransaction()!.wait())!.blockNumber}\n`,
  );
  console.log(
    JSON.stringify(
      {
        chainId,
        token: await token.getAddress(),
        voting: await voting.getAddress(),
        admin: admin.address,
      },
      null,
      2,
    ),
  );
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
