# Dab Automotive backend

Follow `../START_HERE.md` for Windows setup. Swagger is served at `/api/docs`; raw OpenAPI is `/api/openapi.json`. API base: `/api`.

## Commands

| Command | Purpose |
| --- | --- |
| `npm ci --omit=optional` | Install locked core and test dependencies without WhatsApp/Chromium |
| `npm run setup:local` | Create local `.env` and missing random secrets; preserve existing values |
| `npm run migrate` | Apply pending SQL files in filename order |
| `npm run seed:owner` | Bootstrap one Owner from private environment values |
| `npm run dev` | Development server with nodemon |
| `npm start` | Server without nodemon |
| `npm run check` | JavaScript syntax checks |
| `npm test` | Unit, OpenAPI and local-setup checks |
| `npm run test:integration` | Authentication/admin/finance PostgreSQL regression tests |
| `npm run test:talha` | Customer/vehicle/booking regression tests |
| `npm run test:team` | Cross-module, concurrency, socket, invoice and store tests |

Database tests require `TEST_DATABASE_URL` pointing to a disposable database whose name ends in `_test`. Each suite creates a random schema, migrates it and drops it afterward. Never use your live database for tests. Example, after creating `dab_automotive_test` in pgAdmin:

```powershell
$env:TEST_DATABASE_URL = "postgresql://postgres:URL_ENCODED_PASSWORD@localhost:5432/dab_automotive_test"
```

Then run each test command separately. URL-encode special characters in the password (`@` becomes `%40`). Test email and AI-provider calls are replaced with local test implementations; the tests do not send real messages.

## API conventions

Fresh login Bearer JWT required for protected APIs. Validation errors are 400, missing login 401, insufficient role/ownership 403, missing records 404, and conflicting state/stock 409. Existing modules retain their response envelopes (`data`, `user`, `report`, etc.); consult Swagger and returned JSON. Financial APIs return decimal strings. Inventory/store use PKR and manual payment recording.

Read the files in `docs/` for integration details and demo order. The older Insha Postman collection is retained for authentication/admin regression; Swagger covers the combined API.
