# DAB Automotive shared requirements checklist

Track Deliverable 1 capabilities against the Deliverable 2 stories and NFRs here. Keep one row per related workflow. When a reviewer accepts a flow, add the tested revision, environment, result and outstanding exception to that row. No module sign-off or release is implied by local tests.

## Deliverable 1 scope and open work

| Capability | Implemented evidence | Missing functionality or decision |
| --- | --- | --- |
| Workshop discovery and assistance | Home shows the supplied map link, location, hours, phone link and current reservations across active bays. US-10–14 and US-37 cover booking and FAQs. | Map picker and address review implemented. Live pin, geocode and road quote need authorized Google acceptance. Emergency contact opens the dialler only. No automated dispatch. |
| Workshop operations | US-07–26 cover vehicle history, bookings, repair progress, closed jobs, invoices, shifts and parts. | Completed jobs accept audited additions from Owner and assigned mechanic. Original records stay intact. Review corrections in customer history. |
| Parts commerce | US-27–35 cover catalogue, ordering, payment recording and reviews. | Payment recording does not process card payments. No pricing, return or tax policies inferred. |
| Language, AI and notifications | US-14–15 and US-33–39 cover deterministic booking, FAQs, owned status and provider integrations. | Urdu controls and RTL layout, bounded sentiment retries and two editable reply templates are implemented. Remaining UI strings and provider errors need localization and native-language review. Generative advice failed quality checks and stays disabled. |
| Management and oversight | US-01–06 and US-40–46 cover accounts, dashboards, reports, settings and audit. | Reconcile reports with approved financial examples. Verify administrative changes and their audit entries with module reviewers. |

## Deliverable 2 story evidence

Use with [backend implementation evidence](../backend/docs/DELIVERABLE_2.md) and [design](DESIGN.md). The application uses shared views, details and dialogs. URLs use /?view=KEY and optional numeric id. Public home is available at /?view=home. The server chooses the default dashboard on sign-in.

**Browser** means the named journey was exercised with Chrome, the production Next build, Express and real disposable PostgreSQL. **Connected** means UI and endpoint wiring exist but the complete action was not verified in Chrome. An opened view is not evidence that all its writes succeeded.

