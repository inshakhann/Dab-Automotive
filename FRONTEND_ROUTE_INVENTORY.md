# Dab-Automotive Frontend Route Inventory

## Scope and routing model

The frontend is a Next.js App Router application. Business screens are not
individual filesystem routes: they are 36 role-gated `view` values rendered at
`/?view=<key>` by `app/application.tsx`. Supported detail screens generally use
the same view with an `&id=<id>` query parameter. A requested view that is not
allowed for the current role falls back to sign-in for guests or that role's
default workspace view.

Counts are separated because page URLs, route handlers, and query-driven views
are different things:

- 3 filesystem page URLs: `/`, `/design`, and `/workspace` (`/workspace`
  redirects to `/`).
- 3 filesystem route-handler patterns: `/health`, `/api/[...route]`, and
  `/events/[job]`.
- 36 in-application view keys on `/`.
- Next.js also supplies its implicit not-found handling; there is no
  application-specific `not-found.tsx`.

No separate Pages Router or additional `page.tsx` files were found.

## Filesystem route inventory

| Route | File | Kind and current behavior |
|---|---|---|
| `/` | `app/page.tsx` | Server page reads the current session and passes `view` and `id` query values to the role-aware `Application`. |
| `/design` | `app/design/page.tsx` → `app/showcase.tsx` | Component showcase with labeled fixture content and a demo-only navigation role selector; not a production account or dashboard. |
| `/workspace` | `app/workspace/page.tsx` | Redirects to `/`; not a separate workspace screen. |
| `/health` | `app/health/route.ts` | Health/status handler, not a UI page. |
| `/api/[...route]` | `app/api/[...route]/route.ts` | Same-origin backend proxy route handler, not a UI page. |
| `/events/[job]` | `app/events/[job]/route.ts` | Authenticated job event/SSE bridge, not a UI page. |
| `/icon.svg` | `app/icon.svg` | Next.js app icon metadata asset; not a UI page or business route. |

`app/api/[...route]/route.ts.backup` is a backup-suffixed file, not a Next.js
route handler. The UI page and route-handler conventions above were checked
against the installed Next.js App Router documentation.

## All 36 in-application destinations

Every entry below is a query destination at `/`; it is not an independent
pathname. `StaffShell` is used for staff views except `home` and `services`,
which use the public shell. Public/customer views use `PublicShell`. The shared
shell and global styling are defined by `components/shells.tsx`,
`app/layout.css`, `app/application.css`, `app/motion.css`, and `app/theme.css`.

