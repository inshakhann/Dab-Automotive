# Optional services and honest runtime limits

Core setup needs only Node.js and PostgreSQL. Leave external channels disabled for the first test run. See [live verification](LIVE_VERIFICATION.md) for the controlled Gmail and WhatsApp self-chat checks and local model results.

## Reverse proxy trust

The backend does not trust forwarded headers by default. Only after verifying the ingress address ranges, forwarded-header sanitization, and that clients cannot reach the backend around that ingress, set `TRUSTED_PROXY_CIDRS` to a comma-separated allowlist of immediate proxy IPs/CIDRs. Hop-count trust is no longer supported. If unset, Express uses the socket peer address; behind a shared proxy this can cause rate limits to aggregate users. No Back4app topology was verified here.

## Email / OTP

`MAIL_MODE=test` uses Ethereal test mailboxes and prints a preview link. It requires internet and does not deliver to the recipient's real inbox. A generic forgot-password 202 response protects account privacy and does not prove that mail was sent.

For real delivery use `MAIL_MODE=smtp`, `SMTP_HOST`, `SMTP_PORT` (465 or 587), `SMTP_USER`, `SMTP_PASS`, and `MAIL_FROM`. Restart the backend and test with your own inbox. Use the mail provider's app password or SMTP credentials. No credential is supplied in the ZIP.

Hosts that block SMTP can send over HTTPS with `MAIL_MODE=brevo`, `BREVO_API_KEY` and a verified `MAIL_FROM`.

New sign-ups confirm their email with a six-digit code (10 minutes, 5 attempts, 60-second cooldown, 3 codes per hour). This is on by default with `MAIL_MODE=brevo` and off otherwise; `EMAIL_VERIFICATION_REQUIRED=true` or `false` overrides it. It needs migration 027. Until that is applied, sign-up works without a code and the backend logs a warning. Existing accounts and accounts created by staff count as verified.

## Llama and booking assistant

Keep GENERAL_AI_QUALITY_APPROVED=false. The administrator setting agents.general.enabled gates deterministic FAQs, status, fallback and handoff. Only authenticated symptom generation requires both switches. The provider gate failed. The API returns a preliminary disclaimer and directs users to a mechanic when guidance is unavailable. Booking has its own agents.booking.enabled switch. See [booking and Google setup](DELIVERABLE_2.md).

`llama.base_url` or `LLAMA_API_URL` points to an Ollama-compatible service exposing `/api/generate`. `LLAMA_MODEL` defaults to `llama3`. `llama.api_key` is sent as a Bearer token when configured. GENERAL separates instructions from customer input and has an eight-second deadline. The adapter rejects missing, unavailable, empty or truncated generations. The dialogue service catches that error and returns a safety notice. The adapter no longer substitutes canned advice. See the [acceptance evaluation](GENERAL_EVALUATION.md) before considering any change to the release gate.

The booking assistant uses deterministic slot-filling for a draft. Its text is not a reservation. `/agents/conversations/{id}/book` uses the actual booking service, ownership checks and bay availability to create a reservation. The chat prompt setting is retained for future configurable booking text; the deterministic booking flow does not execute arbitrary prompt instructions.

## BERT sentiment service

The optional `sentiment-service` directory contains Aniqa's FastAPI/Transformers service. It downloads the English DistilBERT SST-2 model on first start; the download and Torch install can consume substantial disk space. You can leave it off and still use reviews; sentiment remains null/unanalysed.

From the extracted root, in a separate PowerShell terminal:

```powershell
cd sentiment-service
```

```powershell
python -m venv .venv
```

```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

```powershell
.\.venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000
```

Set Administrator setting `bert.base_url` to `http://127.0.0.1:8000`, or set `BERT_SERVICE_URL` in backend `.env` and restart. The included local Python service does not enforce `bert.api_key`; that setting is for a separately secured provider/proxy. Bind the local service to loopback. The low-confidence NEUTRAL rule is a heuristic, not a three-class model. The model is English; Urdu accuracy is not claimed.

## Urdu translation

POST /api/translate uses Google Cloud Translation for active service and product text and owned chat messages. It requires GOOGLE_TRANSLATE_ENABLED=true and translate.api_key or GOOGLE_TRANSLATE_API_KEY. Leave it off until billing and outbound data are approved. Catalogue translations use a bounded five-minute in-process cache. Chat text bypasses that cache.

Authorized review requests with `lang=ur` use MyMemory and cache successful translations. Text is sent to that third-party service. Failed translation returns null and the original comment remains available. Requests currently translate at most the first 450 characters of a comment. `translate.api_key` is retained as encrypted configuration but is not consumed by this free-provider adapter. No paid translation integration is claimed.

## Pickup estimates

