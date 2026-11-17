export const shares = (value: bigint) => value.toLocaleString("vi-VN");
export const percent = (part: bigint, total: bigint) =>
  total === 0n ? "0.00" : (Number((part * 10000n) / total) / 100).toFixed(2);
export const short = (address: string) =>
  address.slice(0, 6) + "…" + address.slice(-4);
export const date = (value: bigint) =>
  new Date(Number(value) * 1000).toLocaleString("vi-VN", {
    timeZoneName: "short",
  });
export const states = [
  "Sắp diễn ra",
  "Đang diễn ra",
  "Không đạt quorum",
  "Thông qua",
  "Không thông qua",
  "Đã hủy",
  "Hòa phiếu · cần bầu lại",
];
