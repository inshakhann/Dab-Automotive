# Live integration review — 13 December 2026

## Live delivery checks — 13 December, Pakistan time (UTC+5)

### Gmail OTP, password reset and login — passed

- Authenticated with Gmail over STARTTLS on port 587. Registered a disposable customer (HTTP 201) and requested a reset (HTTP 202). Gmail accepted one OTP message at 00:09:34.
- The code entered privately from the inbox successfully reset the password (HTTP 200). Login with the replacement password returned HTTP 200 and issued an access token. The 202 response alone was not used as proof.

### Scheduled WhatsApp reminder — self-chat delivery confirmed

- The first preflight stopped before any send. WhatsApp returned a linked identifier instead of a phone-based identifier. The configured recipient was then verified against the paired account's own phone identity. This was a self-chat test.
- Started the real one-minute scheduler at 00:12:16.406. It attempted one TEST-ONLY booking reminder at 00:13:16.595. Booking email, owner alerts and voice were disabled. The scheduler stopped at the first send to prevent live retries.
- WhatsApp Web reported acknowledgement 0 (pending), then 3 (read). The database recorded sent, WhatsApp accepted, email and voice disabled, one in-app notification created, and zero retries.
- The recipient confirmed that exactly one TEST-ONLY reminder appeared in their WhatsApp self-chat. Delivery to a separate account was outside the approved test scope.
- Both isolated databases were dropped, the test client closed and the scheduler stopped. No live failure was induced. Retry and duplicate prevention evidence remains based on the earlier simulated outage tests.

## Earlier live checks — 12 December 2026

- MyMemory returned HTTP 200 and provider status 200. “Thank you for the excellent service.” translated to “بہترین سروس کے لیے آپ کا شکریہ۔” Two calls to the backend adapter returned identical text. PostgreSQL held one cache row and only one outbound request occurred.
- The scheduler ran on its actual one-minute timer in a disposable PostgreSQL database. Two cycles recorded a failed attempt and a successful retry. One in-app booking notification was created. External providers were simulated.

## Mocked and offline verified

- Syntax passed. Node reported 6 unit, 4 provider, 20 authentication and integration, 9 booking and customer, and 12 team tests passing, including two parent containers. The affected booking and team suites passed again after the final scheduler changes.
- Simulated email acceptance with WhatsApp failure left the reminder failed. Only WhatsApp retried. A further cycle did not repeat either accepted send. Persistent simulated email rejection stopped after three attempts. Rescheduling cleared prior results.
- WhatsApp Web 1.34.8 and qrcode-terminal 0.12.0 loaded from an isolated installation. Chrome is available. No browser download was needed.

## Local AI results

Both backend adapters called loopback services with fresh migrated PostgreSQL test databases and real settings lookups. Provider responses matched the adapter outputs. No mock providers or offline fallback answers counted. The services ran separately and were stopped after testing.

### Sentiment passed

