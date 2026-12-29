import test from "node:test";
import assert from "node:assert/strict";
import { split, balances, cents, sample } from "../ledger.js";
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
  for (const g of sample())
    assert.equal(
      g.people.flatMap((p) => balances(g, p.id)).reduce((a, p) => a + p.net, 0),
      0,
    );
});