| Destination | Actual route | Page/component file | Existing functionality and baseline status |
|---|---|---|---|
| Home | `/?view=home` | `app/application.tsx`, `app/workshop-history.tsx`, `app/workshop-info.tsx` | Public landing hero, workshop capacity, workshop information, and role-aware links; existing. |
| Services | `/?view=services` | `app/talha-workshop.tsx` | Service and package catalogue; owners also manage services, packages, and bays; existing. |
| Sign in / account entry | `/?view=login` | `app/application.tsx` | Login, registration, forgot-password, and reset-password modes inside one screen; existing. |
| Sign out | `/?view=logout` | `app/application.tsx` | Authenticated sign-out action; existing. |
| Profile | `/?view=profile` | `app/customer-profile.tsx` | User profile and customer garage-profile setup/editing; existing. |
| Notifications | `/?view=notifications` | `app/application.tsx` | Notification list, polling, mark-read, mark-all-read, and delete actions; existing. |
| Customer dashboard / garage | `/?view=garage` | `app/application.tsx`, `app/overview.tsx` | Customer dashboard KPIs and feeds for vehicles, bookings, repairs, orders, reminders, and notifications; existing. |
| Vehicles | `/?view=vehicles` | `app/workshop.tsx` | Vehicle list, customer add/edit/remove controls, and maintenance-history links; existing. |
| Vehicle history | `/?view=vehicles&id=<vehicleId>` | `app/workshop.tsx`, `app/workshop-history.tsx` | Vehicle maintenance history and completed-job corrections; not a separate vehicle-detail route. |
| Book a service | `/?view=book` | `app/talha-workshop.tsx` | Existing vehicle/package selection, available appointment slots, booking, and rescheduling flow. |
| Customer bookings | `/?view=myBookings` | `app/workshop.tsx` | Customer booking list, rescheduling/cancellation, pickup request entry, review links, and repair links; existing. |
| Booking management | `/?view=bookings` | `app/workshop.tsx` | Owner/admin booking list, confirmation, rescheduling/cancellation, and job creation; existing. |
| Assigned bookings | `/?view=schedule` | `app/workshop.tsx` | Mechanic's assigned bookings; existing. |
| Pickups | `/?view=pickups` | `app/workshop.tsx`, `app/talha-workshop.tsx` | Customer pickup request from a booking and owner pickup-status update; existing. |
| Repair tracking / job cards | `/?view=jobs` | `app/workshop.tsx`, `app/workshop-history.tsx` | Role-aware job queue; customers see repair tracking, owner/mechanic receive workflow controls; existing. |
| Job detail | `/?view=jobs&id=<jobId>` | `app/workshop.tsx`, `app/workshop-history.tsx` | Progress, live updates, photos, corrections, owner assignment, mechanic inspection, parts request, and permitted status changes; existing. |
| Mechanic assigned jobs | `/?view=assigned` | `app/workshop.tsx`, `app/workshop-history.tsx` | Assigned job queue and job detail using `&id=`; existing. |
| Mechanic dashboard / shift | `/?view=shift` | `app/workshop.tsx`, `app/overview.tsx` | Mechanic dashboard, active jobs, requisitions, notifications, and attendance summary; existing. |
| Attendance | `/?view=attendance` | `app/workshop.tsx`, `app/workshop-history.tsx` | Check-in/check-out controls and attendance records; existing. |
| Workforce | `/?view=workforce` | `app/workshop.tsx`, `app/workshop-history.tsx` | Worker list, history tabs, and owner worker create/edit/remove controls; existing. |
| Parts requisitions | `/?view=requests` | `app/store.tsx` | Mechanic request/cancel flow and store-manager approval/rejection; existing. |
| Inventory dashboard | `/?view=stock` | `app/store.tsx`, `app/overview.tsx` | Stock KPIs, low-stock items, recent movements, requests, and orders; existing. |
| Inventory / parts | `/?view=inventory` | `app/store.tsx` | Parts catalogue and manager create/edit/archive/move-stock controls; existing. |
| Stock movements | `/?view=transactions` | `app/store.tsx` | Inventory transaction list; existing. |
| Parts store / product catalogue | `/?view=store` | `app/store.tsx` | Product catalogue, search/filter, vehicle compatibility, and store-manager product/category management; existing. |
| Product detail | `/?view=store&id=<productId>` | `app/store.tsx` | Product detail, compatibility, translation, and customer cart quantity control; existing. |
| Cart / checkout | `/?view=cart` | `app/store.tsx` | Cart quantity/removal, delivery and payment-method selection, and order placement; existing. |
| Customer orders | `/?view=myOrders` | `app/store.tsx` | Customer order list and `&id=` order detail, status/payment display, cancellation, and reviews; existing. |
| Store-manager orders | `/?view=orders` | `app/store.tsx` | Order list/detail, fulfillment status, and recording of already-made payment/refund; existing. |
| Invoices | `/?view=invoices` | `app/workshop.tsx` | Invoice list and `&id=` detail/PDF; owner can record workshop payments already received; existing. |
| Reviews | `/?view=reviews` | `app/community.tsx` | Customer review entry points; staff insights and filters; owner/store-manager moderation; existing. |
| Assistant | `/?view=assistant` | `app/community.tsx` | Existing conversation and booking-assistant flows, with customer conversation history. |
| Reminders | `/?view=reminders` | `app/community.tsx` | Create/list/delete customer reminders; existing. |
| Accounts / user management | `/?view=accounts` | `app/office.tsx` | User list, staff-request decisions, account and role management, and account creation for authorized staff; existing. |
| Audit log | `/?view=audit` | `app/office.tsx` | Paginated and filterable audit-log list; existing. |
| Settings | `/?view=settings` | `app/office.tsx` | Authorized settings view; provider secrets are shown as configured/hidden and editable values retain existing safeguards; existing. |
| Expenses | `/?view=expenses` | `app/office.tsx` | Expense list/filter and owner create/edit/delete controls; existing. |
| Admin/owner dashboard | `/?view=dashboard` | `app/office.tsx`, `app/overview.tsx` | Date-filtered dashboard and finance view; existing. |
| Reports | `/?view=reports` | `app/office.tsx`, `app/overview.tsx` | Date-filtered profit/loss reporting; existing. |

