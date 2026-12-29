import React, { useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
} from "recharts";
import { Field, date, api } from "./main";
export function Medicine({ m = {}, act, move, me, scan }: any) {
  let [times, set] = useState<string[]>(m.times?.split(",") || ["08:00"]),
    [mode, change] = useState(m.mode || "Daily");
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        let d: any = Object.fromEntries(new FormData(e.currentTarget));
        if (
          await act("medicine", {
            ...d,
            id: m.id,
            status: m.status || "Active",
            times: mode === "As needed" ? "" : times.join(","),
            stock: +d.stock,
            threshold: +d.threshold,
            qty: +d.qty,
            interval: +d.interval || 1,
          })
        )
          move("medicines");
      }}
    >
      <h3>{m.id ? "Edit medicine" : "Medicine details"}</h3>
      <Field name="name" label="Medicine name" required value={m.name} />
      <div className="grid">
        <Field name="strength" label="Strength" required value={m.strength} />
        <Field
          name="type"
          label="Medicine type"
          options={[
            "Tablet",
            "Capsule",
            "Syrup",
            "Injection",
            "Drops",
            "Inhaler",
            "Ointment",
            "Other",
          ]}
          value={m.type}
        />
        <Field
          name="qty"
          label="Dosage quantity"
          type="number"
          min=".01"
          step=".01"
          required
          value={m.qty}
        />
        <Field name="unit" label="Dosage unit" required value={m.unit} />
        <Field
          name="mode"
          label="Frequency"
          value={mode}
          options={["Daily", "Specific weekdays", "Every N days", "As needed"]}
          onChange={(e: any) => change(e.target.value)}
        />
        {mode === "Every N days" && (
          <Field
            name="interval"
            type="number"
            min={1}
            required
            label="Days between doses"
            value={m.interval}
          />
        )}
        {mode === "Specific weekdays" && (
          <Field
            name="days"
            label="Weekdays (Mon=1 … Sun=7, e.g. 1,3,5)"
            required
            pattern="[1-7](,[1-7])*"
            value={m.days}
          />
        )}
      </div>
      {mode !== "As needed" && (
        <>
          <p>Scheduled times · {me.tz}</p>
          {times.map((t, i) => (
            <div key={i} className="links">
              <input
                aria-label="Scheduled time"
                type="time"
                required
                value={t}
                onChange={(e) =>
                  set(times.map((v, j) => (i === j ? e.target.value : v)))
                }
              />
              {i > 0 && (
                <button
                  type="button"
                  className="alt"
                  onClick={() => set(times.filter((_, j) => i !== j))}
                >
                  Remove
                </button>
              )}
            </div>
          ))}
          <button
            type="button"
            className="alt"
            onClick={() => set([...times, ""])}
          >
            + Add time
          </button>
        </>
      )}
      <div className="grid">
        <Field
          label="Start date"
          type="date"
          name="start"
          required
          value={m.start || date(Date.now(), me.tz)}
        />
        <Field
          label="End date (optional)"
          type="date"
          name="end"
          value={m.end}
        />
        <Field
          name="food"
          label="Food instructions"
          value={m.food}
          options={["Not specified", "Before food", "After food", "With food"]}
        />
        <Field name="doctor" label="Prescribing doctor" value={m.doctor} />
        <Field
          label="Current stock"
          type="number"
          step="any"
          min="0"
          name="stock"
          required
          value={m.stock}
        />
        <Field
          label="Refill threshold"
          type="number"
          step="any"
          min="0"
          required
          name="threshold"
          value={m.threshold ?? 5}
        />
      </div>
      <Field
        label="Additional instructions"
        name="instructions"
        value={m.instructions}
      />
      {scan && (
        <div>
          <input type="checkbox" required />I verified every field against the
          prescription.
        </div>
      )}
      <button>Save medicine</button>
    </form>
  );
}
export function download(name: string, text: string) {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text]));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
export function Reports({ p, compact }: any) {
  let [start, set] = useState(date(Date.now() - 6 * 86400000, p.tz)),
    [end, to] = useState(date(Date.now(), p.tz)),
    [mid, filter] = useState("");
  let ds = p.doses.filter(
    (d: any) =>
      !d.prn &&
      d.status !== "Cancelled" &&
      d.due <= Date.now() &&
      date(d.due, p.tz) >= start &&
      date(d.due, p.tz) <= end &&
      (!mid || mid === d.mid),
  );
  let pct = (arr: any[]) =>
    Math.round(
      (arr.filter((d) => d.status === "Taken").length * 100) / arr.length,
    );
  let rows = Array.from(new Set<string>(ds.map((d: any) => date(d.due, p.tz))))
    .sort()
    .map((day) => ({
      day: day.slice(5),
      percent: pct(ds.filter((d: any) => date(d.due, p.tz) === day)),
    }));
  let table = ds.map((d: any) => [
    new Date(d.due).toISOString(),
    d.name,
    d.status,
  ]);
  return (
    <article className="stack">
      <h3>
        {compact ? "Weekly adherence" : p.name + " · Adherence"} ·{" "}
        {ds.length ? pct(ds) + "%" : "No eligible doses"}
      </h3>
      {!compact && (
        <div className="links">
          {[1, 7, 30].map((n) => (
            <button
              key={n}
              onClick={() => {
                set(date(Date.now() - (n - 1) * 86400000, p.tz));
                to(date(Date.now(), p.tz));
              }}
            >
              {n === 1 ? "Today" : n + " days"}
            </button>
          ))}
          <input
            aria-label="From"
            type="date"
            value={start}
            onChange={(e) => set(e.target.value)}
          />
          <input
            aria-label="Until"
            type="date"
            value={end}
            onChange={(e) => to(e.target.value)}
          />
          <select
            aria-label="Medicine"
            onChange={(e) => filter(e.target.value)}
          >
            <option value="">All medicines</option>
            {p.meds.map((m: any) => (
              <option value={m.id} key={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </div>
      )}
      {!!rows.length && (
        <ResponsiveContainer width="100%" height={185}>
          <BarChart data={rows}>
            <XAxis dataKey="day" />
            <YAxis domain={[0, 100]} />
            <Tooltip />
            <Bar
              dataKey="percent"
              fill="var(--teal)"
              radius={6}
              maxBarSize={48}
            />
          </BarChart>
        </ResponsiveContainer>
      )}
      <p>
        Confirmed ÷ eligible doses due. Future, cancelled and as-needed doses
        are excluded. Unconfirmed does not mean missed.
      </p>
      {!compact && (
        <div className="links">
          <button
            onClick={() =>
              download(
                "report.csv",
                "UTC,Medicine,Status\n" +
                  table
                    .map((r: string[]) =>
                      r
                        .map(
                          (v) =>
                            '"' +
                            v.replace(/^[=+@\s-]/, "'").replaceAll('"', '""') +
                            '"',
                        )
                        .join(","),
                    )
                    .join("\n"),
              )
            }
          >
            Export CSV
          </button>
          <button
            onClick={async () => {
              let { jsPDF } = await import("jspdf"),
                doc = new jsPDF();
              doc.setFontSize(11);
              doc.text(
                "MediRemind | " + p.name + " | " + start + " to " + end,
                12,
                12,
              );
              table.forEach((r: string[], i: number) => {
                if (i && i % 32 === 0) doc.addPage();
                doc.text(r.join("   ").slice(0, 92), 12, 22 + (i % 32) * 8);
              });
              doc.save("report.pdf");
            }}
          >
            Export PDF
          </button>
        </div>
      )}
    </article>
  );
}
export function Scan(props: any) {
  let [src, set] = useState(""),
    [text, edit] = useState(props.demo ? "Example 500 mg" : ""),
    [status, say] = useState(""),
    [angle, rotate] = useState(0),
    [crop, trim] = useState(0),
    [draft, review] = useState<any>({}),
    [busy, lock] = useState(false);
  function load(f?: File) {
    if (!f?.type.startsWith("image/")) return;
    set(URL.createObjectURL(f));
    edit("");
    review({});
    rotate(0);
    trim(0);
  }
  async function scan() {
    lock(true);
    try {
      say("Loading scanner…");
      let img = new Image();
      img.src = src;
      await img.decode();
      let canvas = document.createElement("canvas"),
        ctx = canvas.getContext("2d")!,
        swap = angle % 180 !== 0;
      let w = img.width * (1 - crop / 50),
        h = img.height * (1 - crop / 50),
        scale = Math.min(1, 2200 / Math.max(w, h));
      canvas.width = (swap ? h : w) * scale;
      canvas.height = (swap ? w : h) * scale;
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate((angle * Math.PI) / 180);
      ctx.scale(scale, scale);
      ctx.drawImage(img, -img.width / 2, -img.height / 2);
      let { createWorker } = await import("tesseract.js");
      let base = location.origin + "/ocr/";
      let worker = await createWorker("eng", 1, {
        workerPath: base + "worker.min.js",
        corePath: base + "tesseract-core-lstm.wasm.js",
        langPath: base.slice(0, -1),
        logger: (v) => say(v.status + " " + Math.round(v.progress * 100) + "%"),
      });
      try {
        let { data } = await worker.recognize(canvas);
        edit(data.text);
        say("OCR confidence " + data.confidence + "%. Verify every field.");
      } finally {
        await worker.terminate();
      }
    } catch {
      say("Scan failed. Enter details manually.");
    } finally {
      lock(false);
    }
  }
  return (
    <>
      <article
        className="stack"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          load(e.dataTransfer.files[0]);
        }}
      >
        <h3>Prescription review</h3>
        <p>
          Drop an image here or select a file. Images stay on this device. OCR
          may misread names and quantities. Verify all details or enter
          manually.
        </p>
        <label>
          Upload prescription
          <input
            type="file"
            accept="image/*"
            onChange={(e) => load(e.target.files?.[0])}
          />
        </label>
        <label>
          Camera
          <input
            type="file"
            capture="environment"
            accept="image/*"
            onChange={(e) => load(e.target.files?.[0])}
          />
        </label>
        {src && (
          <>
            <img
              src={src}
              style={{
                height: 300,
                width: 300,
                maxWidth: "100%",
                objectFit: "contain",
                clipPath: "inset(" + crop + "%)",
                transform: "rotate(" + angle + "deg)",
              }}
            />
            <label>
              Crop edges {crop}%
              <input
                type="range"
                min={0}
                max={35}
                value={crop}
                onChange={(e) => trim(+e.target.value)}
              />
            </label>
            <button onClick={() => rotate(angle + 90)}>Rotate</button>
            <button disabled={busy} onClick={scan}>
              Read text
            </button>
          </>
        )}
        <p role="status">{status}</p>
        <textarea
          aria-label="Extracted text"
          value={text}
          onChange={(e) => edit(e.target.value)}
        />
        {text && (
          <button
            onClick={() => {
              let r = text.match(
                /([A-Za-z][A-Za-z -]+?)\s*(\d+(?:\.\d+)?\s*(?:mg|mcg|ml|g)\b)/i,
              );
              review({
                name: r?.[1]?.trim(),
                strength: r?.[2],
                instructions: text.slice(0, 1000),
              });
              say(
                "Unverified suggestion. Check the name, strength, instructions and schedule.",
              );
            }}
          >
            Review suggested details
          </button>
        )}
      </article>
      <Medicine key={JSON.stringify(draft)} m={draft} {...props} scan />
    </>
  );
}
const faq = [
  [
    "What does after food mean?",
    "After eating a meal. Ask your pharmacist about precise timing.",
    "भोजन के बाद। सही समय फार्मासिस्ट से पूछें।",
  ],
  [
    "How can I add a medicine?",
    "Choose Add Medicine and enter your prescription details.",
    "Add Medicine में पर्चे की जानकारी भरें।",
  ],
  [
    "How do I connect my caregiver?",
    "Open My Caregivers, invite them and approve their request.",
    "My Caregivers से निमंत्रण भेजें और अनुरोध स्वीकार करें।",
  ],
  [
    "How do I check stock?",
    "Open Inventory to see remaining supplies.",
    "Inventory में बची मात्रा देखें।",
  ],
  [
    "What does twice daily mean?",
    "Two times in a day. Confirm timing with your prescriber.",
    "दिन में दो बार। समय डॉक्टर से पूछें।",
  ],
];
export function Assistant({ demo }: any) {
  let [log, set] = useState<string[]>([]),
    [hi, toggle] = useState(false);
  async function ask(q: string) {
    let i = faq.findIndex((r) => r[0] === q);
    let answer =
      faq[i]?.[hi ? 2 : 1] ||
      (hi
        ? "व्यक्तिगत सलाह के लिए डॉक्टर से पूछें।"
        : "Please ask a pharmacist or qualified clinician for personal advice.");
    let prefix = "Local FAQ";
    if (!demo && i >= 0)
      try {
        let r = await api("assist", { i });
        if (r.ok) prefix = "MediAssist · " + r.category;
      } catch {
        prefix = "Local FAQ";
      }
    set([...log, q, prefix + " · " + answer]);
  }
  return (
    <article className="stack">
      <h3>MediAssist</h3>
      <p>
        General information only. In an emergency seek immediate professional
        help. AI unavailable or limited? Local FAQ answers remain available.
      </p>
      <button onClick={() => toggle(!hi)}>{hi ? "English" : "हिन्दी"}</button>
      {log.map((s, i) => (
        <p key={i}>{s}</p>
      ))}
      {faq.map(([q]) => (
        <button className="alt" key={q} onClick={() => ask(q)}>
          {q}
        </button>
      ))}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask(
            (e.currentTarget.elements.namedItem("q") as HTMLInputElement).value,
          );
          e.currentTarget.reset();
        }}
      >
        <input name="q" required placeholder="Ask a question" />
        <button>Send</button>
      </form>
    </article>
  );
}
