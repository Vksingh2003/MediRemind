# Free demonstration budget

Target ₹0, subject to provider terms and limits. No paid resource or plan was activated. Local mode requires no account. A verified Cloudflare account is required for remote use. Account-specific sign-up checks and a card-free onboarding flow were not tested. Stop if payment details are required.

| Official reference | Free allowance observed |
|---|---|
| [Workers limits](https://developers.cloudflare.com/workers/platform/limits/) and [pricing](https://developers.cloudflare.com/workers/platform/pricing/) | 100,000 requests/day, 10 ms CPU per request and minute Cron invocation, 128 MB memory |
| [Static assets](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/) | Static-only requests free. 20,000 files per version and 25 MiB each |
| [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/) and [limits](https://developers.cloudflare.com/d1/platform/limits/) | 5 million rows read/day, 100,000 written/day, 5 GB total, 500 MB per free database |
| [Turnstile](https://developers.cloudflare.com/turnstile/plans/) | Up to 20 widgets |
| [Workers AI](https://developers.cloudflare.com/workers-ai/platform/pricing/) | 10,000 Neurons/day. Optional classifier only |

A 45-second foreground polling interval uses about 80 requests per active user-hour before mutations and focus refreshes. Cron fires 1,440 times daily. Database indexes and triggers add writes. The free CPU budget is especially tight for password hashing, authorization and scheduling. A successful bundle dry run proves neither CPU fit nor remote reliability. Measure on the target account with fictional records. If limits prevent reliable use, run locally with simulated Cron and the curated FAQ. No external SMS, automated WhatsApp or commercial OCR service is required.
