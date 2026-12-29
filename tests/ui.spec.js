import { test, expect } from "@playwright/test";
test.use({ channel: "chrome" });
test("groups, people, exact splits, balances, settlement and deletion", async ({
  page: p,
}) => {
  p.on("pageerror", (e) => console.log(e));
  await p.goto(process.env.TEST_URL || "http://localhost:5284");
  const btn = (name) =>
    p
      .getByRole("button", { name, exact: true })
      .last()
      .click({ timeout: 3000 });
  const input = (name, value) =>
    p.getByLabel(name, { exact: true }).last().fill(value, { timeout: 3000 });
  await p.screenshot({ path: "/tmp/splitdesktop.png" });
  await p.setViewportSize({ width: 390, height: 844 });
  await p.screenshot({ path: "/tmp/splitphone.png" });
  await btn("Menu");
  await btn("Create group");
  await input("Group name", "Holiday");
  await btn("Create group");
  await btn("Add people");
  await input("Person’s name", "Sam");
  await btn("Add person");
  await btn("Close");
  await btn("Add expense");
  await input("Description", "Lunch");
  await input("Amount (INR)", "500");
  await p.getByLabel("Split method").selectOption("Dutch");
  await input("Sam", "200");
  await input("Alex Morgan", "300");
  await btn("Save expense");
  await expect(p.getByText("Lunch")).toBeVisible();
  await btn("Settle up");
  await btn("Record payment");
  await expect(p.getByText("All settled up.")).toBeVisible();
  await btn("Edit group");
  await input("Group name", "Trip");
  await btn("Save changes");
  await expect(p.locator("h1")).toContainText("Trip");
  p.on("dialog", (d) => d.accept());
  await btn("Edit group");
  await btn("Delete group");
  await expect(p.locator("h1")).toHaveText("Groups");
});
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
test("two browser sessions using simulated Auth and real SQL", async ({
  browser,
}) => {
  const db = new PGlite();
  await db.exec(
    `create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql as $$ select current_setting('app.user_id')::uuid $$;`,
  );
  for (const file of readdirSync("supabase/migrations").sort())
    await db.exec(readFileSync("supabase/migrations/" + file, "utf8"));
  async function user(name, path) {
    const id = crypto.randomUUID();
    await db.exec(
      `reset role;insert into auth.users values ('${id}');set role authenticated`,
    );
    const context = await browser.newContext({
      permissions: ["clipboard-read", "clipboard-write"],
    });
    const page = await context.newPage();
    await page.route("https://split-test.supabase.co/**", async (route) => {
      const req = route.request();
      if (req.url().includes("/auth/"))
        return route.fulfill({
          json: {
            access_token: "test",
            refresh_token: "test",
            expires_in: 3600,
            token_type: "bearer",
            user: {
              id,
              email: name + "@example.com",
              user_metadata: { display_name: name },
            },
          },
        });
      const { op, data } = req.postDataJSON();
      const json = await db.transaction(async (tx) => {
        await tx.exec(`set local app.user_id='${id}'`);
        return (
          await tx.query("select public.splitwisely_api($1,$2) as result", [
            op,
            JSON.stringify(data),
          ])
        ).rows[0].result;
      });
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify(json),
      });
    });
    await page.goto(path);
    const btn = (name) =>
      page
        .getByRole("button", { name, exact: true })
        .last()
        .click({ timeout: 4000 });
    const fill = (label, v) =>
      page.getByLabel(label, { exact: true }).fill(v, { timeout: 4000 });
    if (path === "/") await btn("Sign in / Sign up");
    await fill("Email", name + "@example.com");
    await fill("Password", "test-pass");
    await btn("Sign in");
    return { page, btn, fill };
  }
  const a = await user("Ann", "/");
  await expect(a.page.getByText("Start your first group")).toBeVisible();
  await a.btn("Create group");
  await a.fill("Group name", "Shared");
  await a.btn("Create group");
  await a.btn("Add people");
  await a.fill("Person’s name", "Sam");
  await a.btn("Add person");
  await a.btn("Copy invitation link");
  await expect(a.page.getByText(/Invite copied/)).toBeVisible();
  const link = await a.page.evaluate(() => navigator.clipboard.readText());
  const b = await user("Sam", link);
  await b.btn("Accept invitation");
  await expect(b.page.locator("h1")).toContainText("Shared");
  await b.btn("Add expense");
  await b.fill("Description", "Groceries for two");
  await b.fill("Amount (INR)", "200");
  await b.btn("Save expense");
  await expect(b.page.getByText("Groceries for two")).toBeVisible();
  await a.page.reload();
  await expect(a.page.getByText("Groceries for two")).toBeVisible();
  await expect(a.page.getByText("You borrowed")).toBeVisible();
  await db.close();
});