| Story | View | Evidence and limits |
| --- | --- | --- |
| US-01 | login / Create account | Browser, customer registration. Staff requests connected. |
| US-02 | accounts / pending | Connected, approve or reject. Sign-in reports pending approval. No live staff email. |
| US-03 | login, logout | Browser, separate customer and staff sessions, logout and subsequent 401. |
| US-04 | login / Forgot password | Browser with test OTP captured in process, reset and new sign-in. No new Gmail delivery. |
| US-05 | profile | Connected, names, phone, language preference and garage address. Language control persists on this browser. Urdu home at three widths and login heading exercised. Saving a changed profile language also updates this browser. Some guidance, dialog text, record fields and server errors remain English. |
| US-06 | accounts | Connected, roles and status. Express retains final authority. |
| US-07–08 | vehicles | Browser, creation and persistence after reload. Edit and removal connected. |
| US-09 | vehicles / Maintenance history | Paged per vehicle. Browser verified mechanic append and customer read-only job view. PostgreSQL tests cover duplicate rejection, two audit entries, Owner access, unrelated mechanic/customer isolation and role denials. |
| US-10 | services | Customer package selection exercised. Owner package editing uses service checkboxes. Service and bay forms connected. Owner can deactivate an unused service. Linked services are protected. Test package changes with the workshop reviewer. |
| US-11 | book, myBookings, bookings | Browser, slot lookup and reservation. Database defaults to confirmed. Test explicitly sets pending before Owner confirmation. |
| US-12 | pickups, myBookings | Connected, estimate and request by coordinates. Demo estimate returned PKR 111 for 1.11 km at PKR 100/km. Straight-line only. Chrome verified quote invalidation on coordinate edit. Road routing and Google map selection await live acceptance. |
| US-13 | myBookings, bookings | Connected, rescheduling and cancellation. Server checks eligibility. |
| US-14 | assistant / booking | Browser, natural-language booking and explicit confirmation. Saved conversation resume connected. Requires booking agent enabled. |
| US-15 | notifications, reminders | Browser, saved reminder. Notification actions and reminder deletion connected. Scheduler disabled in preview. |
| US-16 | jobs, assigned | Browser, cross-account denial and live mechanic status reaching the customer before polling. Step indicator and customer closed job archive exercised. Verify mechanic and management archive views with staff. |
| US-17 | invoices | Browser, completion, Owner workshop payment and customer PDF response. |
| US-18 | attendance, shift | Browser check-in and current shift history. Check-out connected. |
| US-19 | assigned, schedule | Browser, mechanic assignment and status transitions through completion. |
| US-20 | assigned / job | Browser inspection. Protected photo upload connected. |
| US-21 | requests | Browser, mechanic part request for assigned job and cancellation while pending. Unauthorized access and status guards covered in backend tests. |
| US-22 | bookings, jobs | Browser, job creation, mechanic and bay availability and assignment. |
| US-23 | workforce | Connected, approved worker selection, shifts and worker edits. |
| US-24–26 | inventory, transactions, stock, requests | Browser, Store Manager accepts a requisition and stock drops by the requested quantity. Rejection, other movements and low stock connected. |
| US-27 | store | Connected, manager categories, products, compatibility ranges and archive. |
| US-28 | orders | Browser Store Manager payment and fulfilment through delivery. Pre-dispatch refund controls connected. |
| US-29 | store | Browser catalogue and detail. Search, price, compatibility and owned vehicle filters connected. |
| US-30–31 | cart, myOrders | Browser set quantity and COD checkout. Update, remove and bank transfer selection connected. No online gateway. |
| US-32 | myOrders | Browser order detail, recorded payment persisted and cancellation control removed after payment. Unpaid cancellation connected. |
| US-33–34 | reviews | Browser delivered product review. Completed service review connected. Urdu review translation uses the existing review provider. Failed configured sentiment requests enter a durable queue. Loopback failure, retry, concurrent claims and single result tested. No external delivery. |
| US-35 | reviews | Browser, flagging by Store Manager and Owner-only hide/restore. Insights and sentiment filters connected. Live BERT not rerun. |
| US-36 | services, store, assistant, reviews | On-demand Urdu controls for service, product and chat content. Original text retained. Google disabled in demo. Prior MyMemory success is separate. |
| US-37 | assistant | Browser package FAQ. Shared workshop hours configured. Authorized status via general/message when enabled. Generative symptom advice remains disabled after failed quality evaluation. |
| US-38 | notifications | Connected, refresh, mark read and remove. External delivery off. |
| US-39 | settings | Administrator agent settings connected. Public help and missing-vehicle replies configurable separately from model instructions. API test verified custom help. Booking prices, IDs, status authorization and explicit confirmation remain controlled by the server. |
| US-40–43 | garage, shift, stock, dashboard | Browser role views. Mechanic unread count connected. Date-range reporting connected at reports. |
| US-44 | expenses | Owner writes, Administrator reads. Filters and pagination connected. |
| US-45 | settings | Browser saved and removed a synthetic provider key and checked input clearing and response masking. No real key tested. |
| US-46 | audit | Administrator log filters and pagination connected. |

## Review handoff and release gates

