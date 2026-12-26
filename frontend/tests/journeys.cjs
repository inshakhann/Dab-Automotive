// Run after npm run build. The test creates its own local database and drops it on exit.
const path = require("node:path"),
  cp = require("node:child_process"),
  crypto = require("node:crypto"),
  fs = require("node:fs"),
  assert = require("node:assert/strict");
const root = path.resolve(__dirname, "../../backend"),
  back = require("node:module").createRequire(path.join(root, "package.json"));
const frontendRoot = process.env.DAB_FRONTEND_TEST_ROOT
  ? path.resolve(process.env.DAB_FRONTEND_TEST_ROOT)
  : path.resolve(__dirname, "..");
const { chromium } = require("playwright-core"),
  { Client } = back("pg");
const random = () => crypto.randomBytes(32).toString("hex");
function waitWithin(promise, message, timeoutMs = 9500) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error(message)), timeoutMs);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}
const dbName = "journey_" + random().slice(0, 14) + "_test";
const e = back("dotenv").parse(fs.readFileSync(process.env.DAB_TEST_ENV_FILE || path.join(root, ".env")));
assert(["127.0.0.1", "localhost"].includes(e.PGHOST));
const pg = {
  PGHOST: "127.0.0.1",
  PGUSER: e.PGUSER,
  PGPASSWORD: e.PGPASSWORD,
  PGPORT: e.PGPORT,
  PGDATABASE: dbName,
};
const safeEnv = Object.fromEntries(
  Object.entries(process.env).filter(([k]) =>
    /^(PATH|SystemRoot|TEMP|TMP|USERPROFILE|LOCALAPPDATA|APPDATA|COMSPEC|WINDIR|PATHEXT|PROGRAMFILES.*)$/i.test(
      k,
    ),
  ),
);
const port = 3197,
  url = "http://127.0.0.1:" + port;
Object.assign(process.env, pg, {
  NODE_ENV: "test",
  JWT_SECRET: random(),
  OTP_SECRET: random(),
  SETTINGS_ENCRYPTION_KEY: random(),
  MAIL_MODE: "test",
  REMINDERS_ENABLED: "false",
  WHATSAPP_ENABLED: "false",
  VOICE_CALL_ENABLED: "false",
  GENERAL_AI_QUALITY_APPROVED: "false",
  WORKSHOP_LATITUDE:"33.6531382", WORKSHOP_LONGITUDE:"73.0417772", PICKUP_FEE_PER_KM:"100",
  GOOGLE_MAPS_ENABLED: "false",
  GOOGLE_TRANSLATE_ENABLED: "false",
  CLIENT_URL: url,
});
const master = new Client({ database: "postgres" }),
  password = "Db!" + random().slice(0, 18);
Object.assign(process.env, {
  DATABASE_URL:
    "postgresql://" +
    encodeURIComponent(pg.PGUSER) +
    ":" +
    encodeURIComponent(pg.PGPASSWORD) +
    "@127.0.0.1:" +
    pg.PGPORT +
    "/" +
    pg.PGDATABASE +
    "?sslmode=disable",
  PGSSLMODE: "disable",
});
let db,
  io,
  browser,
  web,
  server,
  created,
  step = "database setup",
  last = "";
