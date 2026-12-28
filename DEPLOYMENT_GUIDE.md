# Dab-Automotive Deployment Guide

This guide describes manual production preparation. It does not deploy or run hosted migrations.

## 1. Architecture

- Frontend: Next.js on Vercel
- Backend: Express, Socket.IO and Node.js 22 in a Back4app Container
- Database: Neon PostgreSQL
- Sentiment analysis: Optional separate FastAPI container
- Voice reminders: Optional Windows/ADB host; not suitable for the Back4app Linux container

## 2. GitHub preparation

The repository should contain:

- `backend/Dockerfile`
- `backend/.dockerignore`
- `backend/database/migrations/`
- `.github/workflows/backend-ci.yml`
- `.github/workflows/frontend-ci.yml`

Real `.env` files must never be committed. The repository ignores `.env`, `.env.*`, and node modules.

## 3. Hosted PostgreSQL

Create a dedicated PostgreSQL database in Neon. Do not use `dab_automotive_test`.

In Neon:

1. Create a project and database.
2. Copy the pooled connection string.
3. Prefer `postgresql://...` with `sslmode=require`.
4. Store the complete string as Back4app `DATABASE_URL`.
5. Use Neon branch or pool roles only for separate environments.

Before migration:

1. Use a provider backup/snapshot or export.
2. Record the database host, port, database name and role.
3. Confirm TLS requirements.
4. Confirm the database role can create tables, indexes, constraints and views.
5. Add only the migration credentials to Back4app environment variables.

Required connection variables:

- `PGHOST`
- `PGPORT`
- `PGDATABASE`
- `PGUSER`
- `PGPASSWORD`

Neon should use `DATABASE_URL` with `sslmode=require`. The backend also supports `PGSSLMODE=require`, `verify-full`, or `verify-ca` with strict certificate verification. `disable` is supported only for explicitly trusted local networks. `no-verify` is rejected rather than weakening TLS.

Do not place the hosted password in `DAB_API_URL`, frontend variables, Docker labels or workflow logs.

## 4. Safe migration procedure

Create a full backup before the first migration.

On Back4app, use a manual shell/job or an explicitly protected one-off command:

```text
npm run migrate
```

Run it only once against the hosted production database, and do not run it in parallel.

The migration runner:

- Creates `schema_migrations`.
- Uses lexicographic filenames.
- Locks `schema_migrations`.
- Runs each migration inside a transaction.
- Records the filename only after successful migration.
- Is safe to rerun.

Verify:

```sql
SELECT filename, applied_at
FROM schema_migrations
ORDER BY filename;
```

The current migration set is 001 through 027.

### Rollback

There is no general automatic down-migration mechanism. Use the provider backup or snapshot to restore if migration failure affects data or availability.

Before restoration:

1. Stop traffic or set the service unavailable.
2. Stop the Back4app service.
3. Restore the verified backup.
4. Restart the backend.
5. Confirm `/api/health`.

Do not run destructive SQL as an assumed rollback.

## 5. Back4app backend

- Service type: Docker Web Service
- Root directory: `backend`
- Dockerfile: `Dockerfile`
- Build command: none
- Start command: `npm start`
- Runtime port: `5000`
- Health check: `/api/health`
- Persistent upload storage: configure separately; `/app/uploads` is ephemeral until a volume/object store is added

The health endpoint runs `SELECT current_database()`.

### Required environment variables

| Variable | Purpose |
|---|---|
| `NODE_ENV` | Set to `production` |
| `PORT` | Set to `5000` |
| `DATABASE_URL` | Primary Neon pooled PostgreSQL connection string; use `sslmode=require` |
| `PGHOST` | Hosted PostgreSQL host |
| `PGPORT` | Hosted PostgreSQL port |
| `PGDATABASE` | Hosted PostgreSQL database |
| `PGUSER` | Hosted PostgreSQL role |
| `PGPASSWORD` | Hosted PostgreSQL password |
| `JWT_SECRET` | Stable token signing secret; at least 32 bytes |
| `OTP_SECRET` | Stable password-reset OTP secret |
| `SETTINGS_ENCRYPTION_KEY` | Exactly 64 hexadecimal characters |
| `CLIENT_URL` | Exact Vercel origin, without trailing slash |
| `MAIL_MODE` | Use `smtp` or `brevo` in production |
| `BREVO_API_KEY` | Required with `MAIL_MODE=brevo` |
| `EMAIL_VERIFICATION_REQUIRED` | Optional `true`/`false`; by default new sign-ups need an emailed code only with `brevo` |
| `SMTP_HOST` | SMTP host |
| `SMTP_PORT` | `465` or `587` |
| `SMTP_USER` | SMTP username |
| `SMTP_PASS` | SMTP password |
| `MAIL_FROM` | Verified sender address |

