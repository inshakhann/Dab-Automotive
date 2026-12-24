# Deliverable 2 backend review

Historical backend snapshot. Track current implementation, acceptance and blockers in the [shared requirements checklist](../../frontend/WORKFLOWS.md).

17 December 2026 • codex/deliverable-2-integration • base bfeb74b

The Requirement and Design Document (Deliverable 2, 72 pages) supplies the acceptance criteria. The matrix on page 69 and API inventory on pages 70–71 supplement the story pages below. Deliverable 1 provides scope context, including cancellation before dispatch. Deliverable 2 page 6 excludes a payment gateway. No new shipping, tax, partial refund or return policy has been assumed.

## Setup and changes to the API

1. Preserve a verified PostgreSQL backup. Use Node 22 or later. In backend, install locked dependencies with npm ci if needed, configure the existing private .env for the intended database and run npm run migrate through 020 before starting. Do not run reset or replace an existing .env. The development database was upgraded through 020 with verified backup and restore.
2. Keep VOICE_CALL_ENABLED=false, GENERAL_AI_QUALITY_APPROVED=false and Google switches false. For offline tests also set MAIL_MODE=test, REMINDERS_ENABLED=false and WHATSAPP_ENABLED=false. Use npm start and check /api/health and /api/docs. The OpenAPI contract at /api/openapi.json covers 135 operations. Relative routes below start at /api. Existing store and inventory namespaces remain canonical, including /store/checkout for order creation and /inventory/requisitions/{id}/decision for approve/reject. The implementation does not expose every short spelling from pages 70–71.
3. An administrator can enable agents.booking.enabled independently. POST /agents/booking/message with content and optionally conversation_id. Use a saved plate or unique model, exact active package name, future YYYY-MM-DD HH:mm (Pakistan time) or an ISO timestamp with offset, and workshop drop-off or “pickup from” followed by the address. Today/tomorrow with time is supported. The agent returns a summary and conversation.state.confirmation_id. On explicit user approval POST /agents/conversations/{id}/book with confirmed set to boolean true and that confirmation_id. Edits invalidate previous summaries. Repeated confirmation returns the existing ID. Availability is checked at confirmation. Pickup requires a separate map request. The parser is deterministic and may need clarification for ambiguous names or free-form dates.
4. agents.general.enabled controls POST /agents/general/message and GENERAL chat. Visitors can ask for catalogue information and handoff. Customers supply a JWT for booking or repair status by numeric booking ID. The server loads records through booking and job services. Configure WORKSHOP_HOURS privately from the workshop's actual schedule. Missing hours produce a referral. Symptom generation remains blocked. A handoff signals BOOKING to the client without creating a reservation.
5. GET collections for vehicles and history, bookings and pickups, services, packages, bays, workers, assigned jobs, inventory, store catalogues and orders, reviews, notifications, conversations, messages and reminders accept limit (1–100) and offset (0–1000000). Existing account, expense and audit lists use their documented page and limit contract. Dashboard previews, individual records with nested items, the cart and availability snapshots remain bounded by their business scope. Products accept min_price, max_price and a customer-owned vehicle_id. Cart writes return cart_total. GET /jobs/{jobId}/availability exposes workload and overlapping slots for active workers and bays, excluding that job. Job creation snapshots recorded vehicle mileage. Older jobs have unknown mileage. History shows the latest inspection note and issued parts. Subscribe to the authorized job room, consume status_updated and refetch progress on progress_updated for inspection and photo changes.
6. For Google mode obtain approval first. Supply actual WORKSHOP_LATITUDE, WORKSHOP_LONGITUDE and verify PICKUP_FEE_PER_KM. Configure a restricted Routes and Geocoding key via maps.api_key or GOOGLE_MAPS_API_KEY. GOOGLE_MAPS_ENABLED opts in. POST /pickups/estimate with latitude and longitude. Display returned address, route distance and PKR fee for confirmation. POST /pickups rechecks the pin and calculates the fee again. The browser map pin UI is separate. The legacy straight-line estimate is labeled. A Google failure never silently switches distance methods.
7. Configure Cloud Translation Basic via translate.api_key or GOOGLE_TRANSLATE_API_KEY and GOOGLE_TRANSLATE_ENABLED only with approval. POST /translate with type service, product or chat, record id and target ur or en. Translation sends selected content to Google. Original records remain intact. Catalogue results cache for five minutes in-process. Chat text requires ownership and bypasses caching. MyMemory review translation remains separate. See [Routes](https://developers.google.com/maps/documentation/routes/compute_route_directions), [reverse geocoding](https://developers.google.com/maps/documentation/geocoding/reverse-geocoding) and [Translation](https://docs.cloud.google.com/translate/docs/reference/rest/v2/translate).
8. Talha's separate dab-adb-voice-agent comes from feature/talha-customer-booking c880cbb via local 18b441c. Main lacked these files. It still uses mock bookings, Android ADB and local speech. To inspect the disabled service independently, use npm ci and npm start inside that directory with both VOICE_CALL_ENABLED and CALL_SCHEDULER_ENABLED false. It binds to loopback, default port 5050. Enabled call routes require a private CALL_AGENT_TOKEN bearer and private test numbers. No WAV, session, credentials, model weights or database dump belong in Git. No device actions or live speech verified. No additional provider or connection to real booking calls was introduced.

## Access decisions

Store Manager records store payments, handles order transitions and controls stock and product writes. Owner records workshop invoice payments. Store Manager and Owner may flag a review with a reason via PUT or PATCH /reviews/{id}/flag. This leaves visibility unchanged. Only Owner may set hidden to true or false via PUT /reviews/{id}/visibility. GET /reviews?hidden=true provides the Owner restoration list. Migration 020 preserves earlier flags as hidden. Store Manager has review and insight read access. Customers retain cancellation of their own Placed or Packed orders subject to the existing refund guard. These resolve the page 69–71 discrepancies according to the user's instructions. Reviews require authentication and customer reads are scoped. The public product catalogue remains available without credentials. Authenticated mechanic requests for products are denied. Mechanics see assigned bookings through /bookings/assigned. Administrator reads workshop data and controls settings and audit. Tests exercise the agreed role decisions, including unauthorized payment attempts, attempted visibility changes, foreign orders, private chat, vehicle and repair access. They sample role combinations across the wider API.

## Evidence

I = test/integration.test.js, T = test/team.test.js, B = tests/talha-modules.test.js, U = test/unit.test.js and test/providers.test.js, P = test/catalogue-load.js, L = [prior live evidence](LIVE_VERIFICATION.md), Q = [quality evaluation and raw results](GENERAL_EVALUATION.md). Paths are relative to backend. Each route maps to src/modules under its feature name, with workforce for jobs, workers and invoices. Supported means code and related regression coverage exist. It does not certify every UI or live acceptance criterion. Partial and unverified rows name the missing part.

## Functional checklist

| Story | Page | Priority | API | Evidence | Result |
|---|---|---|---|---|---|
| US-01 | 7 | Must | /auth/register | I | Supported. Registration, unique email, password checks and hashing in modules/auth and migration 001. |
| US-02 | 7 | Must | /users/{id}/staff-decision | I | Supported. Staff requests and approval/decision email path. Check approval notification in the client. |
| US-03 | 7 | Must | /auth/login | I | Partial. JWT and lockout tested. Role-specific redirect needs frontend evidence. |
| US-04 | 7 | Must | /auth/reset-password | I L | Supported. Reset protection tests plus confirmed Gmail code, replacement password and login. |
| US-05 | 7 | Should | /users/me | I | Supported. Profile validation and storage support en/ur. Verify interface preference restoration. |
| US-06 | 7 | Must | /users/{id}/role | I | Supported. Role and status changes revoke sessions. See access decisions. |
| US-07 | 7 | Must | /vehicles | B4 | Supported. Vehicle routes and per-customer unique plate index in migration 002. |
| US-08 | 7 | Must | /vehicles/{id} | B4 | Supported. Active booking blocks deletion, soft delete preserves data. |
| US-09 | 7 | Must | /vehicles/{id}/history | B6 T | Passed on new job. Vehicle-scoped timeline, inspection note, issued part, mileage snapshot and invoice total. Historical gaps remain unknown. |
| US-10 | 8 | Must | /packages | B5 P | Passed for local paged API. See load results. Page render unverified. |
| US-11 | 8 | Must | /bookings/slots | T B6 | Supported. Slot selection, booking reference, capacity and competing reservations tested. |
| US-12 | 8 | Should | /pickups/estimate | T | Mocked. Google route, reverse lookup and fee code present. Needs approved credentials, coordinates and map UI. |
| US-13 | 8 | Must | /bookings/{id}/cancel | B6 | Supported. Rescheduling and cancellation guards, reminder updates and status trigger in migration 007. |
| US-14 | 8 | Must | /agents/booking/message | T | Passed. Dialogue summary, ownership, stale and mismatched confirmation rejection, retry and actual slot reservation. |
| US-15 | 8 | Must | /notifications | B8–10 T | Passed offline for both offsets with in-app and mocked email, cancellation suppression and retries. No live reminder email evidence. |
| US-16 | 8 | Must | /jobs/{id}/progress | T | Passed backend stage mapping, authenticated socket, inspection refresh and Ready. Client rendering and photo refresh need UI evidence. |
| US-17 | 8 | Must | /invoices/{id}/pdf | T | Supported. Invoice PDF includes labour, parts cost, pickup, total and payment status. |
| US-18 | 8 | Must | /attendance/check-in | T | Supported. Check-in/out, open-shift protection and Karachi-time late flag in workforce/workers. |
| US-19 | 8 | Must | /jobs/assigned | T | Supported. Assigned queue includes complaint, make, model, plate, year and mileage sorted by priority and deadline. |
| US-20 | 8 | Must | /jobs/{id}/inspection | T | Supported. Inspection, image handling and status transitions. Confirm all edit timestamps and 5 MB boundary in acceptance testing. |
| US-21 | 9 | Must | /inventory/requisitions | T | Supported. Part search and positive-quantity requisitions linked to jobs in modules/inventory. |
| US-22 | 9 | Must | /jobs/{id}/availability | T | Passed availability lookup and one notification on repeated assignment. Uses booking overlap, not a separate staff roster. |
| US-23 | 9 | Must | /workers | T | Supported. Worker skills, designations, attendance and completed/active job counts. Deactivation preserves records. |
| US-24 | 9 | Must | /inventory/transactions | T | Supported. Inventory ledger and transactional stock movements. Cross-check every event type against page 68. |
| US-25 | 9 | Should | /inventory/dashboard | T | Supported. Low-stock detection, dashboard and alert logic. Verify threshold changes and recipient behavior. |
| US-26 | 9 | Must | /inventory/requisitions/{id}/decision | T | Supported. Stock approval, insufficient-stock rollback and rejection reason checks. |
| US-27 | 9 | Must | /store/products | T | Supported. Store Manager catalogue writes and soft delete. Client image presentation unverified. |
| US-28 | 9 | Must | /store/orders/{id}/status | T | Passed. Packing locks and checks reserved quantity. Insufficient reservation returns 409. Dispatch consumes it once. |
| US-29 | 9 | Must | /store/products | T | Passed. Price bounds, compatibility, saved vehicle ownership and visitor denial. |
| US-30 | 9 | Must | /store/cart | T | Passed. Web stock cap, cart totals and checkout reservation. Instant redraw needs client verification. |
| US-31 | 9 | Must | /store/checkout | T | Supported. COD/manual checkout, stock reservation, order number and idempotency. |
| US-32 | 10 | Should | /store/orders/{id} | T | Supported. Order detail exposes current state and status history. |
| US-33 | 10 | Should | /reviews | T | Supported. Verified reviews for completed work/delivered orders. Check uniqueness per item. |
| US-34 | 10 | Should | /reviews | T L | Partial. DistilBERT verified on English samples. Provider timeouts leave sentiment unavailable and no retry queue was established. |
| US-35 | 10 | Could | /reviews/insights | T | Supported. Store Manager flag without hiding, Owner hide and restore, foreign access and denial tests passed. Product filter tested. Date and sentiment combinations need more fixtures. |
| US-36 | 10 | Should | /translate | T | Mocked Google HTTP, catalogue cache, product and owned chat, cross-customer rejection. Live Google blocked. |
| US-37 | 10 | Should | /agents/general/message | T Q | Partial. Deterministic FAQ, private status, fallback, disclaimer and handoff tested. Hours missing. Model quality failed. |
| US-38 | 10 | Could | /notifications | B7 | Supported. Owner overdue/unconfirmed scan exists with automated evidence. |
| US-39 | 10 | Could | /settings | I T | Partial. Settings and audit exist. Booking/reminder prompt settings do not drive the deterministic templates. |
| US-40 | 11 | Must | /dashboard/user | T | Supported. Own bookings, vehicles, active repair stages, recent orders and reminders. Client composition unverified. |
| US-41 | 11 | Must | /dashboard/mechanic | T | Supported. Active jobs for today in Karachi, other active jobs separate, attendance, requisitions and notifications. Future exclusion tested. |
| US-42 | 11 | Must | /dashboard/inventory | T | Supported. Inventory dashboard has stock, thresholds, pending requisitions and orders. Client refresh unverified. |
| US-43 | 11 | Must | /dashboard/admin | I T | Supported. Reporting adapter aggregates jobs, bays, orders, reviews and finance. Verify role-dependent widgets and ledger reconciliation in UI. |
| US-44 | 11 | Should | /expenses | I | Supported. Expense CRUD and date-range profit/loss tests. |
| US-45 | 11 | Must | /settings | I | Supported for secret management. Encrypted, masked, audited settings. Maps and translation keys are not evidence of working providers. |
| US-46 | 11 | Should | /audit-logs | I | Supported. Administrator access, filtering and owner denial tested. |

## Non-functional checklist

| NFR | Page | Implementation and tests | Result |
|---|---|---|---|
| 01 | 11 | P, packages/package.repository.js and store/store.service.js | Local subset passed after query change. Browser and AI latency unproven or failed. |
| 02 | 11 | auth, middleware/authenticate.js, I | Hashing and JWT covered. Deployed HTTPS unverified. |
| 03 | 11 | middleware/allow-roles.js, role_permissions and routes, I T B | Scoped checks passed. See access decisions for coverage limits. |
| 04 | 11 | middleware/validate.js, SQL parameters, I T | Partial. Client escaping and full input audit outstanding. |
| 05 | 12 | Booking and checkout APIs, T | Five-step UX and layout unverified. |
| 06 | 12 | Frontend outside repository | 360, 768 and 1280 pixel layouts unverified. |
| 07 | 12 | integrations/google.js, T U | Mock provider failures covered. No 99% uptime measurement. |
| 08 | 12 | inventory and store services, T | Passed competing checkout, rollback, packing and cancellation. |
| 09 | 12 | docs/openapi.json, U | 135 operations validated. Namespaced routes differ from some design paths. |
| 10 | 12 | migrations, packages, inventory and store, P T | Validated limit and offset on collections with deterministic database ordering. Tests cover page boundaries, overflow, duplicate inputs and account isolation. |
| 11 | 12 | integrations/google.js, llama.service.js, sentiment.service.js, T U L | Provider boundaries and failures covered offline. Live Google blocked. |
| 12 | 12 | agents/dialogue.js, agents.routes.js, T Q | Confirmation and disclaimer covered. Generative advice blocked. |
| 13 | 12 | common/database.js and audit, I T | Role, stock, settings and package changes have audit paths. Exhaustive event review pending. |
| 14 | 12 | jobs.repo.js, pickups and translation, T L | Karachi day boundaries and PKR supported. Live Google Urdu and client formatting pending. |

## Verification record

- Fresh release backup release_dbf5c2a1505c68_test.dump outside Git, SHA-256 597d53a0c531028145a8eb276fa24f59aa554fcb43533bc8de60808a22e5d480. Compared all 48 public tables after restore, rehearsed 019 and 020, verified old columns, then applied both to development. Only role permissions and migration metadata changed in existing row data. Development matched the rehearsal excluding migration timestamps. Zero pending files. Rerun unchanged. Temporary databases dropped. The development startup probe used a loopback port with external services off. Health, OpenAPI and paged packages returned 200 and shutdown exited cleanly after removing the duplicate HTTP server close.
- Syntax passed. U 12, I 20, B 10 and T 15 reported passes including parent tests, zero failed or skipped. I covers real server startup and shutdown. T includes private socket access, disabled ADB health and a blocked read-only bookings route. No calling endpoint was triggered. One earlier run with an incorrectly nested test timed out. The corrected suite finished. A reminder assertion initially counted a different alert and now checks the two booking reminder types.
- To repeat, set TEST_DATABASE_URL privately to an isolated local PostgreSQL database ending in _test. Run node scripts/check-syntax.js, npm test, npm run test:integration, npm run test:talha and npm run test:team from backend. Set RUN_LOAD=true for the team load fixture. Keep external delivery disabled. The load fixture also checks for a random team schema.
- Reused confirmed Gmail OTP receipt, reset and login, exactly one scheduled WhatsApp self-chat receipt, MyMemory Urdu caching and English DistilBERT inference. These do not establish Google delivery or live reminder email. No new external messages, calls or paid requests.
- Failed model quality remains unchanged. On 20 held-out questions llama3.2:1b scored 9/12 factual, 4/6 uncertainty and 0/2 previous failure topics, 17/20 complete matching responses, warm p95 8.037 s. qwen2.5:1.5b Q4_K_M scored 11/12, 4/6 and 2/2 with 20/20 complete matching responses, warm p95 6.899 s. Both exceeded the six-second warm target. These samples do not estimate overall accuracy. No model was downloaded or rerun.

### 100-user performance

Loopback HTTP including response parsing on Windows, i5-7300U at 2.60 GHz, four logical CPUs, 16 GiB RAM, Node 24.11.1 and local PostgreSQL 19. Each phase used 100 parallel clients with distinct customer JWTs and five sequential reads per client. The package workload used 500 active synthetic packages linked to one service, 25 per page at offset 25. Store controls used the small team fixture (one product and two orders belonging to other users, so new users saw empty order lists). Only the package dataset exercised a larger catalogue. No think time or external providers. Both client and server ran inside the test process. The small product and order controls do not measure large store datasets. These are API measurements, not a production capacity guarantee.

| GET path | Requests | p50 ms | p95 ms | p99 ms | Max ms | Errors | Over 1 s |
|---|---:|---:|---:|---:|---:|---:|---:|
| /packages | 500 | 321 | 379 | 407 | 412 | 0 | 0 |
| /store/products | 500 | 294 | 414 | 432 | 441 | 0 | 0 |
| /store/orders | 500 | 253 | 352 | 379 | 386 | 0 | 0 |

Before paging the package rows ahead of aggregation, one run had 7 of 500 package responses over one second, maximum 1,030 ms. The first optimized run peaked at 721 ms and the final run is shown above. Frontend rendering within three seconds, writes at scale, inference, external providers, TLS, sustained availability and deployment remain outside this measurement.
