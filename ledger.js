export function cents(value) {
  if (!/^\d{1,9}(\.\d{1,2})?$/.test(String(value)))
    throw Error("Enter an amount with up to two decimal places.");
  return Math.round(Number(value) * 100);
}
export function split(total, mode, weights) {
  const rows = Object.entries(weights);
  if (!total || !rows.length)
    throw Error("Enter a positive amount and select people.");
  const units = rows.map(([, v]) => (mode === "Equal" ? 1 : cents(v || 0)));
  const sum = units.reduce((a, b) => a + b, 0);
  if (mode === "Dutch" && total !== sum)
    throw Error("Individual amounts must add up to the bill.");
  if (mode === "Percent" && sum !== 10000)
    throw Error("Percentages must add up to 100.");
  if (!sum) throw Error("Enter shares.");
  const parts = units.map((w) =>
    Number((BigInt(total) * BigInt(w)) / BigInt(sum)),
  );
  let left = total - parts.reduce((a, b) => a + b, 0);
  const remainder = (i) =>
    Number((BigInt(total) * BigInt(units[i])) % BigInt(sum));
  const order = parts
    .map((_, i) => i)
    .sort((a, b) => remainder(b) - remainder(a));
  for (let i = 0; i < left; i++) parts[order[i]]++;
  return Object.fromEntries(rows.map(([id], i) => [id, parts[i]]));
}
export function balances(g, me) {
  return g.people
    .filter((p) => p.id !== me)
    .map((p) => ({
      ...p,
      g,
      net: g.entries.reduce(
        (n, e) =>
          n +
          (e.payer === me
            ? e.parts[p.id] || 0
            : e.payer === p.id
              ? -(e.parts[me] || 0)
              : 0),
        0,
      ),
    }));
}
export const date = (days = 0) => {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
