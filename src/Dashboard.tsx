import i18next from "i18next";
import resources from "./translations.json";
i18next.init({ resources, lng: "English", initAsync: false });
import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  Pill,
  Plus,
  Calendar,
  ScanLine,
  History,
  Package,
  Users,
  ChartColumn,
  MessageCircle,
  Bell,
  Settings,
  User,
  LogOut,
  Check,
  Clock,
  Phone,
  HeartPulse,
} from "lucide-react";
import { Logo } from "./Home";
import { date, api, Profile, Field } from "./main";
import { Medicine, Reports, Scan, Assistant, download } from "./Tools";
const common: any = {
  dashboard: ["Dashboard", LayoutDashboard],
  reports: ["Reports", ChartColumn],
  notifications: ["Notifications", Bell],
  profile: ["Profile", User],
  settings: ["Settings", Settings],
};
const patient: any = {
  dashboard: common.dashboard,
  medicines: ["My Medicines", Pill],
  "medicines/add": ["Add Medicine", Plus],
  schedule: ["Schedule", Calendar],
  prescriptions: ["Scan Prescription", ScanLine],
  history: ["Medication History", History],
  inventory: ["Inventory", Package],
  caregivers: ["My Caregivers", Users],
  ...common,
  assistant: ["AI Assistant", MessageCircle],
};
const caregiver: any = {
  dashboard: common.dashboard,
  patients: ["My Patients", Users],
  connect: ["Connect Patient", Plus],
  monitoring: ["Medication Monitoring", Pill],
  alerts: ["Alerts", Bell],
  refills: ["Refill Monitoring", Package],
  ...common,
};
export function Dashboard({ role, path, data, send, demo, embedded, go }: any) {
  const nav = useNavigate(),
    pat = role === "patient",
    items = pat ? patient : caregiver,
    { me, people, links, notes } = data,
    [msg, say] = useState(""),
    [code, setCode] = useState(""),
    [day, choose] = useState(""),
    [now, tick] = useState(Date.now()),
    [selected, select] = useState(""),
    [sub, id] = path.split("/"),
    home = sub === "dashboard";
  useEffect(() => {
    let t = setInterval(() => tick(Date.now()), 15000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    document.documentElement.className =
      (me.theme === "Dark" ? "dark " : "") + (me.large ? "elder" : "");
    return () => {
      document.documentElement.className = "";
    };
  }, [me.theme, me.large]);
  useEffect(() => {
    let t = setTimeout(() => say(""), 4500);
    return () => clearTimeout(t);
  }, [msg]);
  const tr = (key: string, label: string) =>
    i18next.t(key === "medicines/add" ? "add" : key, {
      lng: me.lang || "English",
      defaultValue: label,
    });
  function move(s: string) {
    if (go) go(s);
    else nav("/" + role + "/" + s);
  }
  async function act(a: string, d: any = {}) {
    try {
      let r = await send(a, d);
      say("Saved");
      if (r?.code) setCode(r.code);
      return true;
    } catch (e: any) {
      say(e.message);
      return false;
    }
  }
  const button = (label: string, to: string) => (
    <button onClick={() => move(to)}>{label}</button>
  );
  function renderPerson(p: any) {
    let today = date(now, p.tz),
      doses = p.doses.slice().sort((a: any, b: any) => a.due - b.due),
      tod = doses.filter((x: any) => date(x.due, p.tz) === today),
      taken = tod.filter((x: any) => x.status === "Taken"),
      low = p.meds.filter(
        (m: any) => m.stock <= m.threshold && m.status === "Active",
      ),
      next = tod.find(
        (d: any) => !["Taken", "Unable to Take", "Skipped"].includes(d.status),
      ),
      time = (n: number) =>
        new Date(n).toLocaleTimeString("en-US", {
          hour: "numeric",
          minute: "2-digit",
          timeZone: p.tz,
        });
    function line(d: any) {
      return (
        <div key={d.id} className="row line">
          <div className="actions">
            <div className="tile">
              <Pill />
            </div>
            <div>
              <strong>
                {d.name} {d.strength}
              </strong>
              <p>
                {date(d.due, p.tz)} · {time(d.due)} · {d.qty} {d.unit} ·{" "}
                {d.food}
              </p>
              {d.instructions}
              <small>{d.reason}</small>
            </div>
          </div>
          <div className="links">
            <span>
              {d.status === "Scheduled" && d.due <= now ? "Due" : d.status}{" "}
              {d.until > now &&
                d.status === "Snoozed" &&
                Math.ceil((d.until - now) / 60000) + " min"}
            </span>
            {pat &&
              !["Taken", "Unable to Take", "Skipped", "Cancelled"].includes(
                d.status,
              ) && (
                <>
                  <button
                    onClick={() => act("dose", { id: d.id, status: "Taken" })}
                  >
                    <Check size={17} /> {tr("taken", "Taken")}
                  </button>
                  <select
                    aria-label="Snooze"
                    value=""
                    onChange={(e) =>
                      act("dose", {
                        id: d.id,
                        status: "Snoozed",
                        minutes: +e.target.value,
                      })
                    }
                  >
                    <option value="" disabled>
                      {tr("snooze", "Snooze")}
                    </option>
                    {[5, 10, 15, 30].map((n) => (
                      <option key={n} value={n}>
                        {n} min
                      </option>
                    ))}
                  </select>
                  <button
                    className="alt"
                    onClick={() => {
                      let reason = prompt("Unable to take • optional reason");
                      if (reason !== null)
                        act("dose", {
                          id: d.id,
                          status: "Unable to Take",
                          reason,
                        });
                    }}
                  >
                    {tr("unable", "Unable to Take")}
                  </button>
                </>
              )}
          </div>
        </div>
      );
    }
    return (
      <div className="stack" key={p.id}>
        {!pat && (
          <article>
            <div className="row">
              <h3>{p.name}</h3>
              {button("View details", "patients/" + p.id)}
            </div>
            <p>
              {p.relationship} · {p.tz} ·{" "}
              {tod.some((d: any) => d.status === "Unconfirmed")
                ? "Unconfirmed dose"
                : "No unconfirmed doses shown today"}
            </p>
            <p>
              Last confirmed dose ·{" "}
              {taken.length ? taken.at(-1).name : "None shown"}
            </p>
            {p.phone && (
              <div className="actions">
                <a className="btn" href={"tel:" + p.phone}>
                  <Phone size={16} /> Call patient
                </a>
                <a
                  className="btn outline"
                  target="_blank"
                  rel="noreferrer"
                  href={
                    "https://wa.me/" +
                    p.phone.replace(/\D/g, "") +
                    "?text=" +
                    encodeURIComponent(
                      "Hi " +
                        p.name +
                        ", just checking in. Could you please update your medication status when convenient?",
                    )
                  }
                >
                  WhatsApp patient
                </a>
              </div>
            )}
          </article>
        )}
        {(home || sub === "patients") && (
          <>
            <div className="row">
              {[
                ["Medicines", p.meds.length],
                ["Today’s doses", tod.length],
                ["Confirmed", taken.length],
                [
                  "Pending",
                  tod.filter((d: any) =>
                    ["Scheduled", "Due", "Snoozed"].includes(d.status),
                  ).length,
                ],
                [
                  "Unconfirmed",
                  tod.filter((d: any) => d.status === "Unconfirmed").length,
                ],
                ["Low stock", low.length],
              ].map(([l, v]) => (
                <article className="stat" key={l}>
                  <small>{l}</small>
                  <strong>{v}</strong>
                </article>
              ))}
            </div>
            {next && (
              <article style={{ background: "var(--mint)" }}>
                <div className="row">
                  <h3>Next dose</h3>
                  <strong>
                    {next.due > now
                      ? "In " + Math.ceil((next.due - now) / 60000) + " min"
                      : "Awaiting confirmation"}
                  </strong>
                </div>
                {line(next)}
                {pat && "speechSynthesis" in window && (
                  <button
                    className="alt"
                    onClick={() =>
                      speechSynthesis.speak(
                        new SpeechSynthesisUtterance(
                          next.name + " " + time(next.due),
                        ),
                      )
                    }
                  >
                    Read aloud
                  </button>
                )}
              </article>
            )}
          </>
        )}
        {(home ||
          ["patients", "monitoring", "history", "schedule"].includes(sub)) && (
          <article>
            <div className="row">
              <h3>
                {sub === "history"
                  ? "Medication history"
                  : sub === "schedule"
                    ? "Schedule"
                    : "Today’s timeline"}
              </h3>
              {sub === "schedule" ? (
                <input
                  aria-label="Schedule date"
                  type="date"
                  value={day || today}
                  onChange={(e) => choose(e.target.value)}
                />
              ) : (
                <strong className="links">
                  <span
                    className="ring"
                    style={{
                      background:
                        "conic-gradient(var(--teal) " +
                        (100 * taken.length) / (tod.length || 1) +
                        "%, var(--line) 0)",
                    }}
                  >
                    <b>
                      {Math.round((100 * taken.length) / (tod.length || 1))}%
                    </b>
                  </span>
                  {taken.length} of {tod.length} confirmed today
                </strong>
              )}
            </div>
            {(sub === "history"
              ? doses.filter((x: any) => x.due <= now).reverse()
              : sub === "schedule"
                ? doses.filter((x: any) => date(x.due, p.tz) === (day || today))
                : tod
            ).map(line)}
            {!tod.length && (
              <p>
                No doses scheduled today.{" "}
                {pat && button("Add Medicine", "medicines/add")}
              </p>
            )}
          </article>
        )}
        {(home ||
          [
            "inventory",
            "medicines",
            "refills",
            "patients",
            "monitoring",
          ].includes(sub)) &&
          !id?.startsWith("add") && (
            <article>
              <h3>{home ? "Refill reminders" : "Medicines & inventory"}</h3>
              {(home ? low : p.meds).map((m: any) => (
                <div className="row line" key={m.id}>
                  <div>
                    <strong>
                      {m.name} {m.strength}
                    </strong>
                    <p>
                      {m.status} · {m.times || "As needed"}{" "}
                      {m.stock != null && (
                        <>
                          · {m.stock} remaining{" "}
                          {m.times &&
                            m.mode === "Daily" &&
                            " · About " +
                              Math.floor(
                                m.stock / (m.qty * m.times.split(",").length),
                              ) +
                              " days"}
                        </>
                      )}{" "}
                      {m.stock <= m.threshold ? "· Low stock" : ""}
                    </p>
                  </div>
                  {(pat || p.manage) && (
                    <div className="links">
                      {pat && button("Edit", "medicines/" + m.id)}
                      {!m.times && pat && (
                        <button
                          onClick={() =>
                            act("prn", { id: m.id, key: crypto.randomUUID() })
                          }
                        >
                          Record taken
                        </button>
                      )}
                      <button
                        onClick={() => {
                          let n = Number(prompt("Quantity to add"));
                          if (n > 0)
                            act("refill", { id: m.id, n, patient: p.id });
                        }}
                      >
                        Refill
                      </button>
                      {["Active", "Paused", "Archived"]
                        .filter((s) => s !== m.status)
                        .map((s) => (
                          <button
                            key={s}
                            className="alt"
                            onClick={() => {
                              if (confirm("Set status to " + s + "?"))
                                act("medicine", {
                                  ...m,
                                  status: s,
                                  patient: p.id,
                                });
                            }}
                          >
                            {s === "Active"
                              ? "Resume"
                              : s === "Paused"
                                ? "Pause"
                                : "Archive"}
                          </button>
                        ))}
                    </div>
                  )}
                </div>
              ))}
              {!(home ? low : p.meds).length && (
                <p>
                  {home ? "No low-stock reminders." : "No medicines to show."}
                </p>
              )}
            </article>
          )}
        {(sub === "reports" || (home && !me.large)) && (
          <Reports p={p} compact={home} />
        )}
      </div>
    );
  }
  function contact(phone: string, message: string) {
    let draft = prompt(
      "Review your WhatsApp draft. Press Send inside WhatsApp.",
      message,
    );
    if (draft)
      window.open(
        "https://wa.me/" +
          phone.replace(/\D/g, "") +
          "?text=" +
          encodeURIComponent(draft),
        "_blank",
        "noopener,noreferrer",
      );
  }
  let connection = (
    <div className="stack">
      {!demo &&
        (pat ? (
          <article>
            <button onClick={() => act("invite")}>Invite Caregiver</button>
            {code && (
              <p>
                Single-use code · expires in 24 hours
                <br />
                <strong>{code}</strong>
              </p>
            )}
          </article>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              act("connect", Object.fromEntries(new FormData(e.currentTarget)));
            }}
          >
            <Field name="code" label="Patient invitation code" required />
            <Field
              name="relationship"
              label="Relationship"
              options={[
                "Son",
                "Daughter",
                "Husband",
                "Wife",
                "Parent",
                "Sibling",
                "Nurse",
                "Relative",
                "Other",
              ]}
            />
            <button>Request connection</button>
          </form>
        ))}
      {links.map((l: any) => (
        <article key={l.id || l.name}>
          <h3>{l.name}</h3>
          <p>
            {l.relationship} · {l.status}
          </p>
          {l.phone && (
            <button
              onClick={() =>
                contact(
                  l.phone,
                  pat
                    ? "Hello, I need help with my scheduled medication. Please contact me."
                    : "Hello, just checking in. Do you need any help?",
                )
              }
            >
              WhatsApp {pat ? "caregiver" : "patient"}
            </button>
          )}
          {!demo && (
            <>
              {pat && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    act("approve", {
                      id: l.id,
                      ...Object.fromEntries(new FormData(e.currentTarget)),
                    });
                  }}
                >
                  {["schedule", "history", "alerts", "refills", "manage"].map(
                    (k) => (
                      <div key={k}>
                        <input
                          id={k + l.id}
                          type="checkbox"
                          name={k}
                          defaultChecked={
                            l.status === "Pending" ? k !== "manage" : l[k]
                          }
                        />
                        <label style={{ display: "inline" }} htmlFor={k + l.id}>
                          {k === "manage"
                            ? "Allow stock and medication status changes"
                            : k}
                        </label>
                      </div>
                    ),
                  )}
                  <button>
                    {l.status === "Pending" ? "Approve" : "Save permissions"}
                  </button>
                </form>
              )}
              <button
                className="alt"
                onClick={() =>
                  confirm("Remove connection?") && act("remove", { id: l.id })
                }
              >
                {l.status === "Pending" ? "Reject" : "Revoke"}
              </button>
            </>
          )}
        </article>
      ))}
    </div>
  );
  return (
    <div className={"panel " + (pat ? "" : "blue")}>
      <aside>
        <Logo />
        {Object.entries(items)
          .filter(
            ([k]) =>
              !embedded ||
              [
                "dashboard",
                "medicines",
                "patients",
                "reports",
                "notifications",
                "inventory",
                "schedule",
                "monitoring",
              ].includes(k),
          )
          .map(([k, [label, Icon]]: any) => (
            <button
              key={k}
              className={path === k ? "current" : ""}
              onClick={() => move(k)}
            >
              <Icon size={19} />
              {tr(k, label)}
            </button>
          ))}
        {!embedded && (
          <button
            onClick={async () => {
              if (!demo) {
                await api("auth/sign-out", {});
                navigator.serviceWorker
                  ?.getRegistration()
                  .then((r) =>
                    r?.pushManager
                      .getSubscription()
                      .then((sub) => sub?.unsubscribe()),
                  );
              }
              location.href = "/";
            }}
          >
            <LogOut size={19} />
            {demo ? "Exit demo" : "Logout"}
          </button>
        )}
      </aside>
      <div className="content">
        <div className="row">
          <div>
            <small>
              {demo ? "Demo mode · " : ""}
              {new Date().toLocaleDateString("en-US", {
                weekday: "long",
                day: "numeric",
                month: "long",
              })}
            </small>
            <h2>
              {home
                ? ["Hello", "नमस्ते", "வணக்கம்", "నమస్కారం"][
                    Math.max(
                      0,
                      ["English", "हिन्दी", "தமிழ்", "తెలుగు"].indexOf(me.lang),
                    )
                  ] +
                  ", " +
                  me.name.split(" ")[0]
                : items[path]?.[0] || items[sub]?.[0]}
            </h2>
          </div>
          <div className="links">
            <button
              className="alt"
              aria-label="Notifications"
              onClick={() => move("notifications")}
            >
              <Bell size={19} />
              {notes.length}
            </button>
            {pat
              ? button("+ Add Medicine", "medicines/add")
              : button("+ Connect Patient", "connect")}
          </div>
        </div>
        {demo && !embedded && (
          <div className="links">
            Simulate{" "}
            {[
              "Reminder",
              "Confirm dose",
              "Unconfirmed",
              "Caregiver alert",
              "Low stock",
              "Prescription review",
            ].map((s) => (
              <button
                className="alt"
                key={s}
                onClick={() => act("simulate", s)}
              >
                {s}
              </button>
            ))}
          </div>
        )}
        {!pat && !people.length && sub !== "connect" && (
          <article>
            <p>No approved patients yet.</p>
            {button("Connect your first patient", "connect")}
          </article>
        )}
        {!pat && people.length > 1 && (
          <select
            aria-label="Patient"
            value={selected}
            onChange={(e) => select(e.target.value)}
          >
            <option value="">All patients</option>
            {people.map((p: any) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        )}
        {["caregivers", "connect"].includes(sub) ? (
          connection
        ) : sub === "medicines" && id ? (
          <Medicine
            key={id}
            me={me}
            m={people[0].meds.find((m: any) => m.id === id)}
            act={act}
            move={move}
          />
        ) : sub === "prescriptions" ? (
          <Scan demo={demo} me={me} act={act} move={move} />
        ) : sub === "assistant" ? (
          <Assistant demo={demo} />
        ) : ["profile", "settings"].includes(sub) ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              act(
                "settings",
                Object.fromEntries(new FormData(e.currentTarget)),
              );
            }}
          >
            <p>
              {me.name} · {me.id}
            </p>
            <Profile me={me} />
            <Field
              name="theme"
              label="Theme"
              options={["Light", "Dark"]}
              value={me.theme}
            />
            <Field
              label="Caregiver alert delay (minutes)"
              type="number"
              min="1"
              max="180"
              name="delay"
              value={me.delay || 30}
              required
            />
            <div>
              <input name="large" type="checkbox" defaultChecked={me.large} />
              Elderly mode
            </div>
            <div>
              <input name="mute" type="checkbox" defaultChecked={me.mute} />
              Mute alerts
            </div>
            <button>Save settings</button>
            {!demo && (
              <>
                <button
                  type="button"
                  className="alt"
                  onClick={async () => {
                    try {
                      if (!data.key)
                        throw Error("Web Push requires VAPID configuration");
                      let sw = await navigator.serviceWorker.ready;
                      let s = await sw.pushManager.subscribe({
                        userVisibleOnly: true,
                        applicationServerKey: data.key,
                      });
                      act("push", s.toJSON());
                    } catch (e: any) {
                      say(e.message);
                    }
                  }}
                >
                  Enable Web Push
                </button>
                <button
                  type="button"
                  onClick={() => download("records.json", JSON.stringify(data))}
                >
                  Download data
                </button>
                <button
                  type="button"
                  className="alt"
                  onClick={async () => {
                    if (
                      confirm(
                        "Permanently delete your account and medication history?",
                      ) &&
                      (await act("delete"))
                    )
                      location.href = "/";
                  }}
                >
                  Delete account
                </button>
              </>
            )}
          </form>
        ) : ["notifications", "alerts"].includes(sub) ? null : (
          people
            .filter((p: any) =>
              id ? p.id === id : !selected || selected === p.id,
            )
            .map(renderPerson)
        )}
        {(home || ["notifications", "alerts"].includes(sub)) && (
          <article>
            <h3>Recent notifications</h3>
            {notes.length ? (
              notes.map((n: any, i: number) => (
                <p className="line" key={i}>
                  {n.message}{" "}
                  <small>
                    {n.created && new Date(n.created).toLocaleString()}{" "}
                    {n.delivery}
                  </small>
                </p>
              ))
            ) : (
              <p>No notifications yet.</p>
            )}
          </article>
        )}
        {sub === "inventory" && people[0]?.transactions?.length > 0 && (
          <article>
            <h3>Stock history</h3>
            {people[0].transactions.map((t: any) => (
              <p key={t.id}>
                {new Date(t.at).toLocaleString()} · {t.name} ·{" "}
                {t.delta > 0 ? "+" : ""}
                {t.delta}
              </p>
            ))}
          </article>
        )}
        {demo && sub === "connect" && (
          <a href="/register/caregiver">
            Create an account to connect with a patient
          </a>
        )}
      </div>
      {msg && (
        <div role="status" className="notice">
          {msg}
        </div>
      )}
    </div>
  );
}