const mark = (s) => {
  step = s;
  console.log(s);
};
async function run() {
  await master.connect();
  await master.query("CREATE DATABASE " + dbName);
  created = true;
  const migration = cp.spawnSync(process.execPath, ["database/migrate.js"], {
    cwd: root,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
  assert.equal(
    migration.status,
    0,
    `Migration failed (status=${migration.status}, signal=${migration.signal || "none"}):\n${migration.stdout || ""}${migration.stderr || ""}`,
  );
  db = back("./src/config/db");
  assert.equal(
    (await db.query("SELECT current_database() AS db")).rows[0].db,
    dbName,
  );
  const email = back("./src/integrations/email.service");
  for (const name of Object.keys(email))
    if (name.startsWith("send")) email[name] = async () => {};
  let code;
  let resolveOtpDelivery;
  const otpDelivered = new Promise((resolve) => {
    resolveOtpDelivery = resolve;
  });
  email.sendPasswordResetOtp = async (_, otp) => {
    code = otp;
    resolveOtpDelivery();
  };
  back("./src/integrations/sentiment.service").analyzeWithBert = async () =>
    null;
  back("./src/integrations/translate.service").translateText = async () => {
    throw Error("External translation disabled");
  };
  const app = back("./src/app");
  server = require("node:http").createServer(app);
  io = back("./src/integrations/socket.service").attachSocket(server, app);
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const origin = "http://127.0.0.1:" + server.address().port + "/api";
  const hash = await back("bcrypt").hash(password, 10);
  const ids = {};
  for (const role of [
    "customer",
    "owner",
    "mechanic",
    "administrator",
    "store_manager",
    "other",
  ]) {
    const u = (
      await db.query(
        "INSERT INTO users(full_name,email,phone,password_hash,role_id) SELECT $1,$2,'03000000000',$3,id FROM roles WHERE name=$4 RETURNING id",
        [
          role,
          role + "@example.invalid",
          hash,
          role === "other" ? "customer" : role,
        ],
      )
    ).rows[0];
    ids[role] = u.id;
    if (["customer", "other"].includes(role))
      await db.query("INSERT INTO customers(user_id) VALUES ($1)", [u.id]);
  }
  const seed = async (p, body, role = "owner") => {
    const token = back("./src/config/jwt").createAccessToken({
      id: ids[role],
      role,
      token_version: (
        await db.query("select token_version from users where id=$1", [
          ids[role],
        ])
      ).rows[0].token_version,
    });
    const res = await fetch(origin + "/" + p, {
      method: "POST",
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw Error(p + " " + res.status);
    return (await res.json()).data;
  };
  const svc = await seed("services", {
    name: "Test inspection",
    duration: 60,
    price: 100,
  });
  await seed("packages", {
    name: "Inspection plan",
    duration: 60,
    price: 100,
    serviceIds: [svc.service_id],
  });
  await seed("bays", { name: "Test bay" });
  await seed("workers", { user_id: ids.mechanic, designation: "Mechanic" });
  const manager = "store_manager";
  const part = await seed(
    "inventory/parts",
    {
      sku: "OIL-1",
      name: "Stock oil",
      unit_cost: 10,
      unit_price: 20,
      web_qty: 8,
      workshop_qty: 4,
    },
    manager,
  );
  const category = await seed(
    "store/categories",
    { name: "Oils", slug: "oils" },
    manager,
  );
  await seed(
    "store/products",
    {
      name: "Test oil",
      price: 20,
      sku: "SALE-1",
      slug: "test-oil",
      part_id: part.id,
      category_id: category.id,
    },
    manager,
  );
  mark("Local frontend and Chrome");
  web = cp.spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "dev",
      "--webpack",
      "-H",
      "127.0.0.1",
      "-p",
      String(port),
    ],
    {
      cwd: frontendRoot,
      env: { ...safeEnv, NEXT_TELEMETRY_DISABLED: "1", DAB_API_URL: origin },
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error("startup")), 20000);
    web.stdout.on("data", (s) => {
      const text = s.toString();
      if (/Ready/i.test(text)) {
        clearTimeout(timer);
        resolve();
      }
      if (/Error|Warning/i.test(text)) {
        console.log(
          "Local frontend stdout",
          text.replace(/\?[^\s]*/g, "?[redacted]").slice(0, 180),
        );
      }
    });
    web.on("exit", () => {
      clearTimeout(timer);
      reject(Error("exit"));
    });
    web.stderr.on("data", (s) => {
      const text = s.toString();
      console.log("Local frontend stderr", text.slice(0, 180));
    });
  });
  let frontendReady;
  let frontendFailure;
  const readyDeadline = Date.now() + 60000;
  while (Date.now() < readyDeadline) {
    try {
      frontendReady = await fetch(url, {
        signal: AbortSignal.timeout(5000),
      });
      if (frontendReady.ok) break;
    } catch (error) {
      frontendFailure = error;
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  assert.equal(
    frontendReady?.status,
    200,
    `Local frontend did not finish compiling: ${
      frontendFailure instanceof Error ? frontendFailure.name : "no response"
    }`,
  );
  browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    env: safeEnv,
  });
  const errors = [];
  const open = async () => {
    const p = await browser.newPage({
      viewport: { width: 1280, height: 860 },
      reducedMotion: "reduce",
    });
    p.setDefaultTimeout(9500);
    p.on("pageerror", () => errors.push("page error"));
    p.on("console", (message) => {
      if (
        message.type() === "error" &&
        /tree hydrated|hydration/i.test(message.text())
      )
        errors.push("hydration mismatch");
    });
    p.on("response", (r) => {
      if (r.url().includes("/api/"))
        last = new URL(r.url()).pathname + " " + r.status();
    });
    return p;
  };
  const visit = async (p, view) => {
    const openView = async () => {
      await p.goto(url + "/?view=" + view, { waitUntil: "networkidle" });
      await p.locator('[data-app-ready="true"]').waitFor();
      if (view === "login")
        await p.locator('[data-login-ready="true"]').waitFor();
    };
    try {
      await openView();
    } catch (err) {
      if (!String(err.message).includes("ERR_NETWORK_IO_SUSPENDED")) throw err;
      await p.waitForTimeout(1500);
      await openView();
    }
  };
  const click = (p, name) => (
    (step = name),
    p.getByRole("button", { name, exact: true }).last().click()
  );
  const fill = (p, k, v) =>
    p
      .locator('[name="' + k + '"]')
      .first()
      .fill(v);
  const select = (p, k, v) =>
    p
      .locator('select[name="' + k + '"]')
      .first()
      .selectOption(v || { index: 1 });
  const show = (p, s) => p.getByText(s, { exact: true }).first().waitFor();
  const login = async (role) => {
    const p = await open();
    const consoleErrors = [];
    p.on("console", (message) => {
      if (message.type() === "error") consoleErrors.push("console error");
    });
    p.on("pageerror", () => consoleErrors.push("page error"));
    await visit(p, "login");
    const before = new URL(p.url());
    const safeUrl = (parsed) =>
      parsed.pathname +
      (parsed.search
        ? "?" + [...new Set([...parsed.searchParams.keys()])].join("&")
        : "");
    await click(p, "Create account");
    await p.locator('[name="full_name"]').waitFor();
    await click(p, "Sign in");
    await p.locator('[name="full_name"]').waitFor({ state: "detached" });
    await fill(p, "email", role + "@example.invalid");
    await fill(p, "password", password);
    let resolveLoginResponse;
    let rejectLoginResponse;
    const loginResponsePromise = new Promise((resolve, reject) => {
      resolveLoginResponse = resolve;
      rejectLoginResponse = reject;
    });
    await p.route("**/api/auth/login", async (route) => {
      try {
        const response = await route.fetch();
        const data = await response.json();
        resolveLoginResponse({
          status: response.status(),
          message:
            typeof data?.message === "string" ? data.message : "No message",
        });
        await route.fulfill({
          response,
          body: JSON.stringify(data),
        });
      } catch (error) {
        rejectLoginResponse(error);
        throw error;
      }
    });
    await click(p, "Sign in");
    const response = await waitWithin(
      loginResponsePromise,
      "The login API POST was not observed.",
    );
    const safeMessage = response.message;
    console.log(
      "Login journey",
      role,
      "before",
      safeUrl(before),
      "after-submit",
      safeUrl(new URL(p.url())),
      "POST /api/auth/login",
      response.status,
      safeMessage,
      "browser-errors",
      consoleErrors.length,
    );
    assert.equal(response.status, 200, `Login failed: ${safeMessage}`);
    await p.waitForURL(url + "/", { waitUntil: "domcontentloaded" });
    await p.waitForLoadState("networkidle");
    assert(
      (await p.context().cookies()).some(
        (c) => c.name === "dab_access" && c.httpOnly,
      ),
    );
    const sessionResponse = await p.request.get(url + "/api/users/me");
    assert.equal(sessionResponse.status(), 200, "Authenticated session check failed");
    const session = await sessionResponse.json();
    const expectedRole = role === "other" ? "customer" : role;
    assert.equal(
      session.user?.role,
      expectedRole,
      "Login resolved to the wrong role",
    );
    console.log("Login final URL", safeUrl(new URL(p.url())), "session role", session.user.role);
    return p;
  };
  const size = async (p, width) => {
    await p.setViewportSize({ width, height: 840 });
    await p.waitForTimeout(80);
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    );
  };
  const guest = await open();
  for (const w of [360, 768, 1280]) {
    await visit(guest, "home");
    await size(guest, w);
    await guest.keyboard.press("Tab");
    assert(
      await guest.evaluate(() =>
        document.activeElement.matches(":focus-visible"),
      ),
    );
    if (process.env.DAB_SHOT)
      await guest.screenshot({
        path: process.env.DAB_SHOT + "-home-" + w + ".png",
      });
  }
  await click(guest,"اردو");
  await guest.locator('html[dir="rtl"][lang="ur"]').waitFor();
  await guest.getByText("آپ کی گاڑی۔",{exact:false}).first().waitFor();
  for(const width of [360,768,1280])await size(guest,width);
  await visit(guest,"login");
  await guest.getByRole("heading",{name:"خوش آمدید"}).waitFor();
  await click(guest,"English");
  await guest.locator('html[dir="ltr"]').waitFor();
  mark("Customer sign-up, private test OTP and password reset");
  await visit(guest, "login");
  await click(guest, "Create account");
  await fill(guest, "email", "signup@example.com");
  await fill(guest, "full_name", "Test customer");
  await fill(guest, "phone", "03000000001");
  await select(guest, "role", "customer");
  await fill(guest, "password", password);
  await click(guest, "Register");
  await show(guest, "Welcome back");
  await click(guest, "Forgot password?");
  await click(guest, "Request code");
  await show(guest, "Enter your code");
  await waitWithin(
    otpDelivered,
    "Test OTP delivery did not complete.",
  );
  assert(code);
  await fill(guest, "otp", code);
  const fresh = "New" + password;
  await fill(guest, "new_password", fresh);
  await fill(guest, "confirm_password", fresh);
  await click(guest, "Reset password");
  await show(guest, "Welcome back");
  await fill(guest, "password", fresh);
  await click(guest, "Sign in");
  await guest.waitForURL(url + "/");
  await show(guest, "Set up your garage");
  await guest.close();
  mark("Customer sign-in, vehicle persistence and appointment");
  const c = await login("customer");
  await visit(c, "vehicles");
  await c.getByText("Add a vehicle").click();
  for (const [k, v] of Object.entries({
    make: "Toyota",
    model: "Corolla",
    year: "2022",
    plate_no: "TEST-123",
  }))
    await fill(c, k, v);
  await click(c, "Save vehicle");
  await c.getByText(/Toyota Corolla/).waitFor();
  await c.reload();
  await c.getByText(/Toyota Corolla/).waitFor();
  await visit(c, "book");
  await select(c, "vehicleId");
  await select(c, "packageId");
  await fill(
    c,
    "date",
    new Date(Date.now() + 604800000).toISOString().slice(0, 10),
  );
  await click(c, "Find times");
  await select(c, "startTime");
  await click(c, "Book appointment");
  await click(c, "Confirm");
  await c.waitForURL(/myBookings/);
  await show(c, "Cancel booking");
  await c.locator("summary",{hasText:"Request pickup"}).first().click();
  await fill(c,"address","Test only");
  await fill(c,"latitude","33.6631382");
  await fill(c,"longitude","73.0417772");
  await click(c,"Estimate fee");
  await c.getByText(/PKR 111.*1\.11/).first().waitFor();
  await fill(c,"latitude","33.665");
  assert.equal(await c.getByRole("button",{name:"Request pickup",exact:true}).count(),0);
  mark("Owner confirmation, assignment and mechanic attendance");
  assert.equal(
    (
      await db.query(
        "UPDATE service_bookings SET status='pending' WHERE status='confirmed'",
      )
    ).rowCount,
    1,
  );
  const o = await login("owner");
  await visit(o, "bookings");
  await click(o, "Confirm booking");
  await show(o, "confirmed");
  await o.getByText("Create job card").click();
  await fill(o, "complaint_details", "Test inspection");
  await click(o, "Create job");
  await o.waitForURL(/jobs&id=/);
  await select(o, "workerId");
  await select(o, "bayId");
  await click(o, "Assign job");
  await o.getByText("Assigned", { exact: true }).first().waitFor();
  const job = o.url();
  const m = await login("mechanic");
  await click(m, "Check in");
  await m.locator("form [role=status]").first().waitFor();
  await visit(m, "assigned");
  await m.getByRole("link", { name: /Open job/ }).click();
  step = "subscribe";
  io.on("connection", (socket) =>
    socket.on("join_job", () => console.log("Live repair socket join")),
  );
  c.on("response", (r) => {
    if (r.url().includes("/events/"))
      console.log(
        "Live repair stream",
        r.status(),
        r.headers()["content-encoding"],
      );
  });
  c.on("request", (r) => {
    if (r.url().includes("/events/")) console.log("Live repair request");
  });
  await c.goto(job);
  await show(c, "Live updates connected");
  mark("Live repair update and ownership denial");
  await select(m, "newStatus", "Inspection");
  await click(m, "Change status");
  await click(m, "Confirm");
  await c.locator(".repair-track [aria-current=step]").filter({hasText:"Inspection"}).waitFor();
  const other = await login("other");
  await other.goto(job);
  await other.getByRole("alert").first().waitFor();
  assert.equal((await other.request.get(url + "/api/jobs/1")).status(), 403);
  assert.equal((await c.request.get(url + "/api/users")).status(), 403);
  await other.close();
  mark("Mechanic inspection and Store Manager parts issue");
  const s = await login(manager);
  await m.locator("summary").filter({ hasText: "Inspection" }).click();
  await fill(m, "component", "Oil filter");
  await fill(m, "condition", "Replace");
  await click(m, "Save inspection");
  await m.getByText("Replace", { exact: true }).first().waitFor();
  await visit(m, "requests");
  await select(m, "job_card_id");
  await select(m, "part_id");
  await fill(m, "quantity", "1");
  await click(m, "Request part");
  await show(m, "Pending");
  await click(m,"Cancel request");await click(m,"Confirm");await show(m,"Cancelled");
  await select(m,"job_card_id");await select(m,"part_id");await fill(m,"quantity","1");await click(m,"Request part");await show(m,"Pending");
  await visit(s, "requests");
  await select(s, "decision", "approve");
  await click(s, "Submit decision");
  await click(s, "Confirm");
  await show(s, "Issued");
  assert.equal(
    (
      await db.query("select workshop_qty from inventory where part_id=$1", [
        part.id,
      ])
    ).rows[0].workshop_qty,
    3,
  );
  await m.goto(job.replace("view=jobs", "view=assigned"));
  mark("Customer invoice generation and workshop payment");
  for (const next of ["In-Repair", "Quality-Check", "Completed"]) {
    await select(m, "newStatus", next);
    await click(m, "Change status");
    await click(m, "Confirm");
    await m.getByText(next, { exact: true }).first().waitFor();
  }
  await m.locator("summary",{hasText:"Maintenance corrections"}).click();
  await fill(m,"correction","Test only clarification");
  await click(m,"Append correction");await click(m,"Confirm");
  await m.getByText("Test only clarification",{exact:true}).first().waitFor();
  await c.goto(job);
  await c.locator("summary",{hasText:"Maintenance corrections"}).click();
  await c.getByText("Test only clarification",{exact:true}).first().waitFor();
  assert.equal(await c.locator('input[name="correction"]').count(),0);
  await visit(m,"attendance");await m.getByText(/Still checked in/).first().waitFor();
  await visit(o,"workforce");await click(o,"Shifts");await o.getByText(/Still checked in/).first().waitFor();
  await click(o,"Closed jobs");await o.getByRole("link",{name:/Open job/}).first().waitFor()
  await visit(c,"jobs");await click(c,"Closed job archive");await c.getByRole("link",{name:/Open job/}).first().waitFor()
  await visit(o, "invoices");
  await o.getByRole("link", { name: /Invoice #/ }).click();
  await fill(o, "amount_paid", "120");
  await select(o, "payment_method", "Cash");
  await click(o, "Record workshop payment");
  await click(o, "Confirm");
  await o.locator("form [role=status]").first().waitFor();
  const pdf = await c.request.get(url + "/api/invoices/1/pdf");
  assert.equal(pdf.status(), 200);
  assert.match(pdf.headers()["content-type"], /pdf/);
  mark("Customer reminders");
  await visit(c, "reminders");
  await fill(c, "service_type", "Service follow up");
  await fill(
    c,
    "due_date",
    new Date(Date.now() + 864000000).toISOString().slice(0, 10),
  );
  await click(c, "Add reminder");
  await show(c, "Service follow up");
  mark("Catalogue, cart, order and manager payment");
  await visit(c, "store");
  await c.getByText("Details & fit", { exact: false }).first().click();
  await click(c, "Set cart quantity");
  await fill(c, "delivery_address", "Test address Islamabad");
  await select(c, "payment_method", "COD");
  await click(c, "Place order");
  await click(c, "Confirm");
  await c.waitForURL(/myOrders&id=/);
  await show(c, "Cancel order");

  await visit(s, "orders");
  await s
    .getByText(/Open order/)
    .first()
    .click();
  await click(s, "Record Payment");
  await click(s, "Confirm");
  await s.getByText("Paid", { exact: true }).first().waitFor();
  await c.reload();
  await c.getByText("Paid", { exact: true }).first().waitFor();
  assert.equal(
    await c.getByRole("button", { name: "Cancel order" }).count(),
    0,
  );
  mark("Order fulfilment and review moderation");
  for (const status of ["Packed", "Dispatched", "Delivered"]) {
    await click(s, "Mark " + status);
    await click(s, "Confirm");
    await s
      .locator("main")
      .getByText(status, { exact: true })
      .first()
      .waitFor();
  }
  await c.reload();
  await c.getByText("Review Test oil").click();
  await select(c, "rating", "5");
  await fill(c, "comment", "Correct fit");
  await click(c, "Post review");
  await click(c, "Confirm");
  await c
    .getByText(/View my reviews/)
    .first()
    .waitFor();
  await visit(s, "reviews");
  await fill(s, "reason", "Please check");
  await click(s, "Flag review");
  await s
    .getByRole("button", { name: "Flag review" })
    .waitFor({ state: "hidden" });
  assert.equal(await s.getByRole("button", { name: "Hide review" }).count(), 0);
  await visit(o, "reviews");
  await click(o, "Hide review");
  await click(o, "Confirm");
  await show(o, "No records found.");
  await click(o, "Show hidden reviews");
  await click(o, "Restore review");
  await click(o, "Confirm");
  await show(o, "No records found.");
  const a = await login("administrator");
  await visit(a,"settings");
  const keyCard=a.locator("section").filter({has:a.getByRole("heading",{name:"maps.api_key",exact:true})}).last()
  const testKey=random()
  await keyCard.locator('input[name="credential"]').fill(testKey)
  await keyCard.getByRole("button",{name:"Save private key"}).click();await click(a,"Confirm")
  await keyCard.getByText(/value hidden/).waitFor()
  assert.equal((await keyCard.locator('input[name="credential"]').inputValue()).length,0)
  assert(!(await (await a.request.get(url+"/api/settings")).text()).includes(testKey))
  await keyCard.getByRole("button",{name:"Remove stored key"}).click();await click(a,"Confirm")
  await keyCard.getByText("No saved key").waitFor()
  mark("Assistant booking confirmation");
  const adminSettings = await a.request.put(url + "/api/settings", {
    headers: { origin: url, "x-dab": "1" },
    data: {
      settings: {
        "agents.general.enabled": true,
        "agents.booking.enabled": true,
      },
    },
  });
  assert.equal(adminSettings.status(), 200);
  await visit(c, "assistant");
  await fill(c, "content", "Opening hours");
  const hoursResponse = c.waitForResponse(
    (response) =>
      response.request().method() === "POST" &&
      new URL(response.url()).pathname === "/api/agents/general/message",
    { timeout: 20000 },
  );
  await click(c, "Send");
  const hoursResult = await hoursResponse;
  assert.equal(hoursResult.status(), 200);
  assert.match((await hoursResult.json()).reply, /9:00 AM to 7:00 PM/);
  await c
    .locator('[aria-live="polite"]')
    .getByText(/9:00 AM to 7:00 PM/)
    .waitFor();
  await fill(c, "content", "Packages");
  await click(c, "Send");
  await c.getByText(/Inspection plan - PKR/).waitFor();
  await click(c, "Start booking dialogue");
  await fill(
    c,
    "content",
    "Please book Inspection plan for TEST-123 tomorrow at 2 pm at the workshop",
  );
  await click(c, "Send");
  await click(c, "Reserve appointment");
  await click(c, "Confirm");
  await c.getByText(/View booked appointment/).waitFor();
  mark("Responsive role views and access control");
  for (const [p, views] of [
    [
      c,
      [
        "garage",
        "myBookings",
        "myOrders",
        "profile",
        "notifications",
        "reviews",
        "reminders",
        "assistant",
        "jobs",
        "invoices",
        "vehicles",
        "services",
      ],
    ],
    [
      o,
      [
        "dashboard",
        "accounts",
        "workforce",
        "expenses",
        "reports",
        "inventory",
        "orders",
        "pickups",
        "jobs",
        "bookings",
      ],
    ],
    [s, ["stock", "inventory", "requests", "store", "transactions", "reviews"]],
    [m, ["shift", "attendance", "assigned", "requests", "schedule"]],
    [a, ["settings", "accounts", "audit"]],
  ]) {
    for (const view of views) {
      await visit(p, view);
      if (await p.locator("main [role=alert]").count())
        errors.push(view + " " + last);
      for (const w of [360, 768, 1280]) {
        try {
          await size(p, w);
        } catch {
          errors.push(view + " " + w);
        }
      }
    }
  }
  await visit(c, "logout");
  await click(c, "Sign out");
  await c.waitForURL(url + "/");
  assert.equal(
    (await c.context().cookies()).some((cookie) => cookie.name === "dab_access"),
    false,
    "Logout must clear the HttpOnly access cookie",
  );
  assert.equal((await c.request.get(url + "/api/users/me")).status(), 401);
  if (errors.length) throw Error(errors.join(", "));
  mark("PASS");
}
run()
  .catch((err) => {
    console.error(
      "FAIL",
      step,
      last,
      err.name,
      String(err.message)
        .split("\n")[0]
        .replace(/[^a-z0-9 ,/_.:-]/gi, "")
        .slice(0, 300),
    );
    process.exitCode = 1;
  })
  .finally(async () => {
    await browser?.close();
    web?.kill();
    io?.close();
    server?.close();
    await db?.end();
    if (created) {
      await master.query("DROP DATABASE " + dbName + " WITH (FORCE)");
      console.log("Removed isolated database");
    }
    await master.end();
  });