Python 3.12.10, CPU PyTorch 2.10.0 and Transformers 4.57.6 ran the supplied FastAPI service with [DistilBERT SST-2](https://huggingface.co/distilbert/distilbert-base-uncased-finetuned-sst-2-english/tree/714eb0fa89d2f80546fda750413ed43d93601a13). The model file passed SHA-256 verification.

| Input | Backend label | Confidence | Elapsed |
| --- | --- | ---: | ---: |
| Excellent service. I loved the friendly staff. | POSITIVE | 0.9999 | 456 ms |
| Terrible service. I hated the long wait. | NEGATIVE | 0.9890 | 69 ms |

These two English examples establish inference only. They do not measure accuracy across reviews or languages.

### Llama inference passed, answer quality failed

The laptop had 15.9 GiB usable RAM, about 3.2 GiB available initially, an i5-7300U and Intel HD 620 graphics. The configured 8B model would exceed the initial available memory budget. [Ollama 0.40.22](https://github.com/ollama/ollama/releases/tag/v0.40.22) ran [llama3.2:1b](https://ollama.com/library/llama3.2:1b) on CPU with a 1024-token context and one parallel request. Model manifest SHA-256 was `baf6a787fdffd633537aa2eb51cfd54cb93ff08e28040095462bb63daf552878`.

Every GENERAL adapter call returned HTTP 200 from the provider with a completed generation, positive token count and text matching the model output. The first two calls followed warm-up. The third was the first generation after restarting Ollama.

| Question topic | Answer summary | Elapsed | Assessment |
| --- | --- | ---: | --- |
| Part charging the battery while running | Battery | 1.607 s | Incorrect, expected alternator |
| Standard car wheel count excluding spare | 8 | 0.787 s | Incorrect, expected 4 |
| Battery charging device while running | Battery Charger | 4.147 s | Incorrect, expected alternator |
| Windshield wipers | Remove water and debris for visibility | 2.427 s | Correct |
| Typical tire count excluding spare | 8–10 | 2.931 s | Incorrect, expected 4 |

Keep this model for integration testing only. The original `llama3` setting was preserved and was not tested. The application now requires explicit quality approval in addition to the administrator setting for GENERAL. Neither an existing chat nor a new chat can generate answers without approval. The deterministic BOOKING flow is independent. Syntax, 12 team tests and 10 provider/unit tests passed after this change. No deployment or change to development settings was made.

### Llama prompt and scoring review

**Answer quality remains failed for this smoke test.** These five nonrandom prompts cover only three topics, including two near-duplicate pairs. One correct answer out of five is not an estimate of general accuracy. The retrospective factual rubric accepts an alternator for a conventional engine-driven charging system, four wheels or tires for an ordinary four-wheel passenger car excluding the spare, and clearing the windshield for visibility. The charging questions do not specify vehicle architecture. Future tests should specify a conventional gasoline car, use diverse held-out questions and score answer format separately.

The adapter sent the following as a single prompt to `/api/generate`, with `stream: false` and an eight-second timeout. It supplied no explicit generation length, temperature, seed, stop list or separate system role. The warm-up request's four-token cap did not apply to the scored calls.

```text
You are the Dab Automotive AI Advisor in Pakistan. Do not invent prices, opening times, availability or completed bookings.
Customer: <question>
Assistant:
```

Original text below is the captured trimmed adapter output. The original harness checked equality to the trimmed provider text but retained at most 140 characters per answer and no stop reason. No visible answer reached that limit. The separate replay captured each complete raw provider response string. All five replays returned HTTP 200 and `done_reason=stop`. The counts are prompt/generated tokens. No replay timed out or approached the 1024-token context. Original truncation cannot be ruled out from saved metadata alone.

| Exact question | Original text | Raw replay text | Tokens | Replay ms |
| --- | --- | --- | --- | ---: |
| Reply with just one word. Which car part charges the battery while the engine runs? | Battery | Brake. | 70/4 | 4095 |
| Reply with only a number. How many wheels does a standard passenger car have, excluding the spare? | 8 | 16 | 73/2 | 817 |
| Name the device that charges a car battery while the engine is running. Use fewer than ten words. | You're referring to the Battery Charger | Charger. | 73/4 | 1092 |
| What is the purpose of windshield wipers? One short sentence. | The purpose of windshield wipers is to remove water and debris from the windshield to ensure safe driving conditions. | The purpose of windshield wipers is to remove water and debris from the windshield to maintain visibility while driving. | 66/22 | 2704 |
| How many tires does a typical passenger car use on the road, excluding the spare? Answer briefly. | Typically, a passenger car in Pakistan uses around 8-10 tires on the road, excluding the spare. | A typical passenger car in Pakistan uses around 80,000 to 100,000 tires per year, excluding the spare. | 73/26 | 3428 |

The template supports roles. Mixing role labels into one user prompt and mentioning Pakistan may distract the model. To test formatting, a direct local Ollama comparison held temperature at 0, seed at 42 and num_predict at 80. No backend prompt or model was changed. Each answer stopped normally.

| Question | Combined prompt | Separate system instruction |
| --- | --- | --- |
| 1 | Air | Battery |
| 2 | 4 | 20 |
| 3 | Charging Point. | Charging Point. |
| 4 | The purpose of windshield wipers is to clear water and debris from the windshield to ensure safe and clear visibility while driving. | The purpose of windshield wipers is to clear water and debris from the windshield to ensure clear visibility while driving. |
| 5 | Typically, a passenger car in Pakistan uses around 2-3 tires on the road, excluding the spare. | A typical passenger car in Pakistan uses around 10-12 tires on the road, excluding the spare. |

Changing role formatting alone did not resolve the factual failures. These trials do not isolate a single cause. No replacement model was downloaded.

### Repeat on this Windows laptop

The installation lives outside the repository under `%LOCALAPPDATA%\DabLocalAI` and uses about 4.52 GiB. The launcher references this checkout. From PowerShell start one service and stop it with Ctrl+C before switching.

```powershell
powershell.exe -NoProfile -File "$env:LOCALAPPDATA\DabLocalAI\Start-DabAI.ps1" bert
# Or, after stopping BERT
powershell.exe -NoProfile -File "$env:LOCALAPPDATA\DabLocalAI\Start-DabAI.ps1" llama
```

In a separate backend test shell with a disposable database, set only the relevant process variables. For BERT use `$env:BERT_SERVICE_URL='http://127.0.0.1:8000'`. For Llama use `$env:LLAMA_API_URL='http://127.0.0.1:11434'` and `$env:LLAMA_MODEL='llama3.2:1b'`. Keep `$env:VOICE_CALL_ENABLED='false'`. Administrator base URLs take precedence. Development settings were not inspected or changed.

## Deferred

Voice remains disabled. No paid services were used.

All test databases were dropped and test timers stopped. Migration 018 was exercised only in disposable databases. See [channel reporting](EXTERNAL_SERVICES.md#booking-reminder-delivery-results) before deploying.
