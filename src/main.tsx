import React, { useState as state, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, useLocation } from "react-router-dom";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from "@tanstack/react-query";
import { HeartPulse, Users } from "lucide-react";
import "@fontsource-variable/inter";
import "./style.css";
import { Home, Logo } from "./Home";
import { Dashboard } from "./Dashboard";
import { Demo } from "./demo";
export const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
export function date(ms = Date.now(), tz = zone) {
  return new Date(ms).toLocaleDateString("sv-SE", { timeZone: tz });
}
export async function api(path: string, body?: any) {
  const key = "medi-preview-session";
  const headers = new Headers();
  const session = sessionStorage.getItem(key);
  if (session) headers.set("X-Medi-Preview", session);
  if (body) headers.set("Content-Type", "application/json");
  const res = await fetch("/api/" + path, {
    method: body ? "POST" : "GET",
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const handle = res.headers.get("X-Medi-Preview");
  if (res.ok && handle) sessionStorage.setItem(key, handle);
  if (
    session &&
    sessionStorage.getItem(key) === session &&
    (res.status === 401 ||
      (res.ok && (path === "auth/sign-out" || path.endsWith("/delete"))))
  )
    sessionStorage.removeItem(key);
  let x = await res.json().catch(() => ({}));
  if (!res.ok)
    throw Error(
      x.message || "Request failed. Check your details and try again.",
    );
  return x;
}
export function Field({ label, name, value, options, ...props }: any) {
  return (
    <label>
      {label}
      {options ? (
        <select name={name} defaultValue={value} {...props}>
          {options.map((o: string) => (
            <option key={o}>{o}</option>
          ))}
        </select>
      ) : (
        <input name={name} defaultValue={value} {...props} />
      )}
    </label>
  );
}
export function Profile({ me = {} }: any) {
  return (
    <>
      <Field
        name="phone"
        label="Mobile number with country code"
        value={me.phone}
        pattern="[+]?[0-9]{8,15}"
        required
      />
      <Field
        name="tz"
        label="Timezone"
        value={me.tz || zone}
        options={[
          ...new Set([zone, "UTC", ...Intl.supportedValuesOf("timeZone")]),
        ]}
      />
      <Field
        name="lang"
        label="Preferred language"
        options={["English", "हिन्दी", "தமிழ்", "తెలుగు"]}
        value={me.lang}
      />
    </>
  );
}
function Auth({ page, role }: any) {
  let reg = page === "register",
    pat = role === "patient",
    title = pat ? "Patient" : "Caregiver",
    other = pat ? "caregiver" : "patient",
    reset = page.includes("password"),
    [busy, setBusy] = state(false),
    [show, toggle] = state(false),
    [msg, say] = state(""),
    [config, set] = state<any>({});
  useEffect(() => {
    api("config").then(set);
  }, []);
  useEffect(() => {
    if (config.site) {
      let script = document.createElement("script");
      script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js";
      document.head.append(script);
    }
  }, [config]);
  async function submit(e: any) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    let d: any = Object.fromEntries(new FormData(e.target));
    say("Please wait…");
    try {
      if (d.confirm !== undefined && d.password !== d.confirm)
        throw Error("Passwords must match");
      let token = d["cf-turnstile-response"];
      if (page === "forgot-password") {
        await api("auth/request-password-reset", {
          email: d.email,
          redirectTo: location.origin + "/reset-password",
          captcha: token,
        });
        return say("If registered, check your email.");
      }
      if (reset) {
        await api("auth/reset-password", {
          token: new URLSearchParams(location.search).get("token"),
          newPassword: d.password,
          captcha: token,
        });
        location.href = "/login";
        return;
      }
      await api(reg ? "auth/sign-up/email" : "auth/sign-in/email", {
        name: d.name,
        email: d.email,
        password: d.password,
        rememberMe: !!d.remember,
        captcha: token,
      });
      if (reg)
        await api("setup", {
          role,
          phone: d.phone,
          tz: d.tz,
          lang: d.lang,
          dob: d.dob,
          gender: d.gender,
        });
      let data = await api(role);
      if (!data.me && data.registeredRole) {
        location.href = "/" + data.registeredRole + "/dashboard";
        return;
      }
      location.href = "/" + role + "/dashboard";
    } catch (err: any) {
      say(err.message);
      (window as any).turnstile?.reset();
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className={"auth " + (role === "caregiver" ? "blue" : "")}>
      <Logo />
      {page === "privacy" || page === "terms" ? (
        <article>
          <h2>{page === "privacy" ? "Privacy policy" : "Terms of use"}</h2>
          <p>
            {page === "privacy"
              ? "Your profile, medicines, dose history and alerts are stored in Cloudflare D1. Approved caregivers see permitted records and your contact details. Prescription images are processed locally. Revoke access in My Caregivers or delete your account in Settings. Opening WhatsApp shares the number and draft with WhatsApp."
              : "This demonstration is for fictional data only. Reminders can be delayed or unavailable. Keep a backup schedule. Consult a qualified pharmacist or doctor about medication decisions. For emergencies contact local emergency services."}
          </p>
        </article>
      ) : !role && !reset ? (
        <div className="center">
          <h2>Welcome to MediRemind</h2>
          <p>Choose how you want to continue.</p>
          <div className="grid">
            {["Patient", "Caregiver"].map((r, i) => (
              <article key={r} className={i ? "blue" : ""}>
                {i ? <Users /> : <HeartPulse />}
                <h3>I'm a {r}</h3>
                <p>
                  {i
                    ? "Monitor my loved ones and receive medication alerts."
                    : "Manage my medicines, track doses and receive reminders."}
                </p>
                <a className="btn" href={"/" + page + "/" + r.toLowerCase()}>
                  Continue as {r}
                </a>
              </article>
            ))}
          </div>
        </div>
      ) : (
        <form onSubmit={submit}>
          <h2>
            {reset
              ? "Reset password"
              : reg
                ? "Create " + title + " Account"
                : "Login as " + title}
          </h2>
          {reg && (
            <>
              <Field name="name" label="Full name" required />
              <Profile />
              {pat && (
                <>
                  <Field
                    name="dob"
                    label="Date of birth (optional)"
                    type="date"
                    max={date()}
                  />
                  <Field name="gender" label="Gender (optional)" />
                </>
              )}
            </>
          )}
          {page !== "reset-password" && (
            <Field label="Email address" type="email" required name="email" />
          )}
          {page !== "forgot-password" && (
            <>
              <Field
                label="Password"
                name="password"
                required
                minLength={8}
                type={show ? "text" : "password"}
              />
              {(reg || reset) && (
                <Field
                  label="Confirm password"
                  name="confirm"
                  required
                  type={show ? "text" : "password"}
                />
              )}
              <div>
                <input
                  type="checkbox"
                  id="show"
                  onChange={() => toggle(!show)}
                />
                <label style={{ display: "inline" }} htmlFor="show">
                  Show password
                </label>
              </div>
            </>
          )}
          {reg ? (
            <>
              <div>
                <input type="checkbox" required />I consent to the{" "}
                <a href="/privacy" target="_blank">
                  privacy policy
                </a>{" "}
                and accept the{" "}
                <a href="/terms" target="_blank">
                  terms
                </a>
                .
              </div>
            </>
          ) : (
            !reset && (
              <div>
                <input type="checkbox" name="remember" />
                Remember me · <a href="/forgot-password">Forgot password?</a>
              </div>
            )
          )}
          {config.site && (
            <div className="cf-turnstile" data-sitekey={config.site} />
          )}
          {msg && <p role="alert">{msg}</p>}
          {page === "forgot-password" && !config.mail ? (
            <p>
              Email recovery is unavailable until the operator connects a mail
              service.
            </p>
          ) : (
            <button disabled={busy}>
              {reset
                ? "Continue"
                : reg
                  ? "Create account"
                  : "Login as " + title}
            </button>
          )}
          {config.google && !reset && (
            <button
              type="button"
              className="alt"
              onClick={async () =>
                (location.href = (
                  await api("auth/sign-in/social", {
                    provider: "google",
                    callbackURL: location.origin + "/" + role + "/dashboard",
                  })
                ).url)
              }
            >
              Continue with Google
            </button>
          )}
          <a
            href={
              reg ? "/login/" + role : reset ? "/login" : "/register/" + role
            }
          >
            {reg || reset ? "Back to login" : "Create " + title + " Account"}
          </a>
          {!reset && <a href={"/" + page + "/" + other}>Switch to {other}</a>}
        </form>
      )}
    </div>
  );
}
function Live({ role, path }: any) {
  let q = useQuery({
    queryKey: [role],
    queryFn: () => api(role),
    retry: false,
    refetchInterval: 45000,
    refetchIntervalInBackground: false,
  });
  if (q.isPending) return <div className="center">Loading your dashboard…</div>;
  if (q.error)
    return (
      <div className="center">
        {q.error.message} <a href="/login">Sign in</a>
      </div>
    );
  if (!q.data.me)
    return (
      <div className="auth">
        <Logo />
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await api("setup", {
              role,
              ...Object.fromEntries(new FormData(e.currentTarget)),
            });
            q.refetch();
          }}
        >
          <h2>Finish your {role} profile</h2>
          <Profile />
          <div>
            <input required type="checkbox" />I accept the privacy policy and
            terms
          </div>
          <button>Save and continue</button>
          <a href="/login">Switch account</a>
        </form>
      </div>
    );
  return (
    <Dashboard
      role={role}
      path={path}
      data={q.data}
      send={async (action: string, d: any) => {
        let r = await api(role + "/" + action, d);
        if (action !== "delete") await q.refetch();
        return r;
      }}
    />
  );
}
function Install() {
  let [offline, set] = state(!navigator.onLine),
    [prompt, save] = state<any>();
  useEffect(() => {
    window.addEventListener("offline", () => set(true));
    window.addEventListener("online", () => set(false));
    window.addEventListener("beforeinstallprompt", (e) => {
      e.preventDefault();
      save(e);
    });
  }, []);
  return offline ? (
    <div role="alert" className="notice">
      Offline. Changes cannot be saved. Reconnect before recording a dose.
    </div>
  ) : prompt ? (
    <button
      className="notice"
      onClick={() => {
        prompt.prompt();
        save(undefined);
      }}
    >
      Install app
    </button>
  ) : null;
}
function App() {
  let [, p, r, ...rest] = useLocation().pathname.split("/");
  if (!p)
    return (
      <Home>
        <Demo embedded />
      </Home>
    );
  if (p === "demo") return <Demo />;
  if (["patient", "caregiver"].includes(p))
    return (
      <Live key={p} role={p} path={[r, ...rest].join("/") || "dashboard"} />
    );
  return <Auth role={r} page={p} />;
}
if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js");
createRoot(document.getElementById("root")!).render(
  <BrowserRouter>
    <QueryClientProvider client={new QueryClient()}>
      <Install />
      <App />
    </QueryClientProvider>
  </BrowserRouter>,
);
