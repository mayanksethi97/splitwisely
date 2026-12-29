import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
test("two users share only after invitation, members can post, owner controls group", async () => {
  const db = new PGlite();
  await db.exec(
    `create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);create function auth.uid() returns uuid language sql as $$ select current_setting('app.user_id')::uuid $$;`,
  );
  for (const file of readdirSync("supabase/migrations").sort())
    await db.exec(readFileSync("supabase/migrations/" + file, "utf8"));
  const [a, b] = [crypto.randomUUID(), crypto.randomUUID()];
  await db.exec(
    `insert into auth.users values ('${a}'),('${b}');set role authenticated;`,
  );
  const login = (id) => db.exec(`set app.user_id='${id}'`);
  const call = async (op, d = {}) =>
    (
      await db.query("select public.splitwisely_api($1,$2) as response", [
        op,
        JSON.stringify(d),
      ])
    ).rows[0].response;
  await login(a);
  const gid = await call("create", {
    name: "Test",
    icon: "🍕",
    myName: "Alex",
    currency: "INR",
  });
  await call("add", { gid, name: "Sam" });
  const [g] = await call("list");
  assert.equal(g.simplify, false);
  await call("simplify", { gid, enabled: true });
  assert.equal((await call("list"))[0].simplify, true);
  const person = g.people.find((p) => p.guest).id;
  const prepare = async () =>
    (
      await db.query("select public.splitwisely_prepare_mail($1) as result", [
        JSON.stringify({ gid, person, email: "Sam@example.com" }),
      ])
    ).rows[0].result;
  await assert.rejects(prepare(), /Verified group owner/);
  await db.exec(
    `reset role;update auth.users set email_confirmed_at=now() where id='${a}';set role authenticated`,
  );
  const prepared = await prepare();
  assert.equal(prepared.email, "sam@example.com");
  await assert.rejects(prepare(), /rate limit/);
  const token = (await call("list"))[0].people.find((p) => p.guest).token;
  assert.equal(token, prepared.token);
  await login(b);
  await assert.rejects(prepare(), /Verified group owner/);
  assert.deepEqual(await call("list"), []);
  await assert.rejects(call("add", { gid, name: "Eve" }));
  assert.deepEqual(await call("pending"), []);
  await assert.rejects(call("join", { token }));
  await db.exec(
    `reset role;update auth.users set email='sam@example.com' where id='${b}';set role authenticated`,
  );
  assert.deepEqual(await call("pending"), []);
  await assert.rejects(call("join", { token }));
  await db.exec(
    `reset role;update auth.users set email_confirmed_at=now() where id='${b}';set role authenticated`,
  );
  assert.equal((await call("pending"))[0].token, token);
  await call("join", { token });
  assert.deepEqual(await call("pending"), []);
  assert.deepEqual(await call("pending"), []);
  await assert.rejects(call("join", { token }));
  assert.equal((await call("list"))[0].simplify, true);
  await assert.rejects(call("simplify", { gid, enabled: false }), /owner/);
  await assert.rejects(call("delete", { gid }));
  const entry = {
    id: crypto.randomUUID(),
    title: "Food",
    mode: "Equal",
    date: "2026-12-29",
    payer: (await call("list"))[0].me,
    total: 100,
    parts: { [g.me]: 90 },
  };
  await assert.rejects(call("save", { gid, entry }));
  entry.parts[g.me] = 100;
  await call("save", { gid, entry });
  await login(a);
  const saved = (await call("list"))[0].entries[0];
  assert.equal(saved.total, 100);
  await call("save", { gid, entry: { ...saved, title: "Meal" } });
  await assert.rejects(call("save", { gid, entry: saved }));
  await call("delete", { gid });
  assert.deepEqual(await call("list"), []);
  await db.close();
});