Configure actual `WORKSHOP_LATITUDE`, `WORKSHOP_LONGITUDE` and `PICKUP_FEE_PER_KM`. Missing coordinates fail rather than silently assuming an address. With Google disabled, distance uses Haversine straight-line calculation and the response identifies `distance_method: straight_line_estimate`. Google mode uses the encrypted maps.api_key or GOOGLE_MAPS_API_KEY and requires explicit approval before activation. The estimate is not driving distance or a travel-time guarantee.

## Reminders

Set `REMINDERS_ENABLED=true` in `.env`, restart, and enable `agents.reminder.enabled` as Administrator. The process checks once per minute and honours `agents.reminder.interval_minutes`. Maintenance reminders use `agents.reminder.advance_hours`; booking reminders retain the original 24-hour and 2-hour schedule. In-app maintenance notifications use transaction locks to avoid duplicate triggers. Booking deliveries have retries but external providers may deliver twice after a crash between delivery and commit; this is not exactly-once messaging. The server must remain running. No persistent background worker or cloud scheduler is configured.

`agents.reminder.prompt` is stored configuration; reminder templates are deterministic. `workshop.name` and `workshop.timezone` are configurable metadata; legacy attendance and booking slot logic remain Asia/Karachi and reports use UTC boundaries.

### Booking reminder delivery results

Apply all current migrations through 027 before running this version. For a WhatsApp-only booking test set `BOOKING_EMAIL_ENABLED=false` and `OWNER_ALERTS_ENABLED=false` in the isolated process. The second switch skips the entire owner alert scan, including its in-app alerts. Both switches default to enabled. Leave `VOICE_CALL_ENABLED=false`. Use only disposable data and the intended recipient.

Inspect outcomes without selecting recipient details.

```sql
SELECT reminder_id, status, retry_count, channel_results, sent_at
FROM reminders
WHERE reminder_type IN ('24_hours', '2_hours')
ORDER BY reminder_id DESC LIMIT 10;
```

An empty object means no results were recorded, including historical rows. External outcomes are `accepted`, `failed`, `unknown` or `disabled`. Acceptance records provider acknowledgement only; confirm receipt separately. The in-app entry records whether a notification was created. Workers claim a database lease, commit it, and checkpoint each channel before/after sending; they do not hold booking/reminder row locks during provider calls. Concurrent workers skip active claims. Definite failures retry only that channel, up to three attempts total, with one- and five-minute delays. Rescheduling advances the delivery generation and resets completed results, while any in-flight send is retained as `unknown` so the prior worker cannot trigger a duplicate send.

A provider timeout, connection reset, or expired in-flight lease is recorded as `unknown` and is not automatically retried: without provider idempotency, acceptance may have occurred even if the acknowledgement was lost. This avoids automatic duplicate sends but requires manual review and can leave an undelivered reminder if the process stopped before the provider accepted it. Untouched channels are still processed. WhatsApp remains disabled until its entire dependency tree passes audit and the runtime is validated.

### Time-based bay migration

Migration `024_time_based_bay_reservations.sql` requires PostgreSQL's `btree_gist` extension in `public`; the migration role must be able to create it, or an administrator must preinstall it there. It fails transactionally if active bookings overlap on a bay or an active job-card bay differs from its active booking reservation. It does not repair or rewrite booking/job data. Migration `026_validate_active_job_bay_reservations.sql` repeats the job-card consistency check for databases where 024 was already recorded as applied before that preflight was added. Resolve any reported row through a separately reviewed data correction before retrying migrations.

Rollback is not automatic. Migration 024 drops `job_active_bay_unique`; restoring that one-active-job-per-bay index can fail once time-based scheduling has created multiple active jobs in a bay. Review the current scheduling rules and data before any rollback.

## WhatsApp / voice — optional, disabled by default

WhatsApp uses the teammate's `whatsapp-web.js` QR session adapter, not Meta's official Cloud API. It is excluded by `npm ci --omit=optional`. To trial it later, with enough disk space:

```powershell
$env:PUPPETEER_SKIP_DOWNLOAD = "true"
```

```powershell
npm ci --include=optional
```

Install Chrome or Edge in its standard Windows location. Set `WHATSAPP_ENABLED=true` plus reminder configuration, restart and pair the terminal QR using your own account. Keep `.wwebjs_auth` private. Browser/WhatsApp version compatibility needs live validation. Do not enable it for the first backend demo.

The backend Docker build omits optional packages by default. An isolated evaluation image can include them with `--build-arg INCLUDE_OPTIONAL_DEPENDENCIES=true`; the optional dependency tree still has 16 npm advisories after the compatible `unzipper` patch, so do not use that build mode for production.

Keep `VOICE_CALL_ENABLED=false`. Paid voice calls are excluded from this release's verification. No voice calls were placed.

## Payments and finance

Workshop/store payment routes record money already received; they do not charge a card or initiate a bank transaction. Store refunds are full-amount and pre-dispatch only. Shipping and tax are zero until a business rule is added. Reports use recorded payments less recorded expenses; inventory purchases do not automatically become expense entries.
