# Manual Deployment Checklist

## Before deployment

- [ ] Hosted PostgreSQL database provisioned
- [ ] Database backup method confirmed
- [ ] Back4app account and container plan available
- [ ] Vercel account and project available
- [ ] Stable JWT secret generated
- [ ] Stable OTP secret generated
- [ ] Stable 64-character encryption key generated
- [ ] SMTP credentials verified
- [ ] Vercel origin known
- [ ] Back4app backend origin known
- [ ] Sentiment hosting decision documented
- [ ] Voice feature remains disabled

## Database

- [ ] Database is not `dab_automotive_test`
- [ ] Neon pooled `DATABASE_URL` is stored as the primary Back4app database variable
- [ ] `PGSSLMODE=require` or a strict SSL mode is verified
- [ ] Role can create tables, indexes and views
- [ ] TLS mode confirmed
- [ ] Pre-migration backup/snapshot completed
- [ ] `schema_migrations` table verified after migration
- [ ] Migration count is 23
- [ ] No `.env` or credentials appear in logs

## Back4app

- [ ] Docker Web Service selected
- [ ] Root directory set to `backend`
- [ ] Dockerfile set to `Dockerfile`
- [ ] Port set to `5000`
- [ ] Health check set to `/api/health`
- [ ] `/app/uploads` durability decision documented
- [ ] Object storage configured, or temporary uploads explicitly accepted
- [ ] S3/R2 variables configured only if object storage is enabled
- [ ] PostgreSQL variables configured
- [ ] JWT, OTP and encryption secrets configured
- [ ] SMTP variables configured
- [ ] `CLIENT_URL` matches Vercel exactly
- [ ] Optional integrations disabled unless needed

## Vercel

- [ ] Root directory set to `frontend`
- [ ] Framework preset is Next.js
- [ ] Install command is `npm ci`
- [ ] Build command is `npm run build`
- [ ] `DAB_API_URL` ends in `/api/`
- [ ] Browser-only public variables contain no secrets

## Post-deployment verification

- [ ] Backend health endpoint returns PostgreSQL connectivity
- [ ] Swagger documentation loads
- [ ] Frontend loads over HTTPS
- [ ] Login works
- [ ] Frontend API proxy works
- [ ] Cookies work on HTTPS
- [ ] Socket.IO connection works
- [ ] Upload storage remains available
- [ ] Scheduled features remain disabled until verified
- [ ] No secrets appear in browser network responses

## Required deployment order

1. Neon database setup
2. Backup and database migration
3. Back4app backend deployment
4. Backend `/api/health` verification
5. Vercel frontend deployment
6. Login and complete application testing
7. Optional object storage and integrations
8. Final production verification