The 36 count is the distinct navigation destination set declared in
`lib/navigation.ts`. Specially allowed `pickups` and `transactions` are included
in that set and use the same role checks in `app/application.tsx`.

## Per-view redesign checklist

Each key below is an actual destination from `lib/navigation.ts`. Every listed
rendering branch received an individual presentation refinement; shared CSS
alone is not counted. `&id=` detail states were also checked where supported.
The local Playwright fixture exercised all 36 keys at 360, 768, and 1280 px,
with role-matched synthetic sessions and API responses. No route or workflow
was created for a missing backend feature.

- [x] `logout` — `app/application.tsx`; branded sign-out panel, existing action retained; customer fixture.
- [x] `reminders` — `app/community.tsx`; reminder composer and record layout; customer fixture.
- [x] `assistant` — `app/community.tsx`; separated conversation turns, history and booking note; customer fixture.
- [x] `pickups` — `app/workshop.tsx`, `app/talha-workshop.tsx`; request/map and status-record panels; owner fixture.
- [x] `transactions` — `app/store.tsx`; movement record layout; owner fixture.
- [x] `home` — `app/application.tsx`, `app/workshop-history.tsx`, `app/workshop-info.tsx`; feature cards, capacity and support panels; guest fixture.
- [x] `services` — `app/talha-workshop.tsx`; grouped catalogue sections, service cards and editor presentation; guest fixture.
- [x] `store` — `app/store.tsx`; product grid, product detail and filter presentation; guest fixture.
- [x] `login` — `app/application.tsx`; branded auth panel and grouped mode controls; login, registration, forgot and reset modes checked.
- [x] `profile` — `app/customer-profile.tsx`; responsive user and garage profile sections; customer fixture.
- [x] `notifications` — `app/application.tsx`; current unread count summary and unread record emphasis; customer fixture.
- [x] `garage` — `app/application.tsx`, `app/overview.tsx`; garage shortcuts, metric groups and dashboard feeds; customer fixture.
- [x] `book` — `app/talha-workshop.tsx`; two-step progress, selection and availability panels; customer fixture.
- [x] `myBookings` — `app/workshop.tsx`; status-aware booking records and action toolbar; customer fixture.
- [x] `cart` — `app/store.tsx`; cart lines and checkout summary separated; customer fixture.
- [x] `myOrders` — `app/store.tsx`; order list and detail status presentation; customer fixture.
- [x] `vehicles` — `app/workshop.tsx`; create panel, vehicle cards and history state; customer fixture.
- [x] `dashboard` — `app/office.tsx`, `app/overview.tsx`; finance filters, metric and source groups; owner fixture.
- [x] `jobs` — `app/workshop.tsx`, `app/workshop-history.tsx`; queue, progress, detail and owner workspace; owner fixture.
- [x] `bookings` — `app/workshop.tsx`; management records and action grouping; owner fixture.
- [x] `workforce` — `app/workshop.tsx`, `app/workshop-history.tsx`; worker records, history tabs and create panel; owner fixture.
- [x] `inventory` — `app/store.tsx`; parts records, low-stock state and manager tools; owner fixture.
- [x] `orders` — `app/store.tsx`; fulfillment and order-detail layout; owner fixture.
- [x] `invoices` — `app/workshop.tsx`; invoice list and detail/payment panel; owner fixture.
- [x] `reports` — `app/office.tsx`, `app/overview.tsx`; date-filter panel and financial report groups; owner fixture.
- [x] `settings` — `app/office.tsx`; responsive settings grid while keeping secret values hidden; administrator fixture.
- [x] `audit` — `app/office.tsx`; paginated filter and audit-record layout; administrator fixture.
- [x] `accounts` — `app/office.tsx`; account records and account-creation panel; owner fixture.
- [x] `shift` — `app/workshop.tsx`, `app/overview.tsx`; mechanic metrics, shift feeds and attendance summary; mechanic fixture.
- [x] `assigned` — `app/workshop.tsx`, `app/workshop-history.tsx`; mechanic job queue and job detail; mechanic fixture.
- [x] `schedule` — `app/workshop.tsx`; assigned-booking list and responsive schedule grid; mechanic fixture.
- [x] `attendance` — `app/workshop.tsx`, `app/workshop-history.tsx`; check-in/out action bar and attendance records; mechanic fixture.
- [x] `requests` — `app/store.tsx`; requisition records and role-specific controls; mechanic fixture.
- [x] `stock` — `app/store.tsx`, `app/overview.tsx`; inventory metrics, reorder and movement feeds; store-manager fixture.
- [x] `reviews` — `app/community.tsx`; review cards, insights and entry panels; customer fixture.
- [x] `expenses` — `app/office.tsx`; expense entry, filter and record layout; owner fixture.

