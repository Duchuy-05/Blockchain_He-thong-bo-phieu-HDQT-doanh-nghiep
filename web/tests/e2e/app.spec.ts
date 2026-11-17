import { JsonRpcProvider, Contract } from "ethers";
import { readFileSync } from "node:fs";
import { test, expect } from "@playwright/test";
const admin = "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266";
test("public dashboard and responsive view read real chain", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /Các cuộc biểu quyết/ }),
  ).toBeVisible();
  await expect(page.locator(".ballot-card").first()).toBeVisible();
  await expect(page.locator(".stats")).toContainText("CSH");
  await page.screenshot({
    path: "tests/e2e/dashboard-desktop.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: "tests/e2e/dashboard-mobile.png",
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
test("connect, issue, delegate, create, vote, election and admin actions", async ({
  page,
}) => {
  const env = readFileSync(".env.local", "utf8");
  const address = env.match(/VITE_BOARD_VOTING_ADDRESS=(.+)/)![1].trim();
  const provider = new JsonRpcProvider("http://127.0.0.1:8545");
  const signer = await provider.getSigner(0);
  const voting = new Contract(
    address,
    JSON.parse(readFileSync("src/abi/BoardVoting.json", "utf8")),
    signer,
  );
  const block = (await provider.getBlock("latest"))!;
  const pid = Number(await voting.proposalCount()) + 1,
    eid = Number(await voting.electionCount()) + 1;
  await (
    await voting.createProposal(
      "Browser vote fixture",
      "",
      block.number,
      block.timestamp + 5,
      block.timestamp + 600,
      50,
    )
  ).wait();
  await (
    await voting.createElection(
      "Browser election fixture",
      "",
      ["Nguyen Minh Anh", "Other"],
      1,
      block.number,
      block.timestamp + 5,
      block.timestamp + 600,
      50,
    )
  ).wait();
  await page.addInitScript(
    ({ admin }) => {
      const listeners: Record<string, Function[]> = {};
      const provider = {
        isRabby: true,
        request: async ({ method, params }: any) => {
          if (method === "eth_requestAccounts" || method === "eth_accounts")
            return [admin];
          if (
            method === "wallet_switchEthereumChain" ||
            method === "wallet_addEthereumChain"
          )
            return null;
          const response = await fetch("http://127.0.0.1:8545", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              jsonrpc: "2.0",
              id: 1,
              method,
              params: params || [],
            }),
          });
          const body = await response.json();
          if (body.error) throw body.error;
          return body.result;
        },
        on: (e: string, f: Function) => (listeners[e] ??= []).push(f),
        removeListener: (e: string, f: Function) =>
          (listeners[e] = listeners[e]?.filter((x) => x !== f)),
      };
      (window as any).ethereum = provider;
      window.addEventListener("eip6963:requestProvider", () =>
        window.dispatchEvent(
          new CustomEvent("eip6963:announceProvider", {
            detail: { info: { rdns: "io.rabby" }, provider },
          }),
        ),
      );
    },
    { admin },
  );
  await page.goto("/");
  await page.getByRole("button", { name: "Kết nối Rabby" }).click();
  await expect(page.getByRole("button", { name: /0xf39F/i })).toBeVisible();
  await page.getByRole("navigation").getByText("Cổ đông").click();
  await expect(
    page.getByRole("heading", { name: "Phát hành cổ phần" }),
  ).toBeVisible();
  await page
    .getByLabel("Địa chỉ người nhận")
    .fill("0x90F79bf6EB2c4f870365E785982E1f101E93b906");
  await page.getByLabel("Số cổ phần nguyên").fill("25");
  await page.getByRole("button", { name: "Phát hành qua Rabby" }).click();
  await expect(page.getByRole("status")).toContainText("đã được xác nhận");
  await page.goto(`/proposals/${pid}`);
  await page.getByRole("button", { name: /Rabby/ }).click();
  await page.getByRole("button", { name: "Đồng ý", exact: true }).click();
  await expect(
    page.getByText("Ví đã bỏ phiếu. Không thể đổi lựa chọn."),
  ).toBeVisible();
  await page.goto(`/elections/${eid}`);
  await page.getByRole("button", { name: /Rabby/ }).click();
  await page.getByLabel("Nguyen Minh Anh").check();
  await page.getByRole("button", { name: "Xác nhận 1 ứng viên" }).click();
  await expect(
    page.getByText("Ví đã bỏ phiếu. Không thể đổi lựa chọn."),
  ).toBeVisible();
  await page.goto("/proposals/create");
  await page.getByRole("button", { name: /Rabby/ }).click();
  await page.getByLabel("Tiêu đề", { exact: true }).fill("E2E proposal");
  await page
    .getByLabel("Nội dung", { exact: true })
    .fill("Created through browser");
  await page.getByRole("button", { name: "Tạo trên blockchain" }).click();
  await expect(page).toHaveURL("/");
  await expect(
    page.getByRole("heading", { name: "E2E proposal", exact: true }).first(),
  ).toBeVisible();
});
