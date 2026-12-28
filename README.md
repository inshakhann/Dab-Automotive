<div align="center">

<img src="docs/images/home.jpg" alt="Dab Automotive home page with the heading Your car, in your hands" width="820">

# Dab Automotive

**One website for a car workshop: bookings, repairs, spare parts, payments and reports.**

[![Backend CI](https://github.com/inshakhann/Dab-Automotive/actions/workflows/backend-ci.yml/badge.svg?branch=main)](https://github.com/inshakhann/Dab-Automotive/actions/workflows/backend-ci.yml)
[![Frontend CI](https://github.com/inshakhann/Dab-Automotive/actions/workflows/frontend-ci.yml/badge.svg?branch=main)](https://github.com/inshakhann/Dab-Automotive/actions/workflows/frontend-ci.yml)

![Next.js 16](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)
![Redux Toolkit](https://img.shields.io/badge/Redux_Toolkit-2-764ABC?logo=redux&logoColor=white)
![TypeScript 5](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS 4](https://img.shields.io/badge/Tailwind_CSS-4-0891B2?logo=tailwindcss&logoColor=white)

![Node.js 22+](https://img.shields.io/badge/Node.js-22+-3C873A?logo=nodedotjs&logoColor=white)
![Express 5](https://img.shields.io/badge/Express-5-444444?logo=express&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-database-4169E1?logo=postgresql&logoColor=white)
![Socket.IO 4](https://img.shields.io/badge/Socket.IO-4-010101?logo=socketdotio&logoColor=white)
![FastAPI, optional](https://img.shields.io/badge/FastAPI-optional-00796B?logo=fastapi&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-images-1D63ED?logo=docker&logoColor=white)

![147 API operations](https://img.shields.io/badge/API_operations-147-B45309)
![50 database tables](https://img.shields.io/badge/database_tables-50-B45309)
![5 user roles](https://img.shields.io/badge/user_roles-5-B45309)

</div>

## Contents

1. [What it does](#what-it-does)
2. [Screenshots](#screenshots)
3. [Who uses it](#who-uses-it)
4. [Features](#features)
5. [How it works](#how-it-works)
6. [Tech stack](#tech-stack)
7. [Folder structure](#folder-structure)
8. [Quick start](#quick-start)
9. [Demo mode](#demo-mode)
10. [Environment variables](#environment-variables)
11. [Database and migrations](#database-and-migrations)
12. [Email, reminders and WhatsApp](#email-reminders-and-whatsapp)
13. [Tests and CI](#tests-and-ci)
14. [Deployment](#deployment)
15. [Security](#security)
16. [Known limits](#known-limits)
17. [Troubleshooting](#troubleshooting)
18. [Team](#team)
19. [More documents](#more-documents)

## What it does

In many workshops, bookings, job notes and parts records live on paper, in phone calls and in people's memory. Bookings clash, parts run out and customers keep calling to ask if the car is ready.

Dab Automotive puts all of that in one place:

- A **customer** books a service, follows the repair live and buys parts.
- The **workshop team** runs the repair from booking to invoice.
- The **owner** sees the money coming in and going out.

Everyone works on the same live data, in English or Urdu.

## Screenshots

All names, number plates and prices below are sample data from the local demo.

| Book a service | Book by chat |
| :---: | :---: |
| <img src="docs/images/book-slot.jpg" alt="Booking form showing an available appointment time" width="420"> | <img src="docs/images/chat-summary.jpg" alt="Booking assistant showing a summary before anything is reserved" width="420"> |
| **Follow the repair live** | **Mechanic's jobs** |
| <img src="docs/images/track-in-repair.jpg" alt="Repair tracker with the In Repair step active" width="420"> | <img src="docs/images/mech-jobs.jpg" alt="Mechanic view listing two assigned job cards" width="420"> |
| **Parts store** | **Profit and loss** |
| <img src="docs/images/store.jpg" alt="Parts store with an oil filter, an air filter and brake pads" width="420"> | <img src="docs/images/reports.jpg" alt="Owner report with revenue, expenses and net result" width="420"> |
| **Home page in Urdu** | |
| <img src="docs/images/home-urdu.jpg" alt="Home page in Urdu with a right-to-left layout" width="420"> | |

## Who uses it

There are five roles. Each one gets its own menu and dashboard, and the backend checks the role again on every protected request.

| Role | Main work |
| --- | --- |
| ![Customer](https://img.shields.io/badge/Customer-1D4ED8) | Save vehicles, book services, ask for a pickup, track repairs, download invoices, buy parts, write reviews |
| ![Mechanic](https://img.shields.io/badge/Mechanic-B45309) | Check in and out, open assigned jobs, record inspections and photos, request parts, move the job forward |
| ![Store manager](https://img.shields.io/badge/Store_manager-047857) | Manage parts, stock and products, approve part requests, process orders, record store payments |
| ![Owner](https://img.shields.io/badge/Owner-6D28D9) | Manage services, packages, workers and bays, create and assign jobs, record workshop payments and expenses, read reports, moderate reviews |
| ![Administrator](https://img.shields.io/badge/Administrator-BE123C) | Manage accounts and roles, change system settings, read the audit log |

Customers can use their account straight after sign-up, or after entering an emailed code when email verification is on. Mechanic and store manager sign-ups wait for approval by the owner or an administrator. Nobody can register as an owner or administrator.

## Features

| Area | What is included |
| --- | --- |
| ![Accounts](https://img.shields.io/badge/Accounts-6D28D9) | Sign-up, login, logout, email verification, password reset by code, roles, staff approval, audit log |
| ![Workshop](https://img.shields.io/badge/Workshop-B45309) | Vehicles and service history, services and packages, free time slots, bays, pickups, job cards, inspections, photos, attendance |
| ![Live tracking](https://img.shields.io/badge/Live_tracking-1D4ED8) | The customer's page updates when the job status changes, without a refresh |
| ![Parts and store](https://img.shields.io/badge/Parts_and_store-047857) | Stock records, low-stock limits, part requests, products matched to a vehicle, cart, checkout, order tracking |
| ![Money](https://img.shields.io/badge/Money-BE123C) | Automatic invoices, PDF download, recorded payments, expenses, profit and loss for any dates |
| ![Assistants](https://img.shields.io/badge/Assistants-0E7490) | Chat booking with a summary before confirming, answers to common questions, reminders |
| ![Reviews](https://img.shields.io/badge/Reviews-7E22CE) | Reviews for completed services and delivered products, moderation, optional sentiment labels |
| ![Languages](https://img.shields.io/badge/Languages-334155) | English and Urdu, with a right-to-left layout for Urdu |

## How it works

### Architecture

```mermaid
flowchart LR
    U["Browser"] -->|"pages and /api calls"| F["Frontend<br/>Next.js, React, Redux"]
    F -->|"REST with login token"| B["Backend<br/>Node.js and Express"]
    B -->|"SQL"| D[("PostgreSQL<br/>50 tables")]
    B -.->|"live job status, Socket.IO"| F
    F -.->|"event stream"| U

    subgraph OPT["Optional services"]
        S["Sentiment service<br/>FastAPI, DistilBERT"]
        M["Email<br/>Brevo or SMTP"]
        W["WhatsApp<br/>QR session"]
        O["S3-compatible<br/>photo storage"]
    end

    B -.-> S
    B -.-> M
    B -.-> W
    B -.-> O

    classDef front fill:#1D4ED8,stroke:#1E3A8A,color:#ffffff
    classDef back fill:#B45309,stroke:#78350F,color:#ffffff
    classDef data fill:#047857,stroke:#064E3B,color:#ffffff
    classDef opt fill:#475569,stroke:#1E293B,color:#ffffff
    class U,F front
    class B back
    class D data
    class S,M,W,O opt
```

The browser only talks to the Next.js server. Next.js keeps the login token in a cookie that page scripts cannot read, then passes requests on to the backend. The core system needs only the frontend, the backend and PostgreSQL.

### From booking to review

```mermaid
flowchart TD
    A["Customer adds a vehicle"] --> B["Picks a package, date and free time"]
    B --> C{"Is a bay free?"}
    C -->|"No"| B
    C -->|"Yes"| D["Booking saved"]
    D --> E["Owner creates a job card<br/>and assigns a mechanic"]
    E --> F["Mechanic inspects the car"]
    F --> G{"Part needed?"}
    G -->|"Yes"| H["Store manager approves<br/>and stock goes down"]
    H --> I["Repair"]
    G -->|"No"| I
    I --> J["Quality check"]
    J --> K["Job completed<br/>and invoice created"]
    K --> L["Owner records the payment"]
    K --> M["Customer leaves a review"]

    classDef customer fill:#1D4ED8,stroke:#1E3A8A,color:#ffffff
    classDef owner fill:#6D28D9,stroke:#4C1D95,color:#ffffff
    classDef mechanic fill:#B45309,stroke:#78350F,color:#ffffff
    classDef store fill:#047857,stroke:#064E3B,color:#ffffff
    classDef system fill:#475569,stroke:#1E293B,color:#ffffff
    class A,B,M customer
    class E,L owner
    class F,I,J mechanic
    class H store
    class C,D,G,K system
```

Blue is the customer, purple the owner, orange the mechanic, green the store manager and grey the system.

**Why two people cannot take the last slot:** each booking runs in a database transaction that first takes a lock. The second request waits, checks again and is told that no bay is available.

### What happens to one request

```mermaid
flowchart TD
    R["Request"] --> A{"Logged in?"}
    A -->|"No: 401"| X["Error reply"]
    A -->|"Yes"| P{"Role allowed?"}
    P -->|"No: 403"| X
    P -->|"Yes"| V{"Data valid?"}
    V -->|"No: 400"| X
    V -->|"Yes"| C["Controller"]
    C --> S["Service<br/>business rules"]
    S --> Q["Repository<br/>SQL queries"]
    Q --> D[("PostgreSQL")]

    classDef check fill:#B45309,stroke:#78350F,color:#ffffff
    classDef code fill:#1D4ED8,stroke:#1E3A8A,color:#ffffff
    classDef data fill:#047857,stroke:#064E3B,color:#ffffff
    classDef bad fill:#BE123C,stroke:#881337,color:#ffffff
    class A,P,V check
    class R,C,S,Q code
    class D data
    class X bad
```

Most features in `backend/src/modules` follow this path. A few smaller ones, such as the store and inventory, run their queries inside the service file. Public pages such as the service list skip the login check.

### Job status

```mermaid
stateDiagram-v2
    state "Awaiting Parts" as AwaitingParts
    state "In-Repair" as InRepair
    state "Quality-Check" as QualityCheck

    [*] --> Pending
    Pending --> Assigned
    Pending --> Inspection
    Assigned --> Inspection
    Inspection --> AwaitingParts
    Inspection --> InRepair
    AwaitingParts --> InRepair
    InRepair --> QualityCheck
    QualityCheck --> InRepair: needs more work
    QualityCheck --> Completed
    Completed --> [*]
```

A job can also be cancelled at any step before it is completed. Any other jump is refused. Completing a job creates its invoice in the same transaction: package price, issued parts and any pickup fee.

| Status in the system | What the customer sees |
| --- | --- |
| Pending, Assigned | ![Received](https://img.shields.io/badge/Received-475569) |
| Inspection | ![Inspection](https://img.shields.io/badge/Inspection-1D4ED8) |
| In-Repair | ![In Repair](https://img.shields.io/badge/In_Repair-B45309) |
| Quality-Check | ![Quality Check](https://img.shields.io/badge/Quality_Check-6D28D9) |
| Completed | ![Ready](https://img.shields.io/badge/Ready-047857) |

Store orders have their own path: **Placed → Packed → Dispatched → Delivered**. An order can be cancelled until it is dispatched.

### Codes and reminders

**Email codes** are used to confirm a new email address and to reset a password.

```mermaid
flowchart TD
    A["Sign-up or forgotten password"] --> B["Create a 6-digit code,<br/>store only its hash"]
    B --> C["Send by email"]
    C --> D{"Correct within<br/>10 minutes and 5 tries?"}
    D -->|"Yes"| E["Email confirmed<br/>or password changed"]
    D -->|"No"| F["Ask for a new code"]
    F --> B

    classDef step fill:#1D4ED8,stroke:#1E3A8A,color:#ffffff
    classDef ask fill:#B45309,stroke:#78350F,color:#ffffff
    classDef good fill:#047857,stroke:#064E3B,color:#ffffff
    classDef off fill:#475569,stroke:#1E293B,color:#ffffff
    class A,B,C step
    class D ask
    class E good
    class F off
```

**Booking reminders** are planned 24 hours and 2 hours before the appointment, but are sent only when they are switched on.

```mermaid
flowchart TD
    G["Booking saved"] --> H["Plan the 24-hour<br/>and 2-hour reminders"]
    H --> I{"Reminders on?<br/>server and admin setting"}
    I -->|"No"| J["Nothing is sent"]
    I -->|"Yes"| K["Scheduler finds<br/>due reminders"]
    K --> M["Email, if set up"]
    K --> N["WhatsApp, if set up"]
    K --> L["In-app notification"]

    classDef step fill:#1D4ED8,stroke:#1E3A8A,color:#ffffff
    classDef ask fill:#B45309,stroke:#78350F,color:#ffffff
    classDef good fill:#047857,stroke:#064E3B,color:#ffffff
    classDef off fill:#475569,stroke:#1E293B,color:#ffffff
    class G,H,K step
    class I ask
    class L,M,N good
    class J off
```

## Tech stack

| Layer | Tools |
| --- | --- |
| Frontend | Next.js 16, React 19, TypeScript, Redux Toolkit, Tailwind CSS 4, Framer Motion |
| Backend | Node.js 22 or newer, Express 5, express-validator, Helmet, Multer, PDFKit |
| Database | PostgreSQL through `pg`; Neon when hosted |
| Login | bcrypt and JSON Web Tokens |
| Live updates | Socket.IO between the servers, an event stream to the browser |
| Email | Nodemailer (SMTP) or the Brevo HTTPS API |
| Sentiment (optional) | Python 3.11, FastAPI, Transformers, DistilBERT |
| API documents | OpenAPI and Swagger UI |
| Delivery | Docker, GitHub Actions, Docker Hub |

## Folder structure

```text
Dab-Automotive/
├── .github/workflows/      CI, Docker publish and database migration
├── backend/
│   ├── database/           Migration runner, migrations and seed scripts
│   ├── docs/               API contract, test reports and setup notes
│   ├── src/
│   │   ├── modules/        One folder per feature: auth, bookings, store...
│   │   ├── middleware/     Login, role, validation and upload checks
│   │   ├── integrations/   Email, WhatsApp, storage, sentiment, Socket.IO
│   │   ├── common/         Shared helpers
│   │   └── config/         Database, token and encryption setup
│   ├── test/ and tests/    Automated tests
│   └── dab-adb-voice-agent/  Separate phone-call experiment, off by default
├── frontend/
│   ├── app/                Pages, API proxy and live event route
│   ├── components/         Shared interface parts
│   ├── lib/                Store, session, navigation and Urdu text
│   └── tests/              Frontend tests and the demo runner
├── sentiment-service/      Optional FastAPI review classifier
└── docs/images/            Screenshots used in this file
```

## Quick start

You need **Node.js 22 or newer**, **npm** and a running **PostgreSQL** server. The `btree_gist` extension must be available; it comes with standard PostgreSQL installers.

**1. Get the code and prepare the backend**

```bash
git clone https://github.com/inshakhann/Dab-Automotive.git
cd Dab-Automotive/backend
npm ci --omit=optional
npm run setup:local
```

`setup:local` creates `backend/.env` and fills in random secrets. It keeps any values you already have.

**2. Create a database**

Create an empty database named `dab_automotive_integration`. Then open `backend/.env` and set `PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER` and `PGPASSWORD`.

**3. Create the tables and the first owner**

Fill in the four `BOOTSTRAP_OWNER_...` values in `backend/.env`. The password needs at least 12 characters.

```bash
npm run migrate
npm run seed:owner
npm run seed:catalogue
```

`seed:catalogue` is optional. It adds sample services, packages, bays and products. Remove the `BOOTSTRAP_OWNER_...` lines from `.env` afterwards.

**4. Start the backend**

```bash
npm run dev
```

**5. Start the frontend in a second terminal**

```bash
cd Dab-Automotive/frontend
npm ci
npm run dev
```

| Open | Address |
| --- | --- |
| Website | http://localhost:3000 |
| API documents (Swagger) | http://localhost:5000/api/docs |
| Health check | http://localhost:5000/api/health |

If PowerShell blocks `npm`, use `npm.cmd` instead. A longer Windows guide is in [START_HERE.md](START_HERE.md).

## Demo mode

Demo mode is the easiest way to show the project. It creates its own local database with made-up accounts, one job, sample products and one order. It never touches your normal database, and it sends no email or messages.

1. Install the packages in `backend` and `frontend` as shown above.
2. Set a local PostgreSQL host, port, user and password in `backend/.env`. The user must be allowed to create databases.
3. Build and start it:

```bash
cd frontend
npm run build
npm run demo
```

4. Open http://127.0.0.1:3200
5. Find the five sample logins in `Logins.txt`:
   - Windows: `%LOCALAPPDATA%\DAB-Automotive-LocalDemo\Logins.txt`
   - Other systems: `DAB-Automotive-LocalDemo/Logins.txt` in your home folder

Your changes stay after a restart. Press Ctrl+C to stop. [FULL_STACK.md](FULL_STACK.md) has a walkthrough for each role.

## Environment variables

Copy names from [`backend/.env.example`](backend/.env.example) and [`frontend/.env.example`](frontend/.env.example). Never commit a real `.env` file. Values below are descriptions, not real settings.

### Backend: required

| Variable | Meaning |
| --- | --- |
| `DATABASE_URL` | Full PostgreSQL address, normally used when hosted |
| `PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER`, `PGPASSWORD` | Separate database settings, used when `DATABASE_URL` is empty |
| `JWT_SECRET` | Signs login tokens; at least 32 bytes |
| `OTP_SECRET` | Protects email codes; at least 32 bytes |
| `SETTINGS_ENCRYPTION_KEY` | Encrypts saved provider keys; 64 hexadecimal characters |
| `MAIL_MODE` | `test`, `smtp` or `brevo`; `test` is refused in production |

### Backend: common options

| Variable | Meaning |
| --- | --- |
| `NODE_ENV`, `PORT` | Run mode, and the port (default 5000) |
| `CLIENT_URL` | Exact website address, without a slash at the end |
| `PGSSLMODE`, `PGSSLROOTCERT` | Database TLS mode and optional certificate file |
| `PGPOOL_MAX`, `PGPOOL_IDLE_MS`, `PGCONNECT_TIMEOUT_MS` | Database connection limits |
| `MAIL_FROM` | Sender address approved by the mail provider |
| `BREVO_API_KEY` | Needed with `MAIL_MODE=brevo` |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` | Needed with `MAIL_MODE=smtp`; the port is 465 or 587 |
| `EMAIL_VERIFICATION_REQUIRED` | `true` or `false`; if empty, it is on only with Brevo |
| `REMINDERS_ENABLED` | Starts the reminder scheduler; `false` in the example file |
| `BOOKING_EMAIL_ENABLED`, `OWNER_ALERTS_ENABLED` | Set to `false` to switch off that kind of message |
| `TRUSTED_PROXY_CIDRS` | Addresses of proxies you trust; leave empty if unsure |
| `BOOTSTRAP_OWNER_NAME`, `_EMAIL`, `_PHONE`, `_PASSWORD` | Used once by `npm run seed:owner` |
| `TEST_DATABASE_URL` | Throwaway test database; the name must end in `_test` |

### Backend: optional services

| Variable | Meaning |
| --- | --- |
| `WHATSAPP_ENABLED` | Turns on the WhatsApp session, see [below](#email-reminders-and-whatsapp) |
| `VOICE_CALL_ENABLED`, `BLAND_API_KEY` | Voice calls; keep off |
| `BERT_SERVICE_URL`, `BERT_TIMEOUT_MS` | Address and time limit of the sentiment service |
| `OBJECT_STORAGE_ENABLED`, `S3_...` | Permanent photo storage on an S3-compatible service |
| `LLAMA_API_URL`, `LLAMA_MODEL`, `GENERAL_AI_QUALITY_APPROVED` | AI-written advice; keep the approval `false` |
| `GOOGLE_MAPS_ENABLED`, `GOOGLE_MAPS_API_KEY` | Road distance for pickups |
| `GOOGLE_TRANSLATE_ENABLED`, `GOOGLE_TRANSLATE_API_KEY` | Google translation |
| `WORKSHOP_LATITUDE`, `WORKSHOP_LONGITUDE`, `PICKUP_FEE_PER_KM`, `WORKSHOP_HELPLINE` | Workshop location, pickup price and phone number |

### Frontend

| Variable | Meaning |
| --- | --- |
| `DAB_API_URL` | Backend address ending in `/api/`; production needs a public `https` address |
| `NEXT_PUBLIC_PICKUP_MAP_ENABLED`, `NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY` | Optional pickup map; the key is visible in the browser, so restrict it |
| `DAB_DEMO`, `DAB_LOW_DISK` | Demo session switch (set by `npm run demo`) and a build switch for small disks |

## Database and migrations

The database has **50 tables**: 49 created by the migrations, plus `schema_migrations`, which records the files already applied.

| Area | Tables |
| --- | --- |
| Accounts | `users`, `roles`, `permissions`, `role_permissions`, `otp_tokens`, `audit_logs`, `system_settings` |
| Customers and bookings | `customers`, `vehicles`, `services`, `service_packages`, `package_services`, `workshop_bays`, `service_bookings`, `booking_status_history`, `pickup_requests`, `reminders`, `service_reminders` |
| Workshop | `workers`, `worker_attendance`, `job_cards`, `job_inspections`, `job_photos`, `job_status_log`, `maintenance_corrections` |
| Money | `invoices`, `payments`, `expenses`, `store_payments` |
| Parts and store | `parts`, `inventory`, `inventory_transactions`, `parts_requisitions`, `requisition_items`, `product_categories`, `products`, `product_compatibility`, `carts`, `cart_items`, `orders`, `order_items`, `order_status_history` |
| Reviews and chat | `reviews`, `review_sentiment`, `review_analysis_queue`, `translation_cache`, `agent_conversations`, `agent_messages`, `notifications` |

Run new migrations from `backend`:

```bash
npm run migrate
```

- Files run in name order, from `001` to `027`. Some numbers appear twice on purpose, so do not rename them.
- Each file runs in a transaction and is applied once. Running the command again is safe.
- **Deploying the app does not run migrations.** Run them yourself or use the workflow under [Deployment](#deployment).
- There is no automatic undo. Take a backup of a hosted database first.

## Email, reminders and WhatsApp

These parts are built, but each one needs setup before it sends anything.

| Part | What it needs |
| --- | --- |
| ![Email](https://img.shields.io/badge/Email_codes-needs_setup-B45309) | `MAIL_MODE=brevo` with `BREVO_API_KEY` and an approved `MAIL_FROM`, or `MAIL_MODE=smtp` with the SMTP values. Use Brevo if the host blocks SMTP. |
| ![Email verification](https://img.shields.io/badge/Email_verification-needs_setup-B45309) | Working email and migration `027`. Without the migration, sign-up still works but asks for no code. |
| ![Reminders](https://img.shields.io/badge/Reminders-off_by_default-475569) | `REMINDERS_ENABLED=true` on the server, a restart, and `agents.reminder.enabled` switched on in the administrator's settings. |
| ![WhatsApp](https://img.shields.io/badge/WhatsApp-off_by_default-475569) | Reminders on, `WHATSAPP_ENABLED=true`, the optional packages, a Chrome or Edge browser, storage that keeps the `.wwebjs_auth` folder, and a QR scan from the workshop's phone. |

- With `MAIL_MODE=test`, email goes to an online test inbox, not to the real person, and a preview link appears in the backend terminal.
- WhatsApp uses `whatsapp-web.js`, which is **not** the official WhatsApp API. The Docker image leaves it out by default, and its optional packages had open security advisories when the team checked them. See [EXTERNAL_SERVICES.md](backend/docs/EXTERNAL_SERVICES.md) before turning it on.
- Chat booking is also off until an administrator switches on `agents.booking.enabled`.

## Tests and CI

Run the backend checks from `backend`:

| Command | What it checks |
| --- | --- |
| `npm run check` | JavaScript syntax |
| `npm test` | Small unit tests, the API contract and provider handling |
| `npm run test:integration` | Login, accounts, settings and finance with PostgreSQL |
| `npm run test:talha` | Customers, vehicles, bookings and pickups |
| `npm run test:team` | Jobs, invoices, stock, store and live updates together |

The last three need `TEST_DATABASE_URL` set to a local throwaway database whose name ends in `_test`. The tests send no real messages.

Run the frontend checks from `frontend`:

| Command | What it checks |
| --- | --- |
| `npm run typecheck` | TypeScript types |
| `npm test` | Menus per role and colour contrast |
| `npm run build` | Production build |
| `npm run test:journeys` | Full user journeys in Chrome, after a build |
| `npm run test:browser` | Browser checks against a dev server on port 3100 |

GitHub Actions runs **Backend CI** and **Frontend CI** on every push to `main` and on every pull request. Backend CI also builds the Docker image. The two browser suites are run by hand.

## Deployment

The app runs as Docker images on Alternate Clouds, with the database on Neon. Every release step is started by hand.

```mermaid
flowchart TD
    A["Merge to main"] --> B["Check that CI passed"]
    B --> C["Run Production<br/>Database Migration"]
    B --> D["Run Docker Hub<br/>Publish"]
    C --> N[("Neon PostgreSQL")]
    D --> H["Docker Hub<br/>two images"]
    H --> BE["Alternate Clouds<br/>backend, port 5000"]
    H --> FE["Alternate Clouds<br/>frontend, port 3000"]
    FE --> BE
    BE --> N

    classDef git fill:#475569,stroke:#1E293B,color:#ffffff
    classDef action fill:#B45309,stroke:#78350F,color:#ffffff
    classDef run fill:#1D4ED8,stroke:#1E3A8A,color:#ffffff
    classDef data fill:#047857,stroke:#064E3B,color:#ffffff
    class A,B git
    class C,D,H action
    class BE,FE run
    class N data
```

1. **Back up the database** if the release has new migrations.
2. **Run "Production Database Migration"** from the Actions tab. It needs the repository secret `PRODUCTION_DATABASE_URL`.
3. **Run "Docker Hub Publish"** from the Actions tab. It builds both images and tags them `latest` and with the commit ID. It needs the secrets `DOCKERHUB_USERNAME` and `DOCKERHUB_TOKEN`.
4. **Update the two Alternate Clouds services** to the new images. Real environment values are set there, not in the code.
5. **Check the result:** `/api/health` on the backend, `/health` on the frontend, then a login.

The images already set `NODE_ENV=production`. The frontend's `DAB_API_URL` must be the backend's public `https` address, and the backend's `CLIENT_URL` must be the website's address.

[DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md) and [MANUAL_DEPLOYMENT_CHECKLIST.md](MANUAL_DEPLOYMENT_CHECKLIST.md) describe an earlier plan that used Vercel and Back4app. Their notes on settings and security are still useful, but follow the steps above for hosting.

## Security

| Topic | What the code does |
| --- | --- |
| Passwords | Hashed with bcrypt (cost 12), never stored as plain text |
| Login token | Lasts one hour and stays in an HttpOnly cookie; logout and role changes cancel old tokens |
| Wrong passwords | Five in a row lock the account for 15 minutes; login and sign-up are also rate limited |
| Email codes | Six digits, stored as a hash, valid for 10 minutes and 5 tries; one per minute and three per hour at most |
| Access | Role and ownership checks on the server, so hiding a button is never the only protection |
| Input | Validated requests, parameterised SQL and a 64 KB JSON limit |
| Uploads | JPEG, PNG or WebP only, up to 5 MB, and login is needed to open them |
| Provider keys | Encrypted with AES-256-GCM and shown only as `********` |
| History | Important changes are written to an audit log |

The repository contains no private environment file, WhatsApp session, model weights or production data. Please keep it that way.

## Known limits

- **Payments are recorded by hand.** There is no online payment gateway. Store orders use cash on delivery or bank transfer.
- **AI-written advice is switched off.** Both tested models failed the team's own [quality check](backend/docs/GENERAL_EVALUATION.md). The assistant answers from the site's own data, such as prices, hours and booking status, and sends car faults to a mechanic.
- **Google Maps, Google Translate and voice calls** still need live testing. Without Google Maps, pickup distance is a straight line.
- **Sentiment labels are a helper only.** The model reads English, and "neutral" means it was not confident.
- **Photos can disappear after a redeploy** unless S3-compatible storage is set up.
- **Refunds** cover the full amount and only before dispatch. Shipping and tax are zero.
- **Some long texts are still in English** when Urdu is selected.

## Troubleshooting

| Problem | What to check |
| --- | --- |
| `Database connection failed` | Is PostgreSQL running? Are the `PG...` values or `DATABASE_URL` right? |
| `JWT_SECRET must be configured` or `OTP_SECRET must contain` | Run `npm run setup:local` in `backend` |
| `Set MAIL_MODE to test, smtp or brevo` | Set `MAIL_MODE`; use `test` on your own computer |
| Port 5000 is already in use | Stop the old backend, or change `PORT` and `DAB_API_URL` together |
| `Production DAB_API_URL must use HTTPS` | `next start` needs a public `https` backend. Use `npm run dev` or `npm run demo` locally |
| `Demo failed at ...` | Check the database login in `backend/.env`, and that the user may create databases |
| The demo starts, but the page does not open | Run `npm run build` in `frontend` first, and keep port 3200 free |
| No email code arrives | With `test`, open the link in the backend terminal. Otherwise check the mail key, `MAIL_FROM` and the spam folder |
| New sign-ups are not asked for a code | Check `EMAIL_VERIFICATION_REQUIRED`, and that migration `027` is applied |
| A mechanic can log in but sees no jobs | The owner must add a worker record and assign a job |
| No reminders | Both switches must be on, see [the setup table](#email-reminders-and-whatsapp) |

## Team

Dab Automotive was built by five people.

| Member | Contribution |
| --- | --- |
| **Insha Khan** | Login, roles and permissions, admin, audit log, settings, expenses and financial reports; joined all the parts together |
| **Muhammad Talha** | Customers, vehicles and history, services, packages and bays, bookings, pickups, booking reminders; later the redesign |
| **Sana Iram** | Workers, attendance, job cards, inspections and photos, live tracking, invoices and payments |
| **Roman Fatima** | Parts, stock and part requests, products, cart, checkout and orders |
| **Aniqa Irshad** | Reviews and sentiment, translation, the assistant, maintenance reminders, notifications and the customer dashboard |

## More documents

| Document | What is inside |
| --- | --- |
| [START_HERE.md](START_HERE.md) | Step-by-step backend setup on Windows |
| [FULL_STACK.md](FULL_STACK.md) | Demo mode and a walkthrough for each role |
| [Backend README](backend/README.md) | Backend commands and API rules |
| [Frontend README](frontend/README.md) | Frontend setup and checks |
| [Demo walkthrough](backend/docs/DEMO_WALKTHROUGH.md) | The full workflow through the API |
| [API contract](backend/docs/openapi.json) | All 147 operations in OpenAPI format |
| [Settings](backend/docs/SETTINGS.md) | Every administrator setting and its default |
| [External services](backend/docs/EXTERNAL_SERVICES.md) | Email, WhatsApp, maps, translation and AI setup |
| [Team integration](backend/docs/TEAM_INTEGRATION.md) | How the five parts were joined |
| [Workflows](frontend/WORKFLOWS.md) | User stories and the evidence for each |
| [Design](frontend/DESIGN.md) and [motion](frontend/MOTION.md) | Interface rules |
| [Deliverable 2](backend/docs/DELIVERABLE_2.md), [verification](backend/docs/VERIFICATION.md), [live verification](backend/docs/LIVE_VERIFICATION.md) | Older test reports, kept for reference |

Some older documents mention earlier migration numbers and API counts. This file and the code are the current ones.