The fixture also exercised seven supported detail states (vehicle history,
owner/mechanic job detail, invoice, product, customer order, and store-manager
order), the booking time-availability selection without submitting a booking,
and all four auth presentation modes without submitting credentials.

## Requested-section coverage and gaps

The mapping below separates existing integrated functionality from independent
screens that do not exist. Repeated concepts for customer, staff, owner, and
administrator resolve to the same role-gated view unless otherwise noted.

### Public website

| Requested section | Existing route | Page file | Status |
|---|---|---|---|
| Homepage | `/?view=home` | `app/application.tsx` | Existing landing screen. |
| About | — | — | No dedicated route or About page found. Home/catalogue include workshop information, but that is not a standalone About screen. |
| Services | `/?view=services` | `app/talha-workshop.tsx` | Existing catalogue. |
| Service details | `/?view=services` | `app/talha-workshop.tsx` | Service cards are shown in the catalogue; no service-ID detail screen is implemented. |
| Service packages | `/?view=services` | `app/talha-workshop.tsx` | Packages are listed with booking links; no separate packages pathname. |
| Package details | `/?view=services` | `app/talha-workshop.tsx` | Package summary is in the list; no package-ID detail screen. |
| Contact | — | — | No dedicated contact route/form found; workshop information is embedded on existing screens. |
| Login | `/?view=login` | `app/application.tsx` | Existing mode in the shared auth screen. |
| Register | `/?view=login` | `app/application.tsx` | Existing mode in the shared auth screen; not a separate URL. |
| Forgot password | `/?view=login` | `app/application.tsx` | Existing mode in the shared auth screen; not directly URL-addressable. |
| Reset password | `/?view=login` | `app/application.tsx` | Existing mode in the shared auth screen; not directly URL-addressable. |

### Customer portal

