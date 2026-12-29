// Use a disposable confirmed account in the production project.
import { chromium, expect } from "@playwright/test";
const [user] = JSON.parse(process.env.SW_USERS);
const browser = await chromium.launch({ channel: "chrome" });
const p = await browser.newPage({ viewport: { width: 360, height: 800 } });
const base = "https://splitwisely-i44t.netlify.app/";
p.setDefaultTimeout(10000);
const btn = (name) =>
  p.getByRole("button", { name, exact: true }).last().click();
const fill = (name, v) => p.getByLabel(name, { exact: true }).fill(v);
p.on("dialog", (d) => d.accept());
try {
  await p.goto(base);
  await fill("Email", user.email);
  await fill("Password", user.pass);
  await btn("Sign in");
  await expect(p.getByText("Start your first group")).toBeVisible();
  await btn("Create group");
  await fill("Group name", "Debt test");
  await btn("Create group");
  await btn("Add people");
  for (const name of ["Bo", "Cy"]) {
    await fill("Person’s name", name);
    await btn("Add person");
    await expect(
      p.getByRole("button", { name: "Invite " + name + " by email" }),
    ).toBeVisible();
  }
  await btn("Close");
  for (const [payer, borrower] of [
    ["Bo", "You"],
    ["Cy", "Bo"],
  ]) {
    await btn("Add expense");
    await fill("Description", "Paid by " + payer);
    await fill("Amount (INR)", "500");
    await p.locator("select[name=payer]").selectOption({ label: payer });
    for (const name of ["You", "Bo", "Cy"])
      if (name !== borrower)
        await p.getByRole("checkbox", { name, exact: true }).uncheck();
    await btn("Save expense");
    await expect(p.getByText("Paid by " + payer)).toBeVisible();
  }
  const status = p.getByRole("region", { name: "Final status" });
  const toggle = status.getByRole("switch");
  await expect(status.locator("tbody tr")).toHaveCount(2);
  await expect(
    status.locator("tbody tr").filter({ hasText: "Cy" }),
  ).toContainText("Bo");
  await expect(toggle).not.toBeChecked();
  await btn("Compare plans");
  await expect(p.getByText("Original · 2 payments")).toBeVisible();
  await btn("Close");
  await toggle.click();
  await expect(toggle).toBeChecked();
  await expect(status.locator("tbody tr")).toHaveCount(1);
  await expect(status.getByText("Cy")).toBeVisible();
  await status.screenshot({ path: "/tmp/final-status.png" });
  await p.reload();
  await btn("Menu");
  await p
    .getByRole("button", { name: /Debt test/ })
    .first()
    .click();
  await expect(toggle).toBeChecked();
  await toggle.click();
  await expect(status.locator("tbody tr")).toHaveCount(2);
  await toggle.click();
  await expect(status.locator("tbody tr")).toHaveCount(1);
  console.log("Preview, persistence and reversal passed");
  for (const [expected, amount] of [
    ["500", "125"],
    ["375", "375"],
  ]) {
    await status.getByRole("button", { name: /Settle up with Cy/ }).click();
    await expect(p.getByLabel("You paid Cy (INR)")).toHaveValue(expected);
    await fill("You paid Cy (INR)", amount);
    await btn("Record payment");
    await expect(p.getByRole("dialog")).toHaveCount(0);
  }
  await expect(status.getByText("Everyone is settled up.")).toBeVisible();
  await btn("Edit group");
  await btn("Delete group");
  await expect(p.locator("h1")).toHaveText("Groups");
  console.log("Partial and full payments passed");
} finally {
  await browser.close();
}
