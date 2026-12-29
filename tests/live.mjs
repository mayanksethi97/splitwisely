import { chromium, expect } from "@playwright/test";
// Only run against two dedicated empty test accounts.
const users = JSON.parse(process.env.SW_USERS);
const browser = await chromium.launch({ channel: "chrome" });
const base = "https://splitwisely-i44t.netlify.app/";

async function login(i, url) {
  const p = await browser.newPage({
    viewport: { width: i ? 360 : 1366, height: 800 },
    permissions: ["clipboard-read", "clipboard-write"],
  });

  p.setDefaultTimeout(6500);
  p.on("pageerror", (e) => console.log(e.message));
  p.on("dialog", (d) => d.accept());
  p.on("response", (r) => {
    if (r.status() >= 400) console.log(r.status(), new URL(r.url()).pathname);
  });
  const btn = (name) =>
    p.getByRole("button", { name, exact: true }).last().click();
  const fill = (label, v) =>
    p.getByLabel(label, { exact: true }).last().fill(v);
  await p.goto(url);

  await fill("Email", users[i].email);
  await fill("Password", users[i].pass);
  await btn("Sign in");
  return { p, btn, fill };
}
try {
  const a = await login(0, base);
  await expect(a.p.getByText("Start your first group")).toBeVisible();
  await a.btn("Create group");
  await a.fill("Group name", "Test trip");
  await a.btn("Create group");
  await a.btn("Add people");
  await a.fill("Person’s name", "Sam");
  await a.btn("Add person");
  await a.btn("Invite Sam by email");
  await a.fill("Email for Sam", users[1].email);
  if (process.env.SW_SEND === "yes") {
    const response = a.p.waitForResponse(
      (r) =>
        r.url().endsWith("/functions/invite") &&
        r.request().method() === "POST",
      { timeout: 35000 },
    );
    await a.btn("Send invitation");
    const result = await (await response).json();
    if (!result.accepted) throw Error(result.error);
    console.log("Gmail SMTP accepted");
    await expect(a.p.getByText(/Gmail accepted/)).toBeVisible();
  } else
    await a.p
      .getByRole("button", {
        name: /^(Create invitation|Create link without sending)$/,
      })
      .click();
  await expect(a.p.getByText("Open email app")).toBeVisible();
  const draft = await a.p.getByText("Open email app").getAttribute("href");
  expect(decodeURIComponent(draft)).toContain(users[1].email);
  await a.btn("Back to members");
  await a.btn("Copy invitation link");
  await expect(a.p.getByText(/Invite copied/)).toBeVisible();
  const link = await a.p.evaluate(() => navigator.clipboard.readText());
  expect(decodeURIComponent(draft).includes(link)).toBeTruthy();
  await a.btn("Close");
  const b = await login(1, link);
  await b.btn("Accept invitation");
  await expect(b.p.locator("h1")).toContainText("Test trip");
  console.log("Joined");
  for (const mode of ["Equal", "Dutch", "Percent", "Shares"]) {
    await b.btn("Add expense");
    await b.fill("Description", "Bill " + mode);
    await b.fill("Amount (INR)", "100");
    await b.p.getByLabel("Split method").selectOption(mode);
    if (mode !== "Equal") {
      await b.fill("Sam", "30");
      await b.fill("Split Test", "70");
    }
    await b.btn("Save expense");
    await expect(b.p.getByText("Bill " + mode)).toBeVisible();
    console.log(mode);
  }
  await a.p.reload();
  await expect(a.p.getByText("Bill Dutch")).toBeVisible();
  await expect(a.p.getByText("₹260.00").first()).toBeVisible();
  await a.p.getByText("Bill Equal").click();
  await a.btn("Edit expense");
  await a.fill("Description", "Changed");
  await a.btn("Save expense");
  await a.p.getByText("Changed").click();
  await a.btn("Delete");
  await expect(a.p.getByText("Changed")).toHaveCount(0);
  await a.btn("Settle up");
  await a.btn("Record payment");
  await expect(a.p.getByText("All settled up.")).toBeVisible();
  console.log("Settled");
  await a.btn("Reports");
  const csv = a.p.waitForEvent("download");
  await a.btn("Export CSV");
  console.log((await csv).suggestedFilename());
  await a.p
    .getByRole("button", { name: /Test trip/ })
    .first()
    .click();
  await a.btn("Edit group");
  await a.fill("Group name", "Renamed");
  await a.btn("Save changes");
  await expect(a.p.locator("h1")).toContainText("Renamed");
  await a.btn("Edit group");
  await a.btn("Delete group");
  await expect(a.p.locator("h1")).toHaveText("Groups");
  console.log("Deleted");
} finally {
  await browser.close();
}
