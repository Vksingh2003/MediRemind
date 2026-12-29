# Architecture and API

```mermaid
flowchart TD
Browser[React and service worker] --> Assets[Workers Static Assets]
Browser --> Hono[Hono /api]
Hono --> Auth[Better Auth]
Auth --> D1
Hono --> D1
Hono --> AI[Optional Workers AI]
Cron[Minute trigger] --> Jobs[Job processor]
Jobs --> D1
Jobs --> Push[Web Push]
Browser --> OCR[Local Tesseract]
Browser --> Reports[Local CSV and PDF]
```

## Database

```mermaid
erDiagram
user ||--o{ session : owns
user ||--o{ account : uses
user ||--o{ profiles : holds
profiles ||--o{ invitations : creates
profiles ||--o{ connections : patient
profiles ||--o{ connections : caregiver
profiles ||--o{ medicines : takes
medicines ||--o{ doses : schedules
medicines ||--o{ inventory : changes
doses ||--o{ notification_jobs : creates
profiles ||--o{ notes : receives
profiles ||--o{ subscriptions : registers
profiles ||--o{ audit_logs : performs
```

The migrations are authoritative. Profiles are unique per user and role. Permission flags live on the relationship. A medicine has a JSON specification and each occurrence retains a snapshot. Times are UTC milliseconds plus an IANA profile timezone. The four-day horizon advances daily. A spring-forward gap is skipped and ambiguous wall times are scheduled once. Same-day earlier times on a new plan can trigger catch-up reminders. Jobs use unique keys, two-minute leases, up to four attempts, a six-job claim limit and expiry. Snoozing delays patient reminders without moving caregiver escalation. Default patient reminders are at 0, 10 and 20 minutes. Alert delay is configurable. Confirmations and inventory updates share a SQLite transaction. Prior alerts remain historical. Delivery status records provider acceptance at most. The worker cannot guarantee exactly-once external delivery.

## HTTP contract

Use JSON, same-origin requests and the Better Auth session cookie. API responses use no-store. Errors have a message. Missing authentication returns 401, invalid access 403, invalid fields 400 and request throttling 429.

| Method and route | Request or result |
|---|---|
| GET /api/config | Public authentication options |
| POST /api/auth/sign-up/email | name, email, password, optional captcha |
| POST /api/auth/sign-in/email | email, password, rememberMe, optional captcha |
| POST /api/auth/sign-out | Empty object |
| POST /api/setup | role, phone, tz, lang and optional dob, gender |
| GET /api/{role} | me, authorized people with doses and medicines, links, notes, public push key |
| POST /api/patient/invite | Returns one-use code valid for 24 hours |
| POST /api/caregiver/connect | code, relationship |
| POST /api/patient/approve | Connection id and schedule, history, alerts, refills, manage flags |
| POST /api/{role}/remove | Connection id |
| POST /api/patient/medicine | Full medicine specification from Medicine form and optional existing id |
| POST /api/patient/dose | id, status, optional minutes or reason |
| POST /api/patient/prn | As-needed medicine id and unique key |
| POST /api/{role}/refill | Medicine id, positive n, patient ID if authorized caregiver |
| POST /api/{role}/settings | phone, tz, lang, delay, theme, large, mute |
| POST /api/{role}/push | Browser push subscription JSON |
| POST /api/{role}/delete | Deletes entire signed-in account including both profiles |
| POST /api/assist | Curated question index i, returns classification if enabled |

Use patient or caregiver for role. See tests/integration.mjs for an executable example. Role enrollment adds a profile to the current account and grants no access to another person's data. Management permission is limited to stock and medicine status. Revoking a connection removes associated inbox entries. Export includes the current dashboard snapshot. There is no scheduled data purge.
