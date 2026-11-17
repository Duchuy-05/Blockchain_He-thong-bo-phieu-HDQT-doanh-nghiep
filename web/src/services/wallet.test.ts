import { describe, it, expect } from "vitest";
import { isRabbyAnnouncement } from "./wallet";
describe("wallet discovery", () => {
  it("selects Rabby from multiple injected wallets", () => {
    expect(
      isRabbyAnnouncement({
        info: { rdns: "io.rabby" },
        provider: { request() {} },
      }),
    ).toBe(true);
    expect(
      isRabbyAnnouncement({
        info: { rdns: "io.metamask" },
        provider: { request() {} },
      }),
    ).toBe(false);
  });
});
