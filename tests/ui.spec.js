import { test, expect } from "@playwright/test";
test.use({ channel: "chrome" });
test("signed out visitors see only login, with Google when enabled", async ({
  page,
}) => {
  await page.route("https://split-test.supabase.co/auth/v1/settings", (r) =>
    r.fulfill({ json: { external: { google: true } } }),
  );
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/");
  await expect(page.locator("main")).toHaveCount(0);
  await expect(page.getByLabel("Email")).toBeVisible();
  await page.route("https://split-test.supabase.co/auth/v1/authorize**", (r) =>
    r.fulfill({ body: "OAuth redirect" }),
  );
  const redirect = page.waitForRequest((r) => r.url().includes("/authorize?"));
  await page.getByText("Continue with Google").click();
  expect(new URL((await redirect).url()).searchParams.get("provider")).toBe(
    "google",
  );
});
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
test("two browser sessions using simulated Auth and real SQL", async ({
  browser,
}) => {
  const db = new PGlite();
  await db.exec(
    `create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);create function auth.uid() returns uuid language sql as $$ select current_setting('app.user_id')::uuid $$;`,
  );
  for (const file of readdirSync("supabase/migrations").sort())
    await db.exec(readFileSync("supabase/migrations/" + file, "utf8"));
  async function user(name, path) {
    const id = crypto.randomUUID();
    await db.exec(
      `reset role;insert into auth.users values ('${id}','${name}@example.com',now());set role authenticated`,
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
    await page.route("**/.netlify/functions/invite", async (route) => {
      const req = route.request();
      if (req.method() === "GET")
        return route.fulfill({ json: { enabled: true } });
      expect(req.headers().authorization).toBe("Bearer test");
      await db.transaction(async (tx) => {
        await tx.exec(`set local app.user_id='${id}'`);
        await tx.query("select public.splitwisely_prepare_mail($1)", [
          req.postData(),
        ]);
      });
      return route.fulfill({ status: 202, json: { accepted: true } });
    });
    await page.goto(path);
    const btn = (name) =>
      page
        .getByRole("button", { name, exact: true })
        .last()
        .click({ timeout: 4000 });
    const fill = (label, v) =>
      page.getByLabel(label, { exact: true }).fill(v, { timeout: 4000 });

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
  await a.btn("Invite by email");
  await a.fill("Email address", "sam@example.com");
  await a.btn("Send invitation");
  await expect(a.page.getByText(/Gmail accepted/)).toBeVisible();
  const b = await user("Sam", "/");
  await b.page.setViewportSize({ width: 360, height: 800 });
  await expect(b.page.getByText("Group invitations")).toBeVisible();
  await b.btn("Join group");
  await expect(b.page.locator("h1")).toContainText("Shared");
  await b.btn("Add expense");
  await b.fill("Description", "Groceries for two");
  await b.fill("Amount (INR)", "200");
  await b.btn("Save expense");
  await expect(b.page.getByText("Groceries for two")).toBeVisible();
  await a.page.reload();
  await expect(a.page.getByText("Groceries for two")).toBeVisible();
  await expect(a.page.getByText("You borrowed")).toBeVisible();
  await a.page
    .getByRole("button", { name: /Shared/ })
    .first()
    .click();
  const toggle = a.page.getByRole("switch", { name: "Simplify debts" });
  await expect(toggle).not.toBeChecked();
  await toggle.click();
  await expect(toggle).toBeChecked();
  await expect(
    a.page
      .getByRole("region", { name: "Final status" })
      .getByRole("row")
      .last(),
  ).toContainText("You");
  await b.page.reload();
  await b.btn("Menu");
  await b.page
    .getByRole("button", { name: /Shared/ })
    .first()
    .click();
  await expect(
    b.page.getByRole("switch", { name: "Simplify debts" }),
  ).toBeChecked();
  await expect(
    b.page.getByRole("switch", { name: "Simplify debts" }),
  ).toBeDisabled();
  await expect(
    b.page.getByText(/Only the group owner can change/),
  ).toBeVisible();
  await expect(b.page.getByText("Turn off simplification")).toHaveCount(0);
  await db.close();
});