- Workshop and booking reviewers should check [the supplied workshop pin](https://maps.app.goo.gl/3cAyf1QuThKTsdbv5) at North Star Auto Workshop, I-10/3, Islamabad (33.6531382, 73.0417772). Booking windows must fit 09:00–19:00 Asia/Karachi. Existing calendar days and staff shifts were retained. No weekly closures were supplied. Confirm the public contact before release. The number stays out of Git but is visible on the local home page.
- Inventory and mechanic reviewers share requisition status, stock and attendance flows. Review migrations 021 (pending-only cancellation), 022 (review retries) and 023 (maintenance corrections) together. Verified the demo cancellation constraint and both new tables after restart. The development database was left untouched. Back up and rehearse before rollout.
- Admin, store and customer reviewers should check role and ownership denials, audit entries, photo access, vehicle compatibility, refund controls and financial reconciliation. Review shared route, Swagger and navigation changes before combining branches. Team review is outstanding.
- External acceptance needs authorized Google routing and translation credentials and a controlled live test. Prior Gmail reset, one WhatsApp self-chat reminder, MyMemory and BERT results are historical. Scheduled reminder timing and failure recovery still need end-to-end acceptance. No additional sends, calls or paid requests in this run.
- Use the isolated local demo for review. Hosting is undecided. A public environment needs a hosting account, PostgreSQL, HTTPS, private configuration, backup/restore checks and uptime monitoring. No publication, branch integration or new submission archive before review.

## Provider and localization acceptance

- Select اردو on the home page, open sign-in, then switch back to English. Test both customer and staff forms with real Urdu readers. The language cookie stores just the display choice. Technical identifiers and original customer content must remain unchanged.
- In a normal development instance, use [private Google setup](../FULL_STACK.md#private-google-setup). Verify a test pin, address, driving distance, fee and address confirmation together. Separately check translation, cache reuse and unavailable states. Offline team tests simulated a 2.3 km route at a fixture rate of PKR 50/km, reverse geocoding, provider failure and a translation cache hit. Do not count straight-line estimates, mocked Google requests or MyMemory as Google acceptance.
- The normal server scans review retries every 15 seconds. Only failed configured attempts enqueue. First retry after one minute, then two and four minutes between attempts. Three unsuccessful retries leave the entry for review. No historical bulk replay. Test scheduler timing and real recovery with an authorized local BERT service. Demo and automated servers omit the background worker.
- [AI baseline](../backend/docs/GENERAL_EVALUATION.md) remains failed. The updated prompt and completion checks reject missing stop metadata and some explicit requests for sensitive information. Mock tests only. This filter cannot guarantee safe answers. Run a fresh held-out evaluation with sufficient storage before reconsidering the quality gate.

## Checks and open conditions

Reproduce with [the isolated journey suite](tests/journeys.cjs), [backend workflow tests](../backend/test/team.test.js) and [unit checks](../backend/test/unit.test.js). The Chrome run passed and removed its temporary database. The separate running demo returned HTTP 200 for workshop details and a signed-in pickup estimate at 33.6631382, 73.0417772.

- Backend syntax and 57 tests passed across unit/provider, integration, booking/reminders and team suites. New authenticated GET /jobs and /invoices list routes scope customers before pagination. Swagger now has 145 operations.
- Next production build, TypeScript and both frontend unit checks passed. Lowest tested palette text ratio was 6.05 to 1. Showcase navigation, focus, dialogs, reduced motion and automated accessibility sampling passed at 360, 768 and 1280 CSS pixels. The application suite checked horizontal overflow for 36 role/view combinations at all three widths, keyboard focus on home, 401 and 403 responses and database persistence. This is sampled coverage. No full screen-reader or cross-browser certification.
- NFR 01, 05, 07 and 10 still need production performance, uptime and large-dataset evidence. Earlier backend local read performance does not establish deployment performance. Selection controls follow successive 100-record pages. Regular lists support paging. Very large selection lists may need server search.
- NFR 02–04, 08, 09 and 13 have local session, permission, database, API and audit evidence. HTTPS, operations review and exhaustive security and audit validation remain open. NFR 06 has the responsive checks above.
- NFR 11, 12 and 14 remain partial. Workshop location and operating hours supplied. Authorized Google credentials and live acceptance remain outstanding. No billing enabled. Prices use PKR and workshop times use Asia/Karachi. Full localization, generative quality and deployed acceptance remain open. Calling remains disabled and untested.
- This branch awaits review. Local review packaging is separate from publication. See [the presentation guide](../FULL_STACK.md) for a local five-role demo with separate cookies and a separate database.
