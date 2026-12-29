import assert from "node:assert/strict";
const origin = "http://localhost:8787";
async function account(role) {
  let cookie = "";
  async function request(path, d, expected = 200) {
    let r = await fetch(origin + "/api/" + path, {
      headers: { cookie, origin, "content-type": "application/json" },
      method: d ? "POST" : "GET",
      body: JSON.stringify(d),
    });
    if (r.headers.get("set-cookie"))
      cookie = r.headers
        .getSetCookie()
        .map((v) => v.split(";")[0])
        .join("; ");
    let x = await r.json();
    assert.equal(r.status, expected, path + " " + x.message);
    return x;
  }
  let creds = {
    name: role,
    email: crypto.randomUUID() + "@example.com",
    password: crypto.randomUUID(),
  };
  await request("auth/sign-up/email", creds);
  await request("setup", {
    role,
    phone: "+919876543210",
    tz: "UTC",
    lang: "English",
  });
  await request("auth/sign-out", {});
  await request("auth/sign-in/email", creds);
  return (a = "", d, status) => request(role + (a ? "/" + a : ""), d, status);
}
let p = await account("patient"),
  c = await account("caregiver");
let { code } = await p("invite", {});
await c("connect", { code, relationship: "Son" });
await c("connect", { code, relationship: "Son" }, 403);
assert.equal((await c()).people.length, 0);
let id = (await p()).links[0].id;
await p("approve", {
  id,
  schedule: true,
  history: true,
  alerts: true,
  refills: true,
});
let dt = new Date(Date.now() - 3600000).toISOString();
await p("medicine", {
  name: "Sample",
  strength: "1 mg",
  qty: 1,
  unit: "tablet",
  type: "Tablet",
  mode: "Daily",
  interval: 1,
  times: dt.slice(11, 16),
  start: dt.slice(0, 10),
  end: "",
  food: "After food",
  doctor: "",
  instructions: "",
  stock: 3,
  threshold: 2,
  status: "Active",
});
let d = (await p()).people[0].doses.at(-1);
assert.ok(d);
await c("dose", { id: d.id, status: "Taken" }, 403);
async function cron() {
  let r = await fetch(origin + "/cdn-cgi/handler/scheduled?cron=*+*+*+*+*");
  assert.equal(r.status, 200);
  await new Promise((r) => setTimeout(r, 300));
}
await cron();
await cron();
let view = await c();
assert.equal(view.people[0].doses.at(-1).status, "Unconfirmed");
assert.ok(view.notes.length);
await p("dose", { id: d.id, status: "Taken" });
await p("dose", { id: d.id, status: "Taken" }, 403);
await cron();
await cron();
view = await c();
assert.equal(view.people[0].doses.at(-1).status, "Taken");
assert.equal(view.people[0].meds[0].stock, 2);
assert.equal(view.notes.length, 2);
await p("remove", { id });
assert.equal((await c()).people.length, 0);
await p("delete", {});
await c("delete", {});
console.log("Integration passed");
