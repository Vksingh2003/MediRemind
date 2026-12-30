# MediRemind

Live preview 

mediremind.vks84425.workers.dev
Never miss a dose. Always stay connected.

This is a Cloudflare demonstration for **fictional data only**. Keep a separate reminder. An unconfirmed dose means there is no recorded confirmation. A phone, network or service failure can prevent any reminder. This software is unsuitable for emergency monitoring, diagnosis or treatment decisions.

## Local start

Install [Node 24 LTS](https://nodejs.org/) with npm and [Git](https://git-scm.com/downloads). Unzip the project and open a terminal in the mediremind folder. These commands assume Bash. Wrangler is installed locally with npm.

```sh
node --version
git --version
npm ci
test -f .dev.vars || echo "BETTER_AUTH_SECRET=$(openssl rand -hex 32)" > .dev.vars
npm run migrate
npm run dev
```

Open http://localhost:8787 or /demo. Local D1 lives under .wrangler. The demo runs only in browser memory and resets on reload. Use separate browser profiles for two accounts. Create a patient, add a medicine, then invite from My Caregivers. Copy the code into Connect Patient as a caregiver. The patient must approve the request. Watch changes on focus or after 45 seconds. For local Cron simulation run the following command after the dose is due. Production uses the configured one-minute trigger.

```sh
curl 'http://localhost:8787/cdn-cgi/handler/scheduled?cron=*+*+*+*+*'
```

In a second terminal run the checks below. Set CHROMIUM to your browser executable if different from /usr/bin/chromium. Tests create disposable local accounts. Do not point them at real data.

```sh
npm run check && npm run lint && npm test
npm run integration
npm run e2e
node tests/ocr.mjs
npm run build
npx wrangler deploy --dry-run
```

## Deploy with a free account

1. Register at [Cloudflare](https://dash.cloudflare.com/sign-up), verify email and choose Workers Free. Set a workers.dev subdomain in Workers & Pages. Stop if asked for billing or a card. No custom domain is needed.
2. Run the commands below. In wrangler.jsonc replace the all-zero database_id with the returned UUID. Keep the DB binding. Set vars.APP_URL to the final HTTPS origin such as https://mediremind.YOUR-SUBDOMAIN.workers.dev without a trailing slash. Review migrations before applying to a remote database. Use a fresh demo database.
```sh
npx wrangler login
npx wrangler whoami
npx wrangler d1 create mediremind-db
npx wrangler d1 migrations apply DB --remote
npm run build
npx wrangler deploy --dry-run
```
3. For a new Worker create the secret with the Wrangler prompt, approving creation of the named Worker if requested. Generate fresh values outside source control. Never commit .dev.vars. Repeat secret put with each optional key name when ready.
```sh
openssl rand -hex 32
npx wrangler secret put BETTER_AUTH_SECRET
npx web-push generate-vapid-keys
npx wrangler secret put VAPID_PRIVATE_KEY
npx wrangler secret put VAPID_PUBLIC_KEY
npx wrangler secret put VAPID_SUBJECT
```
Use a mailto: contact as VAPID_SUBJECT. Replacing VAPID keys requires users to subscribe again. The Worker returns the public key to signed-in clients.
4. Create Turnstile widget mediremind-security with your exact hostname. Add TURNSTILE_SITE_KEY and TURNSTILE_SECRET_KEY together. For optional Google sign-in create a web OAuth client in Google Cloud with authorized JavaScript origin matching APP_URL and redirect URI ending /api/auth/callback/google. Configure test users and GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET. Password reset needs a trusted HTTPS endpoint accepting POST JSON containing email and url with bearer authorization. Set RESET_WEBHOOK and RESET_TOKEN only if you have a free endpoint. Recovery is disabled in the UI by default.
5. Optional Workers AI uses an AI binding. Add a top-level "ai": {"binding":"AI"} to wrangler.jsonc only on Workers Free. Local runs omit this binding to avoid consuming remote resources. The model classifies predefined questions only. Answers are curated, no patient data is submitted, and the app limits calls to 40 daily. Without AI the local FAQ works.
6. Deploy and confirm the Cron schedule under Worker settings. The GitHub workflow checks pushes and allows a manual main branch deploy after configuring CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID. The workflow does not migrate remote data. Keep Actions within free allowances.
```sh
npm run deploy
npx wrangler tail mediremind
```
7. Check /api/config, registration, logout, new login, both roles and a synthetic overdue dose on the actual host. Check in-app alerts and a real subscribed device with the app closed. Inspect Cron events and D1 job statuses. Push acceptance does not establish delivery or reading. Check Workers analytics for CPU and requests, D1 metrics for reads/writes, and the AI dashboard for Neurons. If limits are reached, pause testing and wait for reset or use local mode. Do not upgrade.
8. On Android or desktop Chrome use Install app in the browser menu. On iOS use Safari Share → Add to Home Screen, then open the installed app. For iOS push use 16.4 or later. Enable notifications from Settings in a secure context. OS battery saving, Focus, denied permissions, browser support or expired subscriptions may prevent alerts. The shell caches static resources only. Reload after reconnecting before retrying an action.

For missing tables check local versus remote migration target. For origin errors check APP_URL and OAuth redirect host. For absent alerts verify permission, delay, mute status, system timezone, active connection, VAPID and scheduled events. Do not share logs with cookies, invitation codes or personal data. See [technical notes](ARCHITECTURE.md), [costs](COSTS.md) and [test status](PROJECT_STATUS.md).

## Embedded development preview

For a cookie-restricted development preview only, run the local Worker on port 8787 and set PREVIEW_ORIGIN to the exact HTTPS origin serving port 3000. Run node preview.mjs in another terminal. The local proxy keeps signed cookies in memory and returns a random session handle for the current browser tab. Preview sessions expire after 24 hours or a proxy restart. Run node tests/preview.mjs with the same environment variable to check interrupted registration recovery. Production Workers continue using Better Auth cookies directly. Do not deploy the development proxy.
