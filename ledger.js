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
export function sample() {
  const people = [
    "Alex Morgan",
    "Priya Sharma",
    "Rahul Mehta",
    "Neha Kapoor",
    "Arjun Patel",
    "Sara Khan",
  ].map((name, i) => ({ id: "p" + i, name }));
  const group = (name, icon, ids, items) => ({
    id: crypto.randomUUID(),
    name,
    icon,
    owner: "p0",
    currency: "INR",
    people: ids.map((i) => people[i]),
    entries: items.map(([title, category, amount, p, ids, days]) => {
      const weights = Object.fromEntries(ids.map((i) => ["p" + i, 1]));
      return {
        id: crypto.randomUUID(),
        title,
        category,
        total: amount * 100,
        payer: "p" + p,
        date: date(days),
        mode: "Equal",
        weights,
        parts: split(amount * 100, "Equal", weights),
        author: "p0",
      };
    }),
  });
  return [
    group(
      "Goa Trip",
      "🏝️",
      [0, 1, 2, 3],
      [
        ["Dinner at Thalassa", "Food", 3600, 0, [0, 1, 2, 3], 0],
        ["Cab to airport", "Travel", 1250, 2, [0, 2], 1],
        ["Beach villa", "Stay", 12000, 0, [0, 1, 2, 3], 5],
      ],
    ),
    group(
      "Flatmates",
      "🏠",
      [0, 4, 5],
      [
        ["Weekly groceries", "Groceries", 1860, 4, [0, 4, 5], 0],
        ["Electricity bill", "Bills", 2460, 5, [0, 4, 5], 2],
        ["Wi-Fi recharge", "Bills", 990, 0, [0, 4, 5], 4],
      ],
    ),
    group(
      "Weekend Crew",
      "🍕",
      [0, 1, 2, 3, 4],
      [
        ["Movie tickets", "Entertainment", 1800, 0, [0, 1, 2, 3], 1],
        ["Sunday brunch", "Food", 2700, 1, [0, 1, 4], 3],
      ],
    ),
  ];
}
