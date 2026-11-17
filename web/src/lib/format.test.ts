import { describe, it, expect } from "vitest";
import { percent, shares } from "./format";
describe("share precision", () => {
  it("preserves integers above Number.MAX_SAFE_INTEGER", () => {
    expect(shares(9007199254740993n).replace(/\D/g, "")).toBe(
      "9007199254740993",
    );
    expect(percent(1n, 3n)).toBe("33.33");
    expect(percent(0n, 0n)).toBe("0.00");
  });
});
