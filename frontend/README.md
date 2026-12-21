# DAB Automotive

For a self-contained five-role demonstration, see [Full-stack review](../FULL_STACK.md).

Open the [application](http://127.0.0.1:3100/) for the workshop and parts store, or the [component showcase](http://127.0.0.1:3100/design) for design review. Only the showcase has a demo role selector. See [workflows and evidence](WORKFLOWS.md) and the [design specification](DESIGN.md).

## Local preview

Use Node 24, PostgreSQL, the existing backend configuration and installed packages. Start from the repository root in two PowerShell terminals. On a fresh checkout install the locked dependencies with `npm.cmd ci` inside each package first. Never put backend secrets in frontend environment variables.

**Terminal 1**

```powershell
Set-Location .\backend
$env:PORT='5000'
$env:CLIENT_URL='http://127.0.0.1:3100'
$env:MAIL_MODE='test'
$env:REMINDERS_ENABLED='false'
$env:WHATSAPP_ENABLED='false'
$env:VOICE_CALL_ENABLED='false'
$env:GENERAL_AI_QUALITY_APPROVED='false'
$env:GOOGLE_MAPS_ENABLED='false'
$env:GOOGLE_TRANSLATE_ENABLED='false'
npm.cmd start
```

**Terminal 2**

```powershell
Set-Location .\frontend
$env:DAB_API_URL='http://127.0.0.1:5000/api/'
npm.cmd run dev -- --webpack -H 127.0.0.1 -p 3100
```

Stop each foreground server with Ctrl+C. Use one instance per port. The preview uses your configured database. Real edits persist. Test mail mode does not deliver reset codes to a mailbox. Avoid external translation or model requests unless those integrations are approved. Use the isolated suite below for repeatable tests. A new customer signs in, activates the garage from Profile, and adds a vehicle. Staff sign in after approval. Mechanics also need a worker record.

## Architecture

Next.js reads the signed-in user on the server. The same-origin route handler keeps the bearer token in an HttpOnly, SameSite=Lax cookie, uses Secure outside local HTTP, disables caching, checks the origin and a custom header on writes, and strips the login token from JSON. Logout clears the local cookie. Token expiry and revocation are enforced by Express. Use HTTPS and trusted host headers for deployment. Only configure DAB_API_URL to point to a trusted backend. A role query parameter never grants privileges.

The protected repair stream bridges Socket.IO to EventSource. The server authenticates socket joins and rechecks ownership on broadcasts. The client also refreshes every 30 seconds. Externalize socket.io-client in the Next server build to keep its Node transport. Use DAB_LOW_DISK=1 to skip Webpack caching on constrained machines.

## Validation

Run these inside frontend. Browser checks use installed Chrome. Keep the dev server running on 3100 for test:browser. Use a current production build and leave port 3197 free for test:journeys.

```powershell
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
npm.cmd run test:browser
npm.cmd run test:journeys
```

The journey harness reads only local PostgreSQL connection details from the backend configuration, requires permission to create a temporary database, migrates a randomly named journey_*_test database, starts a temporary API and Next server, then closes them and drops that database. Synthetic identities and delivery stubs are confined to the test process. No real messaging, calling, model or paid provider verification is performed by this suite.
