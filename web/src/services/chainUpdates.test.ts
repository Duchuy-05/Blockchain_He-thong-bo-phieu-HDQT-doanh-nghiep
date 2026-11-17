import { describe, it, expect, vi } from "vitest";
import { watchChainUpdates } from "./chainUpdates";
describe("chain updates", () => {
  it("refreshes on a new block and stops on cleanup", async () => {
    let listener: () => void = () => {};
    const provider = {
      on: vi.fn(async (_event: string, fn: () => void) => {
        listener = fn;
      }),
      off: vi.fn(async () => {}),
    };
    const refresh = vi.fn();
    const stop = watchChainUpdates(provider, refresh);
    listener();
    expect(refresh).toHaveBeenCalledTimes(1);
    stop();
    listener();
    expect(refresh).toHaveBeenCalledTimes(1);
    await Promise.resolve();
    expect(provider.off).toHaveBeenCalledWith("block", expect.any(Function));
  });
});
