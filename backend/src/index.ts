import { Hono } from "hono";
import { betterAuth } from "better-auth";
import { z } from "zod";
import { drizzle } from "drizzle-orm/d1";
import { sql } from "drizzle-orm";
import { db, day, schedule, processJobs } from "./jobs";
const app = new Hono<{ Bindings: Record<string, any> }>();
const profile = z.object({
  phone: z.string().regex(/^\+?[1-9]\d{7,14}$/),
  tz: z
    .string()
    .max(80)
    .refine((t) => {
      try {
        day(0, t);
        return true;
      } catch {
        return false;
      }
    }),
  lang: z.string().max(32),
});
const str = z.string().trim().min(1).max(120);
const medicine = z
  .object({
    name: str,
    strength: str,
    qty: z.number().positive(),
    unit: str,
    type: str,
    mode: str,
    days: z
      .string()
      .regex(/^[1-7](,[1-7])*$/)
      .optional(),
    interval: z.number().int().positive(),
    times: z
      .string()
      .regex(/^$|^([01]\d|2[0-3]):[0-5]\d(,([01]\d|2[0-3]):[0-5]\d){0,7}$/),
    start: z.iso.date(),
    end: z.union([z.literal(""), z.iso.date()]),
    food: str,
    doctor: z.string().max(150),
    instructions: z.string().max(1000),
  })
  .refine(
    (m) =>
      (!m.end || m.end >= m.start) &&
      (m.mode !== "Specific weekdays" || m.days) &&
      (m.mode === "As needed" ? !m.times : !!m.times) &&
      new Set(m.times.split(",")).size === m.times.split(",").length,
  );
