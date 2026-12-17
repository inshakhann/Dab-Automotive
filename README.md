# Dab Automotive — integrated team backend

Start with [START_HERE.md](START_HERE.md) and the [Deliverable 2 checklist](backend/docs/DELIVERABLE_2.md).

Before starting this release, apply migrations through 020 with `npm run migrate` from `backend`. Keep `GENERAL_AI_QUALITY_APPROVED=false` and `VOICE_CALL_ENABLED=false`. The general assistant failed the [local model evaluation](backend/docs/GENERAL_EVALUATION.md). Deterministic booking remains independent. See the [live verification report](backend/docs/LIVE_VERIFICATION.md) for results and limits.

| Team source | Integrated functionality |
| --- | --- |
| Insha | Authentication, OTP reset, RBAC, account/staff management, audit, settings, expenses and financial reports |
| Talha | Customer profiles, vehicles/history, services/packages/bays, bookings, pickups and booking reminders |
| Sana | Workers, attendance, job cards, inspections/photos, authenticated live tracking, invoices/PDF and payments |
| Roman | Parts/stock/requisitions ported to PostgreSQL; missing product, cart, checkout, order and manual payment APIs implemented |
| Aniqa | Verified reviews, sentiment adapter, translation cache, conversations, booking confirmation, maintenance reminders, notifications and customer dashboard |

One Express server, one PostgreSQL database and one Swagger page: `/api/docs`. Database migrations include the schema and reporting views. There is no frontend in this deliverable.

Read `backend/docs/VERIFICATION.md` for test results and limits, `backend/docs/TEAM_INTEGRATION.md` for source reconciliation, and `backend/docs/EXTERNAL_SERVICES.md` for optional providers. No private environment file, dependency directory, WhatsApp session, model weights or production database dump is included.
