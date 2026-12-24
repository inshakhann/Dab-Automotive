# Manual Deployment Checklist

## Before deployment

- [ ] Hosted PostgreSQL database provisioned
- [ ] Database backup method confirmed
- [ ] Render account and service plan available
- [ ] Vercel account and project available
- [ ] Stable JWT secret generated
- [ ] Stable OTP secret generated
- [ ] Stable 64-character encryption key generated
- [ ] SMTP credentials verified
- [ ] Vercel origin known
- [ ] Render backend origin known
- [ ] Sentiment hosting decision documented
- [ ] Voice feature remains disabled

## Database

- [ ] Database is not `dab_automotive_test`
- [ ] Role can create tables, indexes and views
- [ ] TLS mode confirmed
- [ ] Pre-migration backup/snapshot completed
- [ ] `schema_migrations` table verified after migration
- [ ] Migration count is 23
- [ ] No `.env` or credentials appear in logs

## Render

- [ ] Docker Web Service selected
- [ ] Root directory set to `backend`
- [ ] Dockerfile set to `Dockerfile`
- [ ] Port set to `5000`
- [ ] Health check set to `/api/health`
- [ ] Persistent disk mounted at `/app/uploads`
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
