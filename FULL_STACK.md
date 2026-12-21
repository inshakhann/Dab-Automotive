# DAB Automotive • Full-stack review

Use Node 24, npm and a running local PostgreSQL instance. All paths below start at the repository root. The isolated demo uses real database writes with explicitly synthetic accounts, prices and stock. It never seeds the normal application database.

## First run on a clean machine

1. Install backend and frontend dependencies with the locked versions.

```powershell
Set-Location backend
npm.cmd ci --omit=optional
if (!(Test-Path -LiteralPath .env)) { Copy-Item .env.example .env }
Set-Location ..\frontend
npm.cmd ci
npm.cmd run build
```

2. In backend/.env set PGHOST to 127.0.0.1 and enter the local PGPORT, PGUSER and PGPASSWORD privately. The PostgreSQL user needs permission to create a database and connect to postgres. Use a separate PGDATABASE for development. Keep .env and all generated credentials private.
3. From frontend run `npm.cmd run demo`. This starts a loopback API and a production Next server. Open [the presentation](http://127.0.0.1:3200). After the first launch open `%LOCALAPPDATA%\DAB-Automotive-LocalDemo\Logins.txt` privately in Windows. On other systems use the DAB-Automotive-LocalDemo directory in your home folder. Do not include this directory in a submission. On an existing installation restart with the same command. Each machine creates its own credentials. Changes persist across restarts. Stop the foreground process with Ctrl+C. Run only one instance per port.
4. To use a normal development database instead, follow [backend preparation](START_HERE.md) and [frontend startup](frontend/README.md). Use [the development app](http://127.0.0.1:3100) with your own accounts. Demo passwords are valid only in the presentation database.

## Walkthrough

- Sign in as Customer. Check My garage, the saved vehicle, repair tracking and orders. In Assistant ask “Packages” or use Start booking dialogue with the plate, package name and a future date and time. Review the summary before reserving.
- Sign in as Mechanic in a private window. Check in, open My jobs, add an inspection and move the assigned job to Inspection. Compare with the customer repair view. Request a part before completing the job.
- Sign in as Store Manager. Approve the pending requisition and check the stock ledger. Record the sample order payment and progress the order through packing, dispatch and delivery.
- Return to Mechanic and finish the repair through In-Repair, Quality-Check and Completed. In Customer view the invoice and review a completed service or delivered product.
- As Owner record the workshop payment, check profit and loss, manage the workforce and moderate reviews. Store Manager may flag a review. Only Owner controls visibility.
- As Administrator inspect the account list, settings and audit history. Use separate browser profiles or sign out between roles. The design gallery at /design cannot grant permissions.

## Private Google setup

Keep both copies of the environment file outside version control. Do not send keys to teammates in chat. No live provider calls or billing are required for the isolated demonstration.

1. In backend/.env configure GOOGLE_MAPS_API_KEY for Routes and Geocoding and GOOGLE_TRANSLATE_API_KEY for Cloud Translation. Use API restrictions and appropriate server restrictions. Keep GOOGLE_MAPS_ENABLED and GOOGLE_TRANSLATE_ENABLED false until authorized. Environment keys take precedence over saved administrator keys.
2. In frontend/.env.local use NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY only for a separate Maps JavaScript key restricted to approved browser origins such as http://127.0.0.1:3100/*. This key is visible to the browser. Never place backend credentials in NEXT_PUBLIC variables. Keep NEXT_PUBLIC_PICKUP_MAP_ENABLED=false for offline builds.
3. Only after cost and test approval, enable the relevant flags for a normal development instance and restart the backend and rebuild the frontend. The pickup map loads on explicit request. Click or pan the map, choose Use centre pin, then estimate and review the returned address before requesting pickup. Restore flags and rebuild after testing. The demo explicitly excludes the live map.

## Evidence and limitations

See [workflow verification](frontend/WORKFLOWS.md). Run `npm.cmd run test:journeys` in frontend after a build for the disposable Chrome suite. The presentation excludes real delivery, Google services, external sentiment and translation, voice calls and generative advice. Its prices and sample records have no business authority. The supplied workshop hours and map link are configured. Keep WORKSHOP_HELPLINE in the private backend/.env.workshop file for the public contact link. The isolated demo applies migrations through 023 on startup. Review and back up other databases before migrating them. Provider configuration, deployment and service availability require separate acceptance. No production compliance claim is made.