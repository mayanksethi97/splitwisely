import test from "node:test";
import assert from "node:assert/strict";
import { split, balances, cents } from "../ledger.js";
test("rounding and custom shares", () => {
  assert.deepEqual(split(100, "Equal", { a: 1, b: 1, c: 1 }), {
    a: 34,
    b: 33,
    c: 33,
  });
  for (const m of ["Percent", "Shares", "Dutch"])
    assert.deepEqual(split(10000, m, { a: 25, b: 75 }), { a: 2500, b: 7500 });
  assert.throws(() => split(105, "Dutch", { a: 1 }));
  assert.throws(() => split(105, "Percent", { a: 95 }));
  assert.throws(() => cents("1.222"));
});
test("all debts cancel across members", () => {
  const g = {
    people: [{ id: "a" }, { id: "b" }],
    entries: [{ payer: "a", total: 101, parts: { a: 51, b: 50 } }],
  };
  assert.equal(
    g.people.flatMap((p) => balances(g, p.id)).reduce((a, p) => a + p.net, 0),
    0,
  );
});

import { transfers } from "../ledger.js";
const debt = (from, payer, total) => ({
  payer,
  parts: { [from]: total },
  total,
});
test("chain, cycle, partial and full payment", () => {
  const g = {
    people: ["a", "b", "c"].map((id) => ({ id })),
    entries: [debt("a", "b", 5021), debt("b", "c", 5021)],
    simplify: true,
  };
  assert.deepEqual(transfers(g), [{ from: "a", to: "c", amount: 5021 }]);
  assert.deepEqual(
    balances(g, "b").map((x) => x.net),
    [0, 0],
  );
  g.entries.push({ ...debt("c", "a", 2020), mode: "Payment" });
  assert.deepEqual(transfers(g), [{ from: "a", to: "c", amount: 3001 }]);
  g.entries.push({ ...debt("c", "a", 3001), mode: "Payment" });
  assert.deepEqual(transfers(g), []);
  assert.equal(transfers(g, false).length, 3);
});
test("separate pairs stay separate", () => {
  const g = { entries: [debt("a", "b", 50), debt("c", "d", 100)] };
  assert.deepEqual(transfers(g, true), transfers(g, false));
});
test("400 varied ledgers preserve every net balance without extra payments or intermediaries", () => {
  let seed = 29;
  const rand = (n) => (seed = (seed * 16807) % 2147483647) % n;
  for (let i = 0; i < 400; i++) {
    const ids = Array.from({ length: 3 + rand(14) }, (_, i) => String(i));
    const g = {
      entries: Array.from({ length: rand(70) }, () =>
        debt(ids[rand(ids.length)], ids[rand(ids.length)], 1 + rand(10000)),
      ),
    };
    const direct = transfers(g, false),
      simple = transfers(g, true);
    assert.ok(simple.length <= direct.length);
    assert.deepEqual(
      simple,
      transfers({ entries: g.entries.toReversed() }, true),
    );
    for (const id of ids) {
      const net = (rows) =>
        rows.reduce(
          (n, t) =>
            n + (t.to === id ? t.amount : t.from === id ? -t.amount : 0),
          0,
        );
      const expected = g.entries.reduce(
        (n, e) => n + (e.payer === id ? e.total : 0) - (e.parts[id] || 0),
        0,
      );
      assert.equal(net(simple), expected);
      assert.equal(net(direct), expected);
      assert.ok(
        !simple.some((t) => t.to === id) || !simple.some((t) => t.from === id),
      );
    }
  }
});
