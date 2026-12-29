import React from "react";
import {
  HeartPulse,
  ArrowRight,
  Play,
  BellRing,
  Check,
  ShieldCheck,
  Users,
  ScanLine,
  MessageCircleHeart,
  Menu,
  Accessibility,
  Pill,
  HeartHandshake,
} from "lucide-react";
export function Logo() {
  return (
    <a className="logo" href="/">
      <HeartPulse size={39} strokeWidth={2.4} />
      Medi<span>Remind</span>
    </a>
  );
}
export function Home({ children }: any) {
  const [menu, set] = React.useState(false);
  return (
    <>
      <header>
        <div className="wrap row">
          <Logo />
          <nav className={menu ? "open" : ""} onClick={() => set(false)}>
            <a href="#" className="active">
              Home
            </a>
            <a href="#features">Features</a>
            <a href="#how">How It Works</a>
            <a href="#care">Caregivers</a>
            <a href="#faq">FAQ</a>
          </nav>
          <div className="actions">
            <a href="/login">Login</a>
            <a className="btn" href="/register">
              Get Started <ArrowRight size={18} />
            </a>
            <button
              aria-label="Menu"
              className="mobile"
              onClick={() => set(!menu)}
            >
              <Menu />
            </button>
          </div>
        </div>
      </header>
      <main className="hero wrap">
        <div>
          <div className="badge">
            <HeartHandshake size={18} /> Smart Medication & Caregiver Assistant
          </div>
          <h1>
            Better Medication Habits.
            <br />
            <span>Greater Peace of Mind.</span>
          </h1>
          <p>
            Manage your medicines, receive timely reminders, and keep your loved
            ones connected with MediRemind.
          </p>
          <div className="actions">
            <a href="/register" className="btn">
              Get Started Free <ArrowRight size={20} />
            </a>
            <a href="/demo" className="btn outline">
              <Play size={17} fill="currentColor" />
              Explore Demo
            </a>
          </div>
          <small>
            <ShieldCheck size={18} /> Free to use <i /> No credit card required
          </small>
        </div>
        <div className="family">
          <img
            src="/family.png"
            alt="Father and daughter reviewing a reminder together"
          />
          <div className="float taken">
            <b>
              <Check />
            </b>
            <div>
              Dose taken<small>Today, 8:00 AM</small>
            </div>
          </div>
          <div className="float next">
            <b>
              <BellRing />
            </b>
            <div>
              Next reminder<small>Metformin • 2:00 PM</small>
            </div>
          </div>
        </div>
      </main>
      <section className="preview">
        <div className="wrap">
          <div className="eyebrow">INTERACTIVE PREVIEW</div>
          <h2>See MediRemind in action</h2>
          {children}
        </div>
      </section>
      <section className="wrap center" id="features">
        <h2>Daily care, made simpler</h2>
        <div className="grid">
          {[
            [
              BellRing,
              "Timely reminders",
              "Busy days make it easy to lose track. Follow your schedule and record each dose.",
            ],
            [
              Users,
              "Connected caregivers",
              "Invite family to review your progress and check in when a dose is unconfirmed.",
            ],
            [
              ScanLine,
              "Prescription scanning",
              "Extract text on your device and review it before saving.",
            ],
            [
              MessageCircleHeart,
              "MediAssist",
              "Ask about common prescription terms or get help using the app.",
            ],
            [
              Accessibility,
              "Accessible by design",
              "Choose larger type, high contrast and spoken reminders.",
            ],
            [
              Pill,
              "Refill planning",
              "Track remaining stock and see when supplies run low.",
            ],
          ].map(([Icon, title, desc]: any) => (
            <article key={title}>
              <Icon />
              <h3>{title}</h3>
              <p>{desc}</p>
            </article>
          ))}
        </div>
        <h2 id="how">How it works</h2>
        <p>
          Choose your role → Add your schedule or connect with a patient → Track
          daily progress together.
        </p>
        <h2 id="care">For caregivers</h2>
        <p>
          See updates with patient approval. Call or send a personal WhatsApp
          message when someone needs support.
        </p>
        <a className="btn" href="/register/caregiver">
          Join as a caregiver
        </a>
        <h2 id="faq">Frequently asked questions</h2>
        {[
          ["Is it free?", "Yes, within the available free service limits."],
          [
            "Who can see my schedule?",
            "Only you and caregivers you approve with schedule access. Revoke access from My Caregivers.",
          ],
          [
            "Are reminders guaranteed?",
            "No. Device settings, network access and service limits can delay alerts. Always keep a backup reminder.",
          ],
          [
            "What does unconfirmed mean?",
            "No confirmation has been recorded. The medicine may already have been taken.",
          ],
        ].map(([q, a]) => (
          <details key={q}>
            <summary>{q}</summary>
            <p>{a}</p>
          </details>
        ))}
        <h2>Never miss a dose. Always stay connected.</h2>
        <a className="btn" href="/register">
          Get Started Free
        </a>
      </section>
      <footer className="row wrap">
        <Logo />
        <a href="/privacy">Privacy policy</a>
        <a href="/terms">Terms of use</a>
      </footer>
    </>
  );
}
