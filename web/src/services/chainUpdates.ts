type BlockSource = {
  on: (event: "block", listener: () => void) => Promise<unknown>;
  off: (event: "block", listener: () => void) => Promise<unknown>;
};
export function watchChainUpdates(provider: BlockSource, refresh: () => void) {
  let live = true;
  const listener = () => {
    if (live) refresh();
  };
  const attached = provider.on("block", listener);
  void attached.catch(() => {});
  return () => {
    live = false;
    void attached.then(() => provider.off("block", listener)).catch(() => {});
  };
}
