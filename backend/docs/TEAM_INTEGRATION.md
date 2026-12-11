# Integration notes and source provenance

The seven supplied ZIP snapshots were used: Insha admin-finance, user-roles and account-status; Talha customer-booking; Sana workforce; Roman inventory-ecommerce; Aniqa AI-reviews. Latest Insha admin-finance is the authentication/admin foundation; older Insha branches were compared rather than copied over newer implementations.

## Reconciled differences

- Shared authentication and permission middleware retained. Separate role middleware handles workforce/store role checks; role names are not passed as permission names.
- Talha modules mounted alongside Insha routes. Catalogue writes protected; customer ownership preserved. Booking changes serialize bay selection to prevent concurrent double-booking. Staff booking list/confirmation and pickup status routes added.
- Sana's job/vehicle/booking columns aligned to Talha's PostgreSQL schema. Job completion, invoice generation and booking closure share a transaction. Issued part prices are captured. Payments reject overpayment; premature invoices are blocked. Customer PDFs/photos/socket rooms require ownership. Revoked sessions are checked before private socket broadcasts.
- Roman's supplied snapshot contained only eight files and used SQLite. Its parts, inventory, transaction ledger and requisition concepts were implemented in shared PostgreSQL. Added missing catalogue, compatibility, cart, checkout, order transitions, manual payment/refund and inventory dashboard APIs. Checkout locks stock and reserves it; dispatch consumes it and cancellation releases it. Idempotency keys prevent duplicate orders on retry.
- Aniqa's two incompatible conversation schemas were consolidated. The maintenance reminder table now matches its code. Reviews require a customer's completed booking or delivered product order. Missing BERT responses remain unanalysed. Customer dashboard joins use real tables. Chat drafts do not create reservations; explicit `/agents/conversations/{id}/book` confirmation does, atomically and idempotently.
- One startup path mounts Socket.IO and optional scheduling. One OpenAPI document covers the core API. Workforce route aliases remain for compatibility.

## Database and migration policy

Use a fresh `dab_automotive_integration` database for initial setup. Original Insha migrations 001–006 and Talha migration filenames are preserved because applied migrations are tracked by full filename. Several numeric prefixes match, but filenames differ and dependency order was tested. Workforce migrations follow as 012–013; Aniqa schema as 014; shared repairs 015; inventory/store 016; real reporting views 017.

Fresh installation, migration rerun and upgrade from the older Insha 001–005 schema are tested. Arbitrary databases already containing standalone Sana/Aniqa/Roman schemas require a separate data-conversion plan; do not point this migration runner at those databases without a backup and schema comparison. No existing user data has been imported or deleted here.

Reporting views `insha_workshop_revenue`, `insha_store_revenue`, `insha_workshop_jobs`, `insha_workshop_bays`, `insha_store_orders` and `insha_review_sentiment` are connected to actual integrated tables. Revenue means received workshop/store payments, net of recorded store refunds; profit/loss subtracts recorded expenses. It is a cash-basis management report, not an accounting ledger or automatic cost-of-goods calculation. Report date boundaries are UTC. Legacy workforce timestamps are interpreted in Asia/Karachi.

## Scope boundaries

The deliverable is backend + database migrations. Real SMTP, WhatsApp QR pairing, paid voice calls, Llama inference and BERT model downloads require the team's own configuration and separate live validation. Pickup distance is a straight-line estimate, not a road-route quote. Payments are manually recorded receipts/refunds, not an online payment gateway. Store shipping/tax default to zero. Returns after dispatch and partial store refunds are not implemented in this release. These limits are documented rather than represented as working external integrations.
