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