| Requested section | Existing route | Page file | Status |
|---|---|---|---|
| Customer dashboard | `/?view=garage` | `app/application.tsx`, `app/overview.tsx` | Existing. |
| Customer profile / edit profile / account settings | `/?view=profile` | `app/customer-profile.tsx` | Profile and customer garage profile are integrated; no separate account-settings page. |
| My vehicles / add vehicle / edit vehicle | `/?view=vehicles` | `app/workshop.tsx` | Existing list and inline customer add/edit/remove controls. |
| Vehicle details | `/?view=vehicles&id=<vehicleId>` | `app/workshop.tsx` | The ID view shows maintenance history; no separate vehicle detail-only screen. |
| Vehicle service history | `/?view=vehicles&id=<vehicleId>` | `app/workshop.tsx`, `app/workshop-history.tsx` | Existing. |
| Service bookings / booking history | `/?view=myBookings` | `app/workshop.tsx` | Existing customer list. |
| Book a service | `/?view=book` | `app/talha-workshop.tsx` | Existing. |
| Booking details | `/?view=myBookings` | `app/workshop.tsx` | Booking information/actions are rendered inline in the list; no booking-ID detail view. |
| Booking status tracking | `/?view=jobs&id=<jobId>` | `app/workshop.tsx`, `app/workshop-history.tsx` | Repair progress exists after a job is linked; no standalone booking-tracking page. |
| Pickup requests | `/?view=myBookings` and `/?view=pickups` | `app/workshop.tsx`, `app/talha-workshop.tsx` | Request from an eligible booking; list/status view is shared. |
| My orders / order history | `/?view=myOrders` | `app/store.tsx` | Existing list and order detail using `&id=`. |
| Product catalogue / product details | `/?view=store` and `/?view=store&id=<productId>` | `app/store.tsx` | Existing. |
| Shopping cart / checkout | `/?view=cart` | `app/store.tsx` | Existing integrated flow. |
| Invoices / invoice details | `/?view=invoices` and `/?view=invoices&id=<invoiceId>` | `app/workshop.tsx` | Existing list/detail and PDF action. |
| Payments / payment history | `/?view=invoices` or `/?view=myOrders` | `app/workshop.tsx`, `app/store.tsx` | Payment state is displayed with invoice/order records; no standalone customer payment-history view. |
| Reviews | `/?view=reviews` | `app/community.tsx` | Existing review entry points and list. |
| Notifications | `/?view=notifications` | `app/application.tsx`, `components/shells.tsx` | Existing notification center and staff header preview. |
| Reminders | `/?view=reminders` | `app/community.tsx` | Existing. |

### Workshop and staff portal

| Requested section | Existing route | Page file | Status |
|---|---|---|---|
| Workshop dashboard | `/?view=dashboard` | `app/office.tsx`, `app/overview.tsx` | Owner/admin dashboard; there is no separate route named Workshop dashboard. |
| Staff dashboard | `/?view=shift` or `/?view=stock` | `app/workshop.tsx`, `app/store.tsx`, `app/overview.tsx` | Mechanic and store-manager dashboards exist under role-specific keys. |
| Job cards / job detail | `/?view=jobs` and `/?view=jobs&id=<jobId>` | `app/workshop.tsx` | Existing. |
| Job assignment | `/?view=jobs&id=<jobId>` | `app/workshop.tsx` | Owner assignment controls are part of job detail. |
| Job progress tracking | `/?view=jobs&id=<jobId>` | `app/workshop.tsx`, `app/workshop-history.tsx` | Existing progress and live-update UI. |
| Vehicle inspections / inspection detail | `/?view=jobs&id=<jobId>` | `app/workshop.tsx` | Mechanic inspection entry is integrated into the job detail; no separate inspection page/detail route. |
| Workers management / worker detail | `/?view=workforce` | `app/workshop.tsx`, `app/workshop-history.tsx` | Worker management and history are inline; no separate worker-detail pathname. |
| Workshop bays | `/?view=services` | `app/talha-workshop.tsx` | Owner can manage bays in the catalogue; public capacity is on Home. |
| Service scheduling | `/?view=book` or `/?view=schedule` | `app/talha-workshop.tsx`, `app/workshop.tsx` | Customer booking and mechanic assigned-booking views exist; no separate owner scheduling calendar. |
| Booking management | `/?view=bookings` | `app/workshop.tsx` | Existing owner/admin management view. |
| Parts requisitions / requisition detail | `/?view=requests` | `app/store.tsx` | Existing list and inline decision/cancel controls; no requisition-ID detail page. |
| Inventory dashboard | `/?view=stock` | `app/store.tsx`, `app/overview.tsx` | Existing. |
| Inventory management / parts catalogue | `/?view=inventory` | `app/store.tsx` | Existing parts list and store-manager stock controls. |
| Product catalogue / product management | `/?view=store` | `app/store.tsx` | Store-manager category/product management is integrated into the catalogue. |
| Orders management | `/?view=orders` | `app/store.tsx` | Existing store-manager order list/detail. |
| Pickup management | `/?view=pickups` | `app/workshop.tsx` | Existing list; owner can update pickup status. |
| Reports and analytics | `/?view=reports` | `app/office.tsx`, `app/overview.tsx` | Existing date-filtered profit/loss report; no separate analytics suite found. |

