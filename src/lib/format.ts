const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
const dateTime = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta",
});

export const fmtNumber = (n: number) => number.format(n);
export const fmtCompact = (n: number | null) => (n === null ? "n/a" : compact.format(n));
export const fmtDateTime = (d: Date) => `${dateTime.format(d)} WIB`;
export const fmtSigned = (n: number) => `${n > 0 ? "+" : ""}${number.format(n)}`;
export const toneOf = (n: number) => (n > 0 ? "text-up" : n < 0 ? "text-down" : "text-muted");

export const fmtOpt = (n: number | null) => (n === null ? "n/a" : number.format(n));
export const fmtPct = (n: number | null) => (n === null ? "n/a" : `${number.format(n * 100)}%`);