Generate stable secrets independently. Do not reuse local test secrets or the values currently in `backend/.env`.

### Optional environment variables

| Variable | Default or guidance |
|---|---|
| `REMINDERS_ENABLED` | `false` until reminder delivery is verified |
| `WHATSAPP_ENABLED` | `false` unless WhatsApp is configured |
| `VOICE_CALL_ENABLED` | `false` for standard Back4app Linux hosting |
| `OWNER_ALERTS_ENABLED` | Optional |
| `BOOKING_EMAIL_ENABLED` | Optional |
| `BERT_SERVICE_URL` | Hosted sentiment-service URL |
| `LLAMA_API_URL` | Optional general AI provider URL |
| `LLAMA_MODEL` | Default `llama3` |
| `GENERAL_AI_QUALITY_APPROVED` | Keep `false` unless approved |
| `WORKSHOP_LATITUDE` | Workshop coordinate |
| `WORKSHOP_LONGITUDE` | Workshop coordinate |
| `WORKSHOP_ADDRESS` | Workshop address |
| `WORKSHOP_HELPLINE` | Workshop helpline |
| `PICKUP_FEE_PER_KM` | Numeric pickup fee |
| `GOOGLE_MAPS_ENABLED` | `true` only when configured |
| `GOOGLE_MAPS_API_KEY` | Server-only key |
| `GOOGLE_TRANSLATE_ENABLED` | `true` only when configured |
| `GOOGLE_TRANSLATE_API_KEY` | Server-only key |
| `WORKSHOP_MAP_URL` | Optional public map URL |
| `BLAND_API_KEY` | Server-only voice-provider key |

Never expose `PGPASSWORD`, `JWT_SECRET`, `OTP_SECRET`, `SETTINGS_ENCRYPTION_KEY`, SMTP credentials or API keys through Vercel or `NEXT_PUBLIC_*` variables.

## 6. Upload storage

Back4app container storage is not assumed to be persistent. The backend creates `/app/uploads`, but uploaded files may disappear after restarts or redeployments.

