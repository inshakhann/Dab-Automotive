# DAB Automotive · Shared design foundation

## Supplied
Use a dark obsidian and racing-yellow interface. Sidebar #141419 at 260px, glass navigation 72px, max width 1440px, 8px layout grid, card padding 24px or 16px mobile, 24px grid gaps. Shimmer #1E1E26 to #272732. Avatar 40 or 48px, active ring 2px. Media 16:9 or 4:3. Page entrance 250ms from 8px below. Use Plus Jakarta Sans, Inter and JetBrains Mono. No SOS, SSO, biometric controls or role impersonation.

## Approved visual direction
No existing frontend dependency manifest. Start an isolated Next App Router TypeScript workspace with current stable React, Tailwind 4 CSS-first configuration, Lucide and Framer Motion. Use Next local fonts with packaged WOFF2 files. No backend dependency changes.

| Token | Value |
|---|---|
| canvas / panel / raised / hover | #0B0B10 / #141419 / #1E1E26 / #272732 |
| accent / light / pressed / ink | #FFD426 / #FFE471 / #EABA00 / #101014 |
| primary / secondary / muted | #F8F8FB / #C9CAD4 / #A3A5B5 |
| divider / control | #353540 / #77798A |
| success / danger / warning / info | #57E6A5 / #FF8791 / #FFB762 / #89C5FF |
| glass / overlay | panel 94% with 16px blur / canvas 90% |
| focus / glow | 2px accent outline with 4px offset / 24px accent at 20% |

Cards 16px radius, controls 12px, rail collapsed 80px. Desktop sidebar at 1024px, compact navigation below. Use 44px minimum control targets.

## Named type · size/line height in px, weight
- Jakarta hero 56/64 800 (mobile 36/44), H1 40/48 800 (mobile 32/40), H2 32/40 700, H3 24/32 700, H4 20/28 700, KPI 32/40 800.
- Inter body large 18/28 400, body 16/24 400, small 14/20 400, caption 12/16 500, nav and inline links 14/20 600, footer heading 14/20 700, footer link 14/20 400, label 14/20 600, input 16/24 400, table head 12/16 700, cell 14/20 400, button 14/20 700.
- JetBrains Mono job ID, SKU and plate 14/20 500, OTP 24/32 700.

## Interaction contract
Primary uses ink on accent, outline uses control border, ghost and square icon use neutral text, danger and approve use ink on semantic fills. Hover lightens fills or raises surfaces, active darkens or depresses, focus uses yellow-border, disabled is muted on raised without hover. Loading prevents repeated action. Separate toggle uses aria-pressed and selected accent. Separate slide confirmation uses drag to 90% or keyboard/click then explicit confirmation, with Escape cancellation. Dialogs trap focus, close on Escape and restore focus. Reduced motion removes nonessential animation.

Public and customer shell with verified account context pill. Staff can switch between public view and their own workspace. No role selection. Authenticated navigation derives from GET /api/users/me. No authenticated data in sample UI. Standalone component preview uses labeled fixtures only. No fake map, counters, service connectivity or completed actions.

## Proposed screen inventory and reuse
The numbers are planning identifiers, not implemented pages. All inherit typography, controls, feedback, focus and motion. Multiple roles may share an authorized screen.

| IDs and destinations | Shared elements |
|---|---|
| 01 Home, 02 Packages, 03 Store, 04 Product | Public shell, media, chips, vehicle cutout, grid skeleton |
| 05 Sign in, 06 Register, 07 Password reset | Public shell, labels, inputs, OTP, action |
| 08 Customer dashboard, 09 Vehicles, 10 History | Customer shell, avatar, KPI, vehicle, table |
| 11 Booking, 12 Pickup, 13 My bookings, 14 Tracking | Customer shell, confirmation, map styling, status, photos |
| 15 Invoices, 16 Cart, 17 Checkout, 18 Orders | Customer shell, codes, table, confirmation |
| 19 Reviews, 20 Assistant, 21 Profile, 22 Notifications | Authorized shell, avatar, dialog, states |
| 23 Mechanic dashboard, 24 Job card, 25 Attendance | Staff shell, status, photo, job ID, action |
| 26 Inventory dashboard, 27 Stock and requisitions, 28 Store operations | Staff shell, table, SKU, toggle, approve |
| 29 Management dashboard, 30 Administration | Staff shell, KPI, search, tables, role-scoped settings and reports |

Sources include Deliverable 1 p18, Deliverable 2 pp7–12, 34, 57 and 69–71 and backend/docs/openapi.json. The palette and type scale above were proposed to fill gaps in the supplied material. The visual direction was approved. The screen grouping remains a planning aid.
