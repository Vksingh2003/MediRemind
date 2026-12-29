import { chromium } from "playwright";
const b = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
for (const width of [1360, 390]) {
  let p = await b.newPage({ viewport: { width, height: 960 } });
  p.on("pageerror", (e) => console.log(e.message));
  await p.goto("http://localhost:8787");
  await p.waitForTimeout(800);
  await p.screenshot({ path: "/tmp/" + width + ".png" });
  console.log(
    await p.evaluate(() => [
      document.body.scrollWidth,
      document.body.innerText.slice(0, 90),
    ]),
  );
  await p.getByText("Explore Demo").click();
  await p.getByText("Priya", { exact: false }).count();
  await p.getByRole("button", { name: "Caregiver", exact: true }).click();
  await p.getByText(/Hello, Priya/).waitFor();
}
await b.close();
