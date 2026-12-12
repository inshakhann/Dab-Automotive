# Windows verification follow-up — 12 December 2026

On Node.js 24.11.1, all five groups passed against a fresh disposable local PostgreSQL database. The database was dropped after testing. Syntax passed. Node reported 10 unit, 20 integration, 7 Talha and 12 team tests, including two parent containers. No tests were skipped.

The four additional tests in `test/providers.test.js` use mocks for SMTP rejection and STARTTLS configuration, WhatsApp map links, Llama URL handling and BERT confidence validation. A separate one-off check used mocked HTTP and database responses for Urdu translation, cache reuse and outage handling.

Live delivery, MyMemory, model inference and the running reminder scheduler remain unverified. Booking reminders attempt email first. WhatsApp errors are logged separately and do not prevent a sent status. Confirm receipt on the intended device during an approved live test. Keep voice disabled.

The original results below and `test-results.txt` describe the earlier run.

# Verification — 5 December 2026

Tested in this workspace on Node.js 24 and PostgreSQL 17.12, using an isolated disposable database. The Windows installation procedure is supplied but was not executed on your laptop.

## Automated suites

- `npm run check`: JavaScript syntax across src, database, scripts, test and tests.
- `npm test`: 6 passing unit/documentation/setup tests; OpenAPI 3 document validates and includes 117 core HTTP operations.
- `npm run test:integration`: 19 passing authentication/admin/finance scenarios, plus the parent test (20 reported by Node).
- `npm run test:talha`: 7 passing customer/vehicle/catalogue/booking/pickup/reminder scenarios.
- `npm run test:team`: 11 passing cross-module scenarios, plus the parent test (12 reported by Node).

Total: 43 individual test scenarios; Node reports 45 including two parent containers. Detailed terminal output is in `test-results.txt`.

## What was exercised

Fresh installation of all 22 SQL migrations, rerun safety and upgrade from older Insha auth/account migrations; registration and duplicate validation; login lockout; OTP expiry/replacement/reuse/attempt limits; role/status token revocation; self/last-owner protection; private profiles; audit filtering; encrypted settings and no-secret audit; expenses and exact reporting totals; malformed request handling; real server startup/shutdown.

Customer profiles and vehicles/history; catalogue permissions; concurrent bookings for one bay; rescheduling/reminders; ownership checks; worker creation/attendance; job assignment/state transitions; insufficient parts approval rollback; captured issued-parts billing; invoice generation/PDF; overpayment and fractional-cent rejection; private photo download and invalid-image rejection; authenticated Socket.IO rooms and revoked tokens; product compatibility; concurrent checkout for last stock; order idempotency; payment/refund/cancellation and stock release; verified reviews/moderation; actual booking confirmation; reminder deduplication; private conversations; concurrent ordered chat turns; provider adapter contracts against a local mock server.

## Dependency review

`npm audit --omit=optional` reported **0 vulnerabilities** for the installed core/development dependency graph at verification time. Nodemon is pinned to 3.1.11 and the test client's nested WebSocket dependency is overridden to a patched compatible 8.x release. The package lock was regenerated and installation checked. Optional WhatsApp/browser dependencies were excluded; their dependency audit is not covered by this result. Advisory results can change over time.

## Limits of verification

No real SMTP email, WhatsApp message, paid voice call, translation-provider request or live Llama/BERT inference was sent during automated tests. Email and AI providers were replaced by test implementations. The optional Python service passed syntax parsing; model download/inference was not executed. No production data, live database or GitHub branch was modified. This is a source-integration ZIP, not a Git history merge.

The reports are cash-basis operational reports; store payments are manual receipts, pickup distance is straight-line, and shipping/tax remain zero. Exact limitations and configuration are documented in EXTERNAL_SERVICES.md. The test suite is evidence for covered behaviours, not a claim that every possible deployment or input is verified.
