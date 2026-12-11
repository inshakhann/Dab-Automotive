# Optional services and honest runtime limits

Core setup needs only Node.js and PostgreSQL. Leave external channels disabled for the first test run. External delivery and model inference were not live-tested with your accounts.

## Email / OTP

`MAIL_MODE=test` uses Ethereal test mailboxes and prints a preview link. It requires internet and does not deliver to the recipient's real inbox. A generic forgot-password 202 response protects account privacy and does not prove that mail was sent.

For real delivery use `MAIL_MODE=smtp`, `SMTP_HOST`, `SMTP_PORT` (465 or 587), `SMTP_USER`, `SMTP_PASS`, and `MAIL_FROM`. Restart the backend and test with your own inbox. Use the mail provider's app password or SMTP credentials. No credential is supplied in the ZIP.

## Llama and booking assistant

Administrator enables `agents.general.enabled` and/or `agents.booking.enabled` through Settings. `llama.base_url` or `LLAMA_API_URL` points to an Ollama-compatible service exposing `/api/generate`; `LLAMA_MODEL` defaults to `llama3`. `llama.api_key` is sent as a Bearer token when configured. The general agent uses a bounded request and falls back to local responses if unavailable. Do not describe that fallback as live Llama inference.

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

Public review requests with `lang=ur` use MyMemory and cache successful translations. Text is sent to that third-party service. Failed translation returns null and the original comment remains available. Requests currently translate at most the first 450 characters of a comment. `translate.api_key` is retained as encrypted configuration but is not consumed by this free-provider adapter. No paid translation integration is claimed.

## Pickup estimates

Configure actual `WORKSHOP_LATITUDE`, `WORKSHOP_LONGITUDE` and `PICKUP_FEE_PER_KM`. Missing coordinates fail rather than silently assuming an address. Distance uses Haversine straight-line calculation and the response identifies `distance_method: straight_line_estimate`. `maps.api_key` is stored securely but no Google Maps road-route integration is implemented. The estimate is not driving distance or a travel-time guarantee.

## Reminders

Set `REMINDERS_ENABLED=true` in `.env`, restart, and enable `agents.reminder.enabled` as Administrator. The process checks once per minute and honours `agents.reminder.interval_minutes`. Maintenance reminders use `agents.reminder.advance_hours`; booking reminders retain the original 24-hour and 2-hour schedule. In-app maintenance notifications use transaction locks to avoid duplicate triggers. Booking deliveries have retries but external providers may deliver twice after a crash between delivery and commit; this is not exactly-once messaging. The server must remain running. No persistent background worker or cloud scheduler is configured.

`agents.reminder.prompt` is stored configuration; reminder templates are deterministic. `workshop.name` and `workshop.timezone` are configurable metadata; legacy attendance and booking slot logic remain Asia/Karachi and reports use UTC boundaries.

## WhatsApp / voice — optional, disabled by default

WhatsApp uses the teammate's `whatsapp-web.js` QR session adapter, not Meta's official Cloud API. It is excluded by `npm ci --omit=optional`. To trial it later, with enough disk space:

```powershell
$env:PUPPETEER_SKIP_DOWNLOAD = "true"
```

```powershell
npm ci --include=optional
```

Install Chrome or Edge in its standard Windows location. Set `WHATSAPP_ENABLED=true` plus reminder configuration, restart and pair the terminal QR using your own account. Keep `.wwebjs_auth` private. Browser/WhatsApp version compatibility needs live validation. Do not enable it for the first backend demo.

Voice uses the existing Bland adapter and requires `VOICE_CALL_ENABLED=true`, `BLAND_API_KEY`, valid customer telephone numbers and your provider account. `WORKSHOP_ADDRESS` and `WORKSHOP_HELPLINE` must be your real details. No calls were placed during testing. Leave both channels disabled until you intend to send real messages or calls.

## Payments and finance

Workshop/store payment routes record money already received; they do not charge a card or initiate a bank transaction. Store refunds are full-amount and pre-dispatch only. Shipping and tax are zero until a business rule is added. Reports use recorded payments less recorded expenses; inventory purchases do not automatically become expense entries.
