import { chromium } from "playwright";
import assert from "node:assert/strict";
let b = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
let p = await b.newPage({ viewport: { width: 390, height: 850 } });
p.setDefaultTimeout(8000);
let errors = [];
p.on("pageerror", (e) => errors.push(e.message));
p.on("response", (r) => {
  if (r.status() >= 400) console.log(r.url(), r.status());
});
try {
  let fill = (n, v) => p.locator('input[name="' + n + '"]').fill(v);
  let click = (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  await p.goto("http://localhost:8787/register/patient");
  let password = crypto.randomUUID();
  for (let [k, v] of Object.entries({
    name: "Fictional Patient",
    phone: "+919876543210",
    email: crypto.randomUUID() + "@example.com",
    password,
    confirm: password,
  }))
    await fill(k, v);
  await p.locator("input[type=checkbox]").last().check();
  await click("Create account");
  await p.waitForURL("**/patient/dashboard");
  await p.reload();
  await click("+ Add Medicine");
  for (let [k, v] of Object.entries({
    name: "Example",
    strength: "5 mg",
    qty: "1",
    unit: "tablet",
    stock: "7",
  }))
    await fill(k, v);
  await click("Save medicine");
  await p.waitForURL("**/patient/medicines");
  await p.getByText("Example 5 mg").first().waitFor();
  await click("Dashboard");
  await click("Taken");
  await p.getByText("1 of 1 confirmed today").waitFor();
  assert.ok(await p.evaluate(() => document.body.scrollWidth <= 390));
  await click("Settings");
  p.on("dialog", (d) => d.accept());
  await click("Delete account");
  await p.waitForURL("http://localhost:8787/");
  assert.deepEqual(errors, []);
  console.log("Forms passed");
} catch (e) {
  console.log(errors, (await p.locator("body").innerText()).slice(-450));
  throw e;
} finally {
  await b.close();
}