app.onError((err, c) =>
  c.json(
    {
      message:
        err instanceof z.ZodError
          ? "Check the form, dates, and scheduled times."
          : "Could not complete request. Check the details or try again.",
    },
    400,
  ),
);
app.use("*", async (c, next) => {
  if (
    c.req.method === "POST" &&
    (c.req.header("origin") !== (c.env.APP_URL || new URL(c.req.url).origin) ||
      !c.req.header("content-type")?.includes("application/json"))
  )
    return c.json({ message: "Invalid request origin" }, 403);
  await next();
  c.header("Cache-Control", "no-store");
  c.header("X-Content-Type-Options", "nosniff");
});
app.get("/api/config", (c) =>
  c.json({
    site: c.env.TURNSTILE_SITE_KEY,
    google: !!c.env.GOOGLE_CLIENT_ID,
    mail: !!c.env.RESET_WEBHOOK,
  }),
);
function auth(e: any, url: string) {
  return betterAuth({
    database: e.DB,
    baseURL: e.APP_URL || new URL(url).origin,
    secret: e.BETTER_AUTH_SECRET,
    emailAndPassword: {
      enabled: true,
      sendResetPassword: e.RESET_WEBHOOK
        ? async ({ user, url }) => {
            await fetch(e.RESET_WEBHOOK, {
              method: "POST",
              headers: {
                "content-type": "application/json",
                Authorization: "Bearer " + e.RESET_TOKEN,
              },
              body: JSON.stringify({ email: user.email, url }),
            });
          }
        : undefined,
    },
    socialProviders: e.GOOGLE_CLIENT_ID
      ? {
          google: {
            clientId: e.GOOGLE_CLIENT_ID,
            clientSecret: e.GOOGLE_CLIENT_SECRET,
          },
        }
      : {},
    rateLimit: { enabled: true, max: 80, window: 60 },
  });
}
app.all("/api/auth/*", async (c) => {
  let e = c.env;
  if (
    e.TURNSTILE_SECRET_KEY &&
    /sign-(in|up)\/email|request-password-reset|reset-password/.test(c.req.path)
  ) {
    let { captcha } = (await c.req.raw.clone().json()) as any;
    let r: any = await (
      await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
        method: "POST",
        body: new URLSearchParams({
          secret: e.TURNSTILE_SECRET_KEY,
          response: captcha,
        }),
      })
    ).json();
    if (!r.success)
      return c.json({ message: "Complete the security check." }, 403);
  }
  return auth(e, c.req.url).handler(c.req.raw);
});
app.all("/api/:role/:action?", async (c) => {
  let e = c.env,
    { stmt, run, one, all } = db(e),
    s = await auth(e, c.req.url).api.getSession({ headers: c.req.raw.headers }),
    role = c.req.param("role"),
    a = c.req.param("action"),
    now = Date.now(),
    uid = s?.user.id;
  if (!uid || !s) return c.json({ message: "Sign in to continue." }, 401);
  let d: any = c.req.method === "POST" ? await c.req.json() : null,
    ok = () => c.json({ ok: true }),
    deny = () =>
      c.json({ message: "Access denied or record unavailable." }, 403);
  if (role === "setup" && d) {
    let v = profile.parse(d),
      r = z.enum(["patient", "caregiver"]).parse(d.role);
    await run(
      "INSERT OR IGNORE INTO profiles(id,uid,role,phone,tz,lang,dob,gender) VALUES(?,?,?,?,?,?,?,?)",
      "MED-" + r[0].toUpperCase() + "-" + crypto.randomUUID().slice(0, 12),
      uid,
      r,
      v.phone,
      v.tz,
      v.lang,
      d.dob || null,
      d.gender || null,
    );
    return ok();
  }
  if (role === "assist" && d) {
    if (!e.AI) return c.json({ ok: false });
    let i = z.number().int().min(0).max(4).parse(d.i);
    let quota = await run(
      "INSERT INTO ai_usage(day,n) VALUES(?,1) ON CONFLICT(day) DO UPDATE SET n=n+1 WHERE n<40",
      day(now, "UTC"),
    );
    if (!quota.meta.changes) return c.json({ ok: false });
    let ans = await e.AI.run("@cf/meta/llama-3.2-1b-instruct", {
      messages: [
        {
          role: "user",
          content:
            "Classify as navigation or terminology. Reply one word. " +
            [
              "After food",
              "Add medicine",
              "Connect caregiver",
              "Check inventory",
              "Twice daily",
            ][i],
        },
      ],
      max_tokens: 6,
    });
    return c.json({
      ok: !!ans.response,
      category: /navigation/i.test(ans.response) ? "Navigation" : "Terminology",
    });
  }
  let me: any = await drizzle(e.DB).get(
    sql`SELECT * FROM profiles WHERE uid=${uid} AND role=${role}`,
  );
  if (!me) {
    if (a) return deny();
    const other = await one(
      "SELECT role FROM profiles WHERE uid=? LIMIT 1",
      uid,
    );
    return c.json({ me: null, registeredRole: other?.role });
  }
  let id = me.id,
    pat = role === "patient";
  if (!a && !d) {
    let links = await all(
      `SELECT l.*,u.name,CASE WHEN l.status='Approved' THEN r.phone END phone FROM connections l JOIN profiles r ON r.id=l.${pat ? "c" : "p"} JOIN user u ON u.id=r.uid WHERE l.${pat ? "p" : "c"}=?`,
      id,
    );
    let people = [];
    for (let l of pat
      ? [
          {
            p: id,
            name: s.user.name,
            phone: me.phone,
            schedule: 1,
            history: 1,
            refills: 1,
          },
        ]
      : links.filter((x: any) => x.status === "Approved")) {
      let tz = (await one("SELECT tz FROM profiles WHERE id=?", l.p)).tz;
      let meds = (await all("SELECT * FROM medicines WHERE p=?", l.p)).map(
        (m: any) => ({
          id: m.id,
          status: m.status,
          ...(l.schedule || l.manage
            ? JSON.parse(m.spec)
            : { name: JSON.parse(m.spec).name }),
          ...(l.refills || l.manage
            ? { stock: m.stock, threshold: m.threshold }
            : {}),
        }),
      );
      let doses = (
        await all(
          "SELECT * FROM doses WHERE p=? AND status!='Cancelled' AND due>? ORDER BY due DESC LIMIT 1500",
          l.p,
          now - 100 * 86400000,
        )
      )
        .filter((x: any) =>
          x.due < now && day(x.due, tz) !== day(now, tz)
            ? l.history
            : l.schedule,
        )
        .map(({ spec, ...x }: any) => ({ ...JSON.parse(spec), ...x }));
      let transactions = l.refills
        ? await all(
            "SELECT i.*,json_extract(m.spec,'$.name') name FROM inventory i JOIN medicines m ON m.id=i.mid WHERE m.p=? ORDER BY i.id DESC LIMIT 80",
            l.p,
          )
        : [];
      people.push({
        transactions,
        id: l.p,
        tz,
        name: l.name,
        phone: l.phone,
        relationship: l.relationship,
        manage: l.manage,
        meds: l.schedule || l.refills || l.manage ? meds : [],
        doses,
      });
    }
    return c.json({
      me: { ...me, name: s.user.name },
      links,
      people,
      notes: await all(
        "SELECT * FROM notes WHERE recipient=? ORDER BY created DESC LIMIT 60",
        id,
      ),
      key: e.VAPID_PUBLIC_KEY,
    });
  }
  if (!d || !a) return deny();
  if (
    (
      await one(
        "SELECT count(*) n FROM audit_logs WHERE actor=? AND created>?",
        id,
        now - 60000,
      )
    ).n >= 45
  )
    return c.json({ message: "Please wait a minute." }, 429);
  await run(
    "INSERT INTO audit_logs(actor,event) VALUES(?,?)",
    id,
    a.slice(0, 30),
  );
  if (a === "delete") {
    await run("DELETE FROM user WHERE id=?", uid);
    return ok();
  }
  if (a === "settings") {
    let v = profile.parse(d);
    if (pat && me.tz !== v.tz) {
      let batch = [
        stmt(
          "DELETE FROM doses WHERE p=? AND status='Scheduled' AND due>?",
          id,
          now,
        ),
      ];
      for (let m of await all(
        "SELECT * FROM medicines WHERE p=? AND status='Active'",
        id,
      ))
        batch.push(...schedule(e, m, v.tz, now));
      await e.DB.batch(batch);
    }
    await run(
      "UPDATE profiles SET phone=?,tz=?,lang=?,theme=?,large=?,mute=?,delay=? WHERE id=?",
      v.phone,
      v.tz,
      v.lang,
      d.theme,
      +!!d.large,
      +!!d.mute,
      z.coerce.number().int().min(1).max(180).parse(d.delay),
      id,
    );
    return ok();
  }
  if (a === "push") {
    let u = new URL(d.endpoint);
    if (
      u.protocol !== "https:" ||
      !/(^|\.)(fcm\.googleapis\.com|push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com)$/.test(
        u.hostname,
      )
    )
      return deny();
    await run(
      "INSERT OR REPLACE INTO subscriptions VALUES(?,?,?)",
      id,
      d.endpoint,
      JSON.stringify(d),
    );
    return ok();
  }
  if (a === "invite" && pat) {
    let code = crypto.randomUUID();
    await run(
      "INSERT INTO invitations VALUES(?,?,?)",
      code,
      id,
      now + 86400000,
    );
    return c.json({ code });
  }
  if (a === "connect" && !pat) {
    let result = await e.DB.batch([
      stmt(
        "INSERT INTO connections(id,p,c,relationship) SELECT ?,p,?,? FROM invitations WHERE code=? AND expires>? AND p NOT IN (SELECT id FROM profiles WHERE uid=?)",
        crypto.randomUUID(),
        id,
        str.parse(d.relationship),
        str.parse(d.code),
        now,
        uid,
      ),
      stmt("DELETE FROM invitations WHERE code=?", d.code),
    ]);
    return result[0].meta.changes ? ok() : deny();
  }
  if (a === "approve" && pat) {
    await run(
      "UPDATE connections SET status='Approved',schedule=?,history=?,alerts=?,refills=?,manage=? WHERE id=? AND p=?",
      +!!d.schedule,
      +!!d.history,
      +!!d.alerts,
      +!!d.refills,
      +!!d.manage,
      d.id,
      id,
    );
    return ok();
  }
  if (a === "remove") {
    await run(
      "DELETE FROM connections WHERE id=? AND (p=? OR c=?)",
      d.id,
      id,
      id,
    );
    return ok();
  }
  if (a === "dose" && pat) {
    let status = z
        .enum(["Taken", "Unable to Take", "Snoozed", "Skipped"])
        .parse(d.status),
      until =
        status === "Snoozed"
          ? now +
            z
              .union([
                z.literal(5),
                z.literal(10),
                z.literal(15),
                z.literal(30),
              ])
              .parse(d.minutes) *
              60000
          : 0;
    let batch = [
      stmt(
        "UPDATE doses SET status=?,until=?,reason=?,confirmed=? WHERE p=? AND id=? AND status IN ('Scheduled','Due','Snoozed','Unconfirmed') AND due<?",
        status,
        until,
        String(d.reason || "").slice(0, 300),
        status === "Taken" ? now : null,
        id,
        d.id,
        now + 86400000,
      ),
    ];
    if (until)
      batch.push(
        stmt(
          "INSERT OR REPLACE INTO notification_jobs(id,d,kind,run,expires) SELECT id||'snooze',id,'snooze',?,? FROM doses WHERE id=? AND p=? AND status='Snoozed'",
          until,
          until + 3600000,
          d.id,
          id,
        ),
      );
    let result = await e.DB.batch(batch);
    return result[0].meta.changes ? ok() : deny();
  }
  if (!pat && (!d.patient || !["refill", "medicine"].includes(a)))
    return deny();
  let p = pat ? id : d.patient;
  if (
    !pat &&
    !(await one(
      "SELECT id FROM connections WHERE p=? AND c=? AND status='Approved' AND manage=1",
      p,
      id,
    ))
  )
    return deny();
  let m =
    d.id && (await one("SELECT * FROM medicines WHERE id=? AND p=?", d.id, p));
  if (d.id && !m) return deny();
  if (a === "refill" && m) {
    await run(
      "UPDATE medicines SET stock=stock+? WHERE id=?",
      z.number().positive().parse(d.n),
      m.id,
    );
    return ok();
  }
  if (
    a === "prn" &&
    pat &&
    m &&
    m.status === "Active" &&
    !JSON.parse(m.spec).times
  ) {
    await e.DB.batch([
      stmt(
        "INSERT INTO doses(id,p,mid,spec,due,prn) VALUES(?,?,?,?,?,1)",
        str.parse(d.key),
        p,
        m.id,
        m.spec,
        now,
      ),
      stmt(
        "UPDATE doses SET status='Taken',confirmed=? WHERE id=?",
        now,
        d.key,
      ),
    ]);
    return ok();
  }
  if (a === "medicine" && (pat || m)) {
    let mid = m?.id || crypto.randomUUID(),
      status = z.enum(["Active", "Paused", "Archived"]).parse(d.status),
      spec = pat ? JSON.stringify(medicine.parse(d)) : m.spec,
      tz = (await one("SELECT tz FROM profiles WHERE id=?", p)).tz;
    let stock = z
        .number()
        .nonnegative()
        .parse(pat ? d.stock : m.stock),
      threshold = z
        .number()
        .nonnegative()
        .parse(pat ? d.threshold : m.threshold);
    let batch = [
      stmt(
        "INSERT INTO medicines VALUES(?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET spec=excluded.spec,stock=excluded.stock,threshold=excluded.threshold,status=excluded.status,next=excluded.next",
        mid,
        p,
        spec,
        stock,
        threshold,
        status,
        status === "Active" ? now + 86400000 : null,
      ),
      stmt(
        "DELETE FROM doses WHERE mid=? AND due>? AND status='Scheduled'",
        mid,
        now,
      ),
      ...schedule(e, { id: mid, p, spec, status }, tz, now),
    ];
    await e.DB.batch(batch);
    return ok();
  }
  return deny();
});
export default {
  fetch: app.fetch,
  scheduled: async (_: any, e: any) => processJobs(e),
};
