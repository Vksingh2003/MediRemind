import React, { useState } from "react";
import { UserRound, Users } from "lucide-react";
import { Dashboard } from "./Dashboard";
import { date, zone } from "./main";
function seed() {
  let meds = ["Metformin", "Amlodipine", "Vitamin D3"].map((name, i) => ({
    name,
    id: String(i),
    strength: ["500 mg", "5 mg", "1000 IU"][i],
    qty: 1,
    unit: "tablet",
    times: ["08:00", "14:00", "20:00"][i],
    food: "After food",
    stock: [23, 12, 4][i],
    threshold: 5,
    start: date(),
    status: "Active",
  }));
  let doses = Array.from({ length: 21 }, (_, i) => {
    let m = meds[i % 3],
      due = +new Date(
        date(Date.now() - Math.floor(i / 3) * 86400000) + "T" + m.times,
      );
    return {
      ...m,
      mid: m.id,
      id: "d" + i,
      due,
      status:
        i === 1 || i === 2
          ? "Scheduled"
          : i % 8 === 7
            ? "Unconfirmed"
            : "Taken",
    };
  });
  return {
    meds,
    doses,
    id: "MED-P-10001",
    name: "Ramesh Kumar",
    tz: zone,
    relationship: "Daughter",
  };
}
export function Demo({ embedded = false }) {
  let [person, set] = useState<any>(seed),
    [role, switchTo] = useState("patient"),
    [notes, notify] = useState(["A previous dose is unconfirmed."]),
    [path, go] = useState("dashboard");
  function change(r: string) {
    switchTo(r);
    go("dashboard");
  }
  async function send(a: string, d: any) {
    let p = structuredClone(person),
      m = p.meds.find((x: any) => x.id === d.id),
      dose = p.doses.find((x: any) => x.id === d.id);
    if (a === "dose" && dose && dose.status !== "Taken") {
      dose.status = d.status;
      if (d.status === "Taken")
        p.meds.find((x: any) => x.id === dose.mid).stock -= dose.qty;
      dose.until = Date.now() + d.minutes * 60000;
      notify([dose.name + " • " + dose.status, ...notes]);
    }
    if (a === "medicine") {
      if (m) {
        Object.assign(m, d);
        p.doses = p.doses.filter(
          (v: any) =>
            v.mid !== m.id || v.status === "Taken" || v.due < Date.now(),
        );
        if (m.status === "Active" && m.times)
          for (let time of m.times.split(",")) {
            let due = +new Date(m.start + "T" + time);
            if (due > Date.now())
              p.doses.push({
                ...m,
                id: crypto.randomUUID(),
                mid: m.id,
                due,
                status: "Scheduled",
              });
          }
      } else {
        let id = crypto.randomUUID();
        p.meds.push({ ...d, id });
        if (d.times)
          p.doses.push({
            ...d,
            mid: id,
            id: id + "1",
            due: +new Date(d.start + "T" + d.times.split(",")[0]),
            status: "Scheduled",
          });
      }
    }
    if (a === "refill" && m) m.stock += d.n;
    if (a === "prn" && m) {
      m.stock = Math.max(0, m.stock - m.qty);
      p.doses.push({
        ...m,
        mid: m.id,
        id: d.key,
        prn: true,
        status: "Taken",
        due: Date.now(),
      });
    }
    if (a === "simulate") {
      if (d === "Confirm dose") {
        if (p.doses[1].status !== "Taken") p.meds[1].stock--;
        p.doses[1].status = "Taken";
      } else if (d === "Low stock") p.meds[0].stock = 2;
      else if (d === "Prescription review") go("prescriptions");
      else {
        p.doses[1].status = d === "Reminder" ? "Due" : "Unconfirmed";
        p.doses[1].due = Date.now() - 1000;
      }
      notify([d + " • Metformin", ...notes]);
    }
    if (a === "settings") Object.assign(p, d);
    set(p);
    return {};
  }
  return (
    <div
      style={{
        background: embedded ? "" : "var(--bg)",
        paddingTop: embedded ? 0 : 20,
      }}
    >
      {!embedded && (
        <div className="wrap row">
          <strong>Demo mode · Fictional data</strong>
          <a href="/">Exit demo</a>
        </div>
      )}
      <div className="tabs">
        {["Patient", "Caregiver"].map((r, i) => (
          <button
            key={r}
            className={
              (i ? "blue " : "") + (role === r.toLowerCase() ? "chosen" : "")
            }
            onClick={() => change(r.toLowerCase())}
          >
            {i ? <Users size={19} /> : <UserRound size={19} />}
            {r}
          </button>
        ))}
      </div>
      <Dashboard
        key={role}
        demo
        embedded={embedded}
        role={role}
        path={path}
        go={go}
        send={send}
        data={{
          me:
            role === "patient"
              ? person
              : { name: "Priya Kumar", id: "MED-C-10001" },
          people: [person],
          links: [
            {
              name: role === "patient" ? "Priya Kumar" : person.name,
              status: "Approved",
              relationship: "Daughter",
            },
          ],
          notes: notes.map((message) => ({ message })),
        }}
      />
    </div>
  );
}
