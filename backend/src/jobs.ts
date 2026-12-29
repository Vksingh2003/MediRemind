import { buildPushPayload } from "@block65/webcrypto-web-push";
export function db(e: any) {
  const stmt = (sql: string, ...v: any[]) => e.DB.prepare(sql).bind(...v);
  return {
    stmt,
    one: (s: string, ...v: any[]) => stmt(s, ...v).first(),
    all: async (s: string, ...v: any[]) => (await stmt(s, ...v).all()).results,
    run: (s: string, ...v: any[]) => stmt(s, ...v).run(),
  };
}
export const day = (ms: number, tz: string) =>
  new Date(ms).toLocaleDateString("sv-SE", { timeZone: tz });
export function utc(local: string, tz: string) {
  let fmt = new Intl.DateTimeFormat("sv-SE", {
      timeZone: tz,
      dateStyle: "short",
      timeStyle: "medium",
    }),
    target = Date.parse(local + "Z"),
    t = target;
  for (let i = 0; i < 3; i++) {
    let diff = target - Date.parse(fmt.format(t).replace(" ", "T") + "Z");
    if (!diff) return t;
    t += diff;
  }
  return NaN;
}
export function schedule(e: any, m: any, tz: string, from: number) {
  let { stmt } = db(e),
    out: any[] = [],
    s = JSON.parse(m.spec);
  if (m.status === "Active" && s.times)
    for (let i = 0; i < 4; i++) {
      let dt = new Date(Date.parse(day(from, tz)) + 86400000 * i),
        d = dt.toISOString().slice(0, 10);
      if (
        d < s.start ||
        (s.end && d > s.end) ||
        (s.mode === "Specific weekdays" &&
          !s.days.includes(String(dt.getUTCDay() || 7))) ||
        (s.mode === "Every N days" &&
          (Number(dt) - Date.parse(s.start)) % (86400000 * s.interval))
      )
        continue;
      for (let time of s.times.split(",")) {
        let due = utc(d + "T" + time, tz);
        if (Number.isFinite(due))
          out.push(
            stmt(
              "INSERT OR IGNORE INTO doses(id,p,mid,spec,due) VALUES(?,?,?,?,?)",
              crypto.randomUUID(),
              m.p,
              m.id,
              m.spec,
              due,
            ),
          );
      }
    }
  return out;
}
export async function processJobs(e: any) {
  let { stmt, run, all, one } = db(e),
    now = Date.now();
  for (let m of await all(
    "SELECT m.*,p.tz FROM medicines m JOIN profiles p ON p.id=m.p WHERE m.next<=? ORDER BY m.next LIMIT 4",
    now,
  )) {
    await e.DB.batch([
      ...schedule(e, m, m.tz, m.next - 86400000),
      stmt("UPDATE medicines SET next=? WHERE id=?", now + 86400000, m.id),
    ]);
  }
  await run(
    "UPDATE notification_jobs SET status='Pending' WHERE status='Processing' AND lease<?",
    now,
  );
  let jobs = await all(
    "UPDATE notification_jobs SET status='Processing',lease=?,tries=tries+1 WHERE id IN (SELECT id FROM notification_jobs WHERE status='Pending' AND run<=? ORDER BY run LIMIT 6) RETURNING *",
    now + 120000,
    now,
  );
  for (let j of jobs) {
    let finish = (s: string) =>
      run(
        "UPDATE notification_jobs SET status=? WHERE id=? AND status='Processing'",
        s,
        j.id,
      );
    try {
      let d = await one("SELECT * FROM doses WHERE id=?", j.d);
      let care = ["alert", "unable", "low"].includes(j.kind);
      if (
        !d ||
        j.expires < now ||
        (j.kind === "unable" && d.status !== "Unable to Take") ||
        (!["unable", "low"].includes(j.kind) &&
          ["Taken", "Cancelled", "Skipped", "Unable to Take"].includes(
            d.status,
          )) ||
        (!care && (d.until > now || d.status === "Unconfirmed"))
      ) {
        await finish("Expired");
        continue;
      }
      if (j.kind === "alert")
        await run(
          "UPDATE doses SET status='Unconfirmed' WHERE id=? AND status IN ('Scheduled','Due','Snoozed')",
          d.id,
        );
      if (!care)
        await run(
          "UPDATE doses SET status='Due' WHERE id=? AND status IN ('Scheduled','Snoozed')",
          d.id,
        );
      let targets = care
        ? await all(
            "SELECT c id FROM connections WHERE p=? AND status='Approved' AND " +
              (j.kind === "low" ? "refills" : "alerts") +
              "=1",
            d.p,
          )
        : [];
      if (!care || j.kind === "low") targets.push({ id: d.p });
      let msg =
        j.kind === "low"
          ? "Low medicine stock. Review inventory."
          : j.kind === "unable"
            ? "Unable to take a dose. Please check in."
            : care
              ? "Dose unconfirmed. Please check in."
              : "Medication reminder. Review your schedule.";
      for (let t of targets) {
        let id = j.id + t.id;
        let allowed = await one(
          `SELECT r.id,u.name FROM profiles r JOIN profiles p ON p.id=? JOIN user u ON u.id=p.uid JOIN notification_jobs j ON j.id=? WHERE r.id=? AND r.mute=0 AND j.status='Processing' AND (r.id=p.id OR EXISTS(SELECT 1 FROM connections WHERE c=r.id AND connections.p=p.id AND status='Approved' AND ${j.kind === "low" ? "refills" : "alerts"}=1))`,
          d.p,
          j.id,
          t.id,
        );
        if (!allowed) continue;
        await run(
          "INSERT OR IGNORE INTO notes VALUES(?,?,?,?,?,?)",
          id,
          t.id,
          d.p,
          allowed.name + " · " + msg,
          now,
          "In-app",
        );
        if (!e.VAPID_PRIVATE_KEY) continue;
        for (let sub of await all(
          "SELECT * FROM subscriptions WHERE recipient=? AND NOT EXISTS(SELECT 1 FROM notes WHERE id=? AND delivery='Push accepted')",
          t.id,
          id,
        )) {
          let payload = await buildPushPayload(
            {
              data: "Open MediRemind to check your updates.",
              options: { ttl: 300 },
            },
            JSON.parse(sub.body),
            {
              publicKey: e.VAPID_PUBLIC_KEY,
              privateKey: e.VAPID_PRIVATE_KEY,
              subject: e.VAPID_SUBJECT,
            },
          );
          let res = await fetch(sub.endpoint, {
            ...payload,
            redirect: "error",
          });
          if ([404, 410].includes(res.status))
            await run(
              "DELETE FROM subscriptions WHERE endpoint=?",
              sub.endpoint,
            );
          else if (!res.ok) throw Error();
          else
            await run(
              "UPDATE notes SET delivery='Push accepted' WHERE id=?",
              id,
            );
        }
      }
      await finish("Done");
    } catch {
      await run(
        "UPDATE notification_jobs SET error='Processing failed',status=?,run=? WHERE id=? AND status='Processing'",
        j.tries >= 4 ? "Dead" : "Pending",
        now + j.tries * 60000,
        j.id,
      );
    }
  }
}
