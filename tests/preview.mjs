import { chromium } from "playwright";
import assert from "node:assert/strict";
const origin = process.env.PREVIEW_ORIGIN;
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  for (const role of ["patient", "caregiver"]) {
    const p = await browser.newPage({ serviceWorkers: "block" });
    p.setDefaultTimeout(10000);
    await p.route(origin + "/**", async (route) => {
      let u = new URL(route.request().url());
      let r = await route.fetch({
        url: "http://localhost:3000" + u.pathname,
        headers: { ...route.request().headers(), origin },
      });
      if (u.pathname.startsWith("/api/"))
        console.log(u.pathname, r.status(), !!r.headers()["x-medi-preview"]);
      await route.fulfill({ response: r });
    });
    await p.goto(origin + "/login/" + role);
    const creds = {
      email: crypto.randomUUID() + "@example.com",
      password: crypto.randomUUID(),
      name: "Test User",
    };
    const post = (path, d) =>
      p.evaluate(
        async ({ path, d }) => {
          let r = await fetch("/api/" + path, {
            method: "POST",
            headers: {
              "content-type": "application/json",
              "x-medi-preview":
                sessionStorage.getItem("medi-preview-session") || "",
            },
            body: JSON.stringify(d),
          });
          return r.status;
        },
        { path, d },
      );
    assert.equal(await post("auth/sign-up/email", creds), 200);
    await p.getByLabel("Email address").fill(creds.email);
    await p.locator("input[name=password]").fill(creds.password);
    await p.getByRole("button", { name: /Login as/ }).click();
    await p.waitForURL("**/" + role + "/dashboard");
    await p.locator("input[name=phone]").fill("+919876543210");
    await p.locator("input[type=checkbox]").check();
    await p.getByText("Save and continue").click();
    await p.getByText("Hello, Test").waitFor();
    await p.reload();
    await p.getByText("Hello, Test").waitFor();
    assert.equal(await post(role + "/delete", {}), 200);
    await p.close();
  }
} finally {
  await browser.close();
}
