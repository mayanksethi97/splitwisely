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
// All transfers use integer minor units. Net opposite debts within each pair first.
export function transfers(group, simplify = group.simplify) {
  const edges = new Map();
  for (const { payer, parts } of group.entries) {
    for (const [person, amount] of Object.entries(parts)) {
      if (person === payer || !amount) continue;
      const [a, b] = [person, payer].sort();
      const key = a + ":" + b;
      const edge = edges.get(key) ?? { a, b, net: 0 };
      edge.net += person === a ? amount : -amount;
      edges.set(key, edge);
    }
  }
  const direct = [];
  for (const { a, b, net } of edges.values()) {
    if (net)
      direct.push(
        net > 0
          ? { from: a, to: b, amount: net }
          : { from: b, to: a, amount: -net },
      );
  }
  direct.sort((x, y) => compare(x.from, y.from) || compare(x.to, y.to));
  if (!simplify) return direct;

  // Keep unrelated sets of people separate. For k connected people the
  // original has at least k-1 edges and matching needs at most k-1 payments.
  const adjacent = new Map(),
    net = new Map();
  function add(a, b, v) {
    if (!adjacent.has(a)) adjacent.set(a, []);
    adjacent.get(a).push(b);
    net.set(a, (net.get(a) || 0) + v);
  }
  for (const { from, to, amount } of direct) {
    add(from, to, -amount);
    add(to, from, amount);
  }
  const result = [],
    visited = new Set();
  for (const id of adjacent.keys()) {
    if (visited.has(id)) continue;
    const component = new Set([id]);
    for (const p of component) {
      visited.add(p);
      for (const q of adjacent.get(p)) component.add(q);
    }
    const original = direct.filter((t) => component.has(t.from));
    const debtors = [],
      creditors = [];
    for (const p of component) {
      const n = net.get(p);
      if (n) (n > 0 ? creditors : debtors).push({ id: p, left: Math.abs(n) });
    }
    const largest = (a, b) => b.left - a.left || compare(a.id, b.id);
    const plan = [];
    while (debtors.length) {
      debtors.sort(largest);
      creditors.sort(largest);
      const d = debtors[0];
      const c = creditors.find((x) => x.left === d.left) || creditors[0];
      const amount = Math.min(d.left, c.left);
      plan.push({ from: d.id, to: c.id, amount });
      d.left -= amount;
      c.left -= amount;
      if (!d.left) debtors.shift();
      if (!c.left) creditors.splice(creditors.indexOf(c), 1);
    }
    // Keep existing counterparties if there is no benefit to rerouting.
    const noMiddlemen = original.every(
      (t) => net.get(t.from) < 0 && net.get(t.to) > 0,
    );
    result.push(
      ...(noMiddlemen && original.length === plan.length ? original : plan),
    );
  }
  return result;
}
function compare(a, b) {
  return a === b ? 0 : a < b ? -1 : 1;
}
export function balances(g, me) {
  const amounts = new Map();
  for (const { from, to, amount } of transfers(g)) {
    if (from === me) amounts.set(to, -amount);
    if (to === me) amounts.set(from, amount);
  }
  return g.people
    .filter((p) => p.id !== me)
    .map((p) => ({ ...p, g, net: amounts.get(p.id) || 0 }));
}
export const date = (days = 0) => {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