### Admin and owner portal

| Requested section | Existing route | Page file | Status |
|---|---|---|---|
| Admin dashboard / owner dashboard | `/?view=dashboard` | `app/office.tsx`, `app/overview.tsx` | Shared role-checked dashboard. |
| User management / customer management / staff management | `/?view=accounts` | `app/office.tsx` | Existing shared user list and role/status controls. |
| User details / customer details | `/?view=accounts` | `app/office.tsx` | Details and edits are inline per list record; no dedicated detail route. |
| Worker management | `/?view=workforce` | `app/workshop.tsx`, `app/workshop-history.tsx` | Owner worker-management controls exist. |
| Services management / service details | `/?view=services` | `app/talha-workshop.tsx` | Owner can edit catalogue entries; no dedicated service detail route. |
| Packages management | `/?view=services` | `app/talha-workshop.tsx` | Owner can create/edit/remove packages in the catalogue. |
| Inventory management / parts management | `/?view=inventory` | `app/store.tsx` | Parts CRUD/stock controls are available to the store-manager role; the owner/admin do not receive those controls in this view. |
| Product management | `/?view=store` | `app/store.tsx` | Product/category management is available to store managers; no separate product-management page. |
| Booking management | `/?view=bookings` | `app/workshop.tsx` | Existing owner/admin view. |
| Job management | `/?view=jobs` and `/?view=jobs&id=<jobId>` | `app/workshop.tsx` | Existing role-scoped queue/detail. |
| Invoice management / payment recording | `/?view=invoices` and `/?view=invoices&id=<invoiceId>` | `app/workshop.tsx` | Invoice detail exists; owner payment recording is inline. |
| Payment management / payment history | `/?view=orders` or `/?view=invoices` | `app/store.tsx`, `app/workshop.tsx` | Existing order/invoice payment state and authorized record-payment actions; no standalone payment-management/history page. |
| Reports and analytics | `/?view=reports` | `app/office.tsx`, `app/overview.tsx` | Existing profit/loss reporting. |
| Audit logs | `/?view=audit` | `app/office.tsx` | Administrator-only navigation entry in the existing role matrix. |
| Notifications | `/?view=notifications` | `app/application.tsx`, `components/shells.tsx` | Existing shared notification center; no admin-specific notification page. |
| Profile | `/?view=profile` | `app/customer-profile.tsx` | Existing shared profile. |
| Settings | `/?view=settings` | `app/office.tsx` | Existing administrator-only navigation entry. |

## Shared layouts, components, and design system

- `app/layout.tsx` supplies the root layout, local font faces, theme, reduced
  motion rules, and language provider.
- `app/application.tsx` selects the role-allowed query destination and shared
  public/staff shell.
- `components/shells.tsx` implements public/staff navigation, account actions,
  staff search/sidebar, and the staff notification preview.
- `app/ui.tsx`, `components/controls.tsx`, and `components/feedback.tsx` provide
  shared forms, list/read states, actions, dialogs, loading/error feedback, and
  confirmations.
- `components/motion.tsx` and `components/record-table.tsx` provide reusable
  motion, metric, table, and record presentation.
- `app/theme.css` defines the existing dark obsidian/racing-yellow palette and
  typography tokens. It is explicitly out of scope for palette changes.
- `app/application.css`, `app/layout.css`, and `app/motion.css` are the shared
  responsive presentation layers used by the query-driven screens.

## Implementation plan and boundaries

1. Preserve all existing route keys, role checks, API calls, request/response
   shapes, Redux state, authentication, and business behavior.
2. Refine the shared query-page heading and cross-view surface styling so the
   same design treatment reaches all 36 existing destinations.
3. Keep missing standalone pages absent rather than inventing routes or APIs.
   Record the gaps above for owner/product clarification.
4. Validate with the existing frontend typecheck, unit tests, production build,
   responsive/accessibility browser tests, and `git diff --check`.
5. Do not treat the component showcase as proof that every authenticated
   backend-driven route has been individually browser-tested.
