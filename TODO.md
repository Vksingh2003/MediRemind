# Remaining work before real use

- Complete account configuration and test the remote Free CPU budget, actual Cron, push subscriptions, delivery retries across devices, authentication providers, reset mail and quota exhaustion. Confirm the latest sign-up requirements.
- Review permissions, rate limits, concurrency, lock-screen privacy, login recovery, account deletion safeguards, key rotation, backups, retention and regulatory obligations with qualified reviewers.
- Finish translation of forms, reports and body copy. Four languages cover navigation, greeting and dose controls. Hindi FAQ answers are available. Test keyboard, screen readers, high contrast, text resizing, iOS and Android.
- Broaden onboarding, calendar, history, analytics, data export, patient-specific management and contact preferences. Current data views are bounded to 100 days and 1,500 doses. No offline mutation queue. Reconnect before recording. The PWA shell does not cache medical responses.
- Review skipped DST times, retroactive same-day reminders, notification recovery under load, and edited schedules with overlapping dose times. Add tests for snooze, unable to take, multi-patient access, stale edits, delivery failures and clock changes.
- OCR assists with typed English name and strength only. Instructions need review. No local prescription archive or automatic dosage extraction. MediAssist uses curated questions and answers with optional topic classification. Personalized summaries are unavailable.
- This project uses a single npm package, custom components and combined tables for preferences, role profiles, schedule snapshots and permissions. It does not implement every requested library or every normalized table.