For durable uploads, set `OBJECT_STORAGE_ENABLED=true` and configure `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, and optionally `S3_FORCE_PATH_STYLE=true`. Cloudflare R2 endpoints and other S3-compatible providers are supported. The application keeps `/uploads/<filename>` URLs and performs authorization in the existing backend route; credentials remain server-side. This feature is not considered configured until a provider bucket and credentials are verified.

Until object storage is configured, treat `/app/uploads` as temporary.

## 7. Vercel frontend

- Framework preset: Next.js
- Root directory: `frontend`
- Install command: `npm ci`
- Build command: `npm run build`

Set server-only `DAB_API_URL` to:

```text
https://<back4app-service-host>/api/
```

The source validates that this value has no credentials, query string or fragment. It accepts HTTPS or loopback HTTP.

Next.js server-side requests and the API proxy use `DAB_API_URL`. Socket.IO connects to the origin of the same URL:

```text
https://<back4app-service-host>
```

Browser-exposed map variables:

- `NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY`
- `NEXT_PUBLIC_PICKUP_MAP_ENABLED`

Use only a referrer-restricted browser key in `NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY`.

## 8. CORS and Socket.IO

Set backend `CLIENT_URL` to the exact Vercel origin, for example:

```text
https://your-project.vercel.app
```

Do not include a trailing slash. The backend Socket.IO CORS origin uses `CLIENT_URL`.

The frontend API proxy rejects cross-origin mutation requests unless `Origin` matches `Host` and `x-dab: 1` is set.

Socket.IO authentication uses the existing server-only access token:

- The Vercel `/events/[job]` SSE route reads the HttpOnly cookie, validates the job on the Next.js server, and opens a server-side Socket.IO connection to Back4app.
- The backend also accepts a `dab_access` (or `dab_demo_access`) Socket.IO cookie and server-provided `auth.token`.
- JWTs are never returned to browser JavaScript or stored in Web Storage.
- Private room joins are revalidated against the current database user and token version.

Logout calls `/api/auth/logout` through the proxy and increments `token_version`, so existing tokens become unusable immediately.

## 9. Sentiment service

The service is in `sentiment-service/`.

- Python: 3.11
- Dependencies: `requirements.txt`
- Port: `8000`
- Health: `/health`
- Start: `uvicorn main:app --host 0.0.0.0 --port 8000`
- Docker: `sentiment-service/Dockerfile`

Startup downloads `distilbert-base-uncased-finetuned-sst-2-english` through Transformers. Provision sufficient memory and persistent model/cache storage. The container uses `/app/.cache/huggingface`.

The model is an English DistilBERT sentiment classifier, not a validated Roman Urdu or multilingual automotive-domain classifier. It must remain optional, disabled until accuracy is evaluated, and must never be presented as authoritative for untranslated Roman Urdu text.

Set backend `BERT_SERVICE_URL` to the service URL or configure the `bert.base_url` setting. Reviews remain queued when the service is unavailable.

## 10. ADB voice-agent

The voice agent is separate from the main backend and is in `backend/dab-adb-voice-agent`.

- Runtime: Node.js
- Port: `5050`
- Health: `/health`
- Disabled unless `VOICE_CALL_ENABLED=true`

It requires Windows, ADB, an authorized Android device and a speaker/telephony environment. It is therefore not appropriate for a standard Back4app Linux container.

Variables include:

- `VOICE_CALL_ENABLED`
- `CALL_AGENT_TOKEN`
- `CALL_SCHEDULER_ENABLED`
- `CALL_TIMEOUT_MS`
- `CRON_SCHEDULE`
- `ADB_PATH`
- `ENABLE_SPEAKERPHONE`

Keep the main backend `VOICE_CALL_ENABLED=false` until a suitable Windows host is provisioned.

## 11. Production verification

After backend deployment:

1. Confirm `/api/health` is successful.
2. Confirm migration count and `schema_migrations`.
3. Confirm `/api/docs` loads.
4. Confirm login/OTP setup separately.
5. Confirm one safe Socket.IO connection.
6. Confirm no reminder delivery is enabled unexpectedly.
7. Confirm upload storage.
8. Confirm frontend login and API requests.
9. Confirm frontend origin CORS and cookies.
10. Confirm HTTPS is used in production.

## 12. Common deployment errors

| Error | Likely cause |
|---|---|
| JWT secret error | JWT secret is missing or shorter than 32 bytes |
| Encryption key error | Key is not exactly 64 hexadecimal characters |
| SMTP configuration error | Production SMTP fields are incomplete |
| Database connection failure | Wrong host, port, role, password, TLS or database name |
| CORS or cookie failure | `CLIENT_URL` and Vercel origin differ |
| Socket.IO connection failure | `DAB_API_URL` does not point to the Back4app origin |
| Local API fallback in production | `DAB_API_URL` is missing on Vercel |
| Upload disappears | Ephemeral filesystem was used |
| Sentiment unavailable | `BERT_SERVICE_URL` is missing or not reachable |
| Test email mode in production | `MAIL_MODE=test` while `NODE_ENV=production` |

## 13. Security checklist

- Rotate all local and hosted secrets independently.
- Keep hosted database credentials server-only.
- Use TLS for PostgreSQL and SMTP.
- Restrict CORS to the Vercel origin.
- Restrict upload size and file types.
- Use a persistent or object-backed upload store.
- Keep WhatsApp disabled unless required.
- Keep the general AI quality flag disabled until approved.
- Review npm audit findings before release.
- Never commit `.env`, backups or browser pairing sessions.
- Do not log secrets or full database URLs.
