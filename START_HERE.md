# Start here — Dab Automotive integrated backend

This folder combines the uploaded team source snapshots. It does not change your GitHub branches or your existing database. Use this extracted folder for the first verification run. Keep your original project and `.env` as a backup.

## Integration branch

Use the [Deliverable 2 checklist and setup notes](backend/docs/DELIVERABLE_2.md) for migrations 019 and 020, the updated API, test results and release limits. The optional ADB demo is separate. Leave it stopped.

## 1. Install and prepare

Use Node.js 22 or newer and a running PostgreSQL server. Open this folder in VS Code. In its terminal, run each command separately:

```powershell
cd backend
```

```powershell
npm ci --omit=optional
```

```powershell
npm run setup:local
```

Open `backend/.env`. Set your own PostgreSQL username and password. Keep the generated JWT, OTP and encryption secrets private. Set:

```dotenv
PGHOST=localhost
PGPORT=5432
PGDATABASE=dab_automotive_integration
PGUSER=postgres
PGPASSWORD="YOUR_LOCAL_POSTGRES_PASSWORD"
```

Do not paste the placeholder password literally. Do not overwrite your original project's `.env`.

## 2. Create a separate database

In pgAdmin, connect to PostgreSQL, right-click **Databases → Create → Database**. Name it `dab_automotive_integration` and save. This new database is separate from your old `dab_automotive` database.

Back in the backend terminal:

```powershell
npm run migrate
```

All migrations must finish successfully. Do not manually run teammate SQL files or renumber the migrations. The migration runner records full filenames, so matching numeric prefixes are intentional.

## 3. Create your Owner

Fill these values in the new `.env`, using your own email and a new password of at least 12 characters:

```dotenv
BOOTSTRAP_OWNER_NAME=Insha Owner
BOOTSTRAP_OWNER_EMAIL=inshakhann227@gmail.com
BOOTSTRAP_OWNER_PHONE=923275760449
BOOTSTRAP_OWNER_PASSWORD="Insha@123456"
```

Run:

```powershell
npm run seed:owner
```

Save your login privately, then remove only the four `BOOTSTRAP_OWNER_...` lines. Keep PostgreSQL and application secrets. Existing accounts from your old database are not automatically copied into this new database.

## 4. Start and open Swagger

```powershell
npm run dev
```

Open http://localhost:5000/api/docs in your browser. Keep this terminal running. To stop it, click the terminal and press Ctrl+C. If port 5000 is already used, stop the old backend first.

1. Expand **Authentication → POST /auth/login**.
2. Click **Try it out**, enter your Owner email/password, then **Execute**.
3. Copy only the returned access token.
4. Click **Authorize**, paste the token without adding `Bearer`, click **Authorize**, then **Close**.
5. Use **Users → POST /users** to create an Administrator and other approved test users. Choose unique emails/phones and private passwords.

Different roles have different permissions. Settings requires an Administrator token; Owner financial reports require an Owner token. Log in again and replace the authorized token when switching roles. Role/status changes invalidate the affected user's previous tokens.

## 5. Test the complete workflow

See `backend/docs/DEMO_WALKTHROUGH.md`. IDs in examples must be replaced with the IDs returned by your own requests.

The backend, migrations, private Socket.IO tracking, invoices/PDF, inventory/store and reporting run without downloading AI models or WhatsApp browser software. For email and optional AI configuration, read `backend/docs/SETTINGS.md` and `backend/docs/EXTERNAL_SERVICES.md`.

## 6. GitHub comes after local verification

This ZIP integrates source files; it is not a Git merge and contains no `.git` history. Keep all teammates' branches. Do not copy `.env`, `node_modules` or login-session folders into Git. Your previous integration worktree may still have an unfinished merge: run `git status` there before copying anything. See `backend/docs/GIT_HANDOFF.md`.
