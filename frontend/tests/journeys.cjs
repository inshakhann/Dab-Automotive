// Run after npm run build. The test creates its own local database and drops it on exit.
const path = require("node:path"),
  cp = require("node:child_process"),
  crypto = require("node:crypto"),
  fs = require("node:fs"),
  assert = require("node:assert/strict");
const root = path.resolve(__dirname, "../../backend"),
  back = require("node:module").createRequire(path.join(root, "package.json"));
const { chromium } = require("playwright-core"),
  { Client } = back("pg");
const random = () => crypto.randomBytes(32).toString("hex");
const dbName = "journey_" + random().slice(0, 14) + "_test";
const e = back("dotenv").parse(
  fs.readFileSync(process.env.DAB_TEST_ENV_FILE || path.join(root, ".env")),
);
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
  GOOGLE_MAPS_ENABLED: "false",
  GOOGLE_TRANSLATE_ENABLED: "false",
  CLIENT_URL: url,
});
const master = new Client({ database: "postgres" }),
  password = "Db!" + random().slice(0, 18);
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
  });
  assert.equal(migration.status, 0);
  db = back("./src/config/db");
  assert.equal(
    (await db.query("SELECT current_database() AS db")).rows[0].db,
    dbName,
  );
  const email = back("./src/integrations/email.service");
  for (const name of Object.keys(email))
    if (name.startsWith("send")) email[name] = async () => {};
  let code;
  email.sendPasswordResetOtp = async (_, otp) => {
    code = otp;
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
  mark("Production frontend and Chrome");
  web = cp.spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "start",
      "-H",
      "127.0.0.1",
      "-p",
      String(port),
    ],
    {
      cwd: path.resolve(__dirname, ".."),
      env: { ...safeEnv, NEXT_TELEMETRY_DISABLED: "1", DAB_API_URL: origin },
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error("startup")), 20000);
    web.stdout.on("data", (s) => {
      if (/Ready/i.test(s)) {
        clearTimeout(timer);
        resolve();
      }
    });
    web.on("exit", () => {
      clearTimeout(timer);
      reject(Error("exit"));
    });
    web.stderr.on("data", (s) =>
      console.log(
        "Production frontend diagnostic",
        s
          .toString()
          .match(/(TypeError|Error|ReferenceError): [a-zA-Z ._]+/)?.[0]
          ?.slice(0, 90),
      ),
    );
  });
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
    p.on("response", (r) => {
      if (r.url().includes("/api/"))
        last = new URL(r.url()).pathname + " " + r.status();
    });
    return p;
  };
  const visit = async (p, view) => {
    const openView = () =>
      p.goto(url + "/?view=" + view, { waitUntil: "networkidle" });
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
    await visit(p, "login");
    await fill(p, "email", role + "@example.invalid");
    await fill(p, "password", password);
    await click(p, "Sign in");
    await p.waitForURL(url + "/");
    await p.waitForLoadState("networkidle");
    assert(
      (await p.context().cookies()).some(
        (c) => c.name === "dab_access" && c.httpOnly,
      ),
    );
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
  await click(guest, "اردو");
  await guest.locator('html[dir="rtl"][lang="ur"]').waitFor();
  await guest.getByText("آپ کی گاڑی۔", { exact: false }).first().waitFor();
  for (const width of [360, 768, 1280]) await size(guest, width);
  await visit(guest, "login");
  await guest.getByRole("heading", { name: "خوش آمدید" }).waitFor();
  await click(guest, "English");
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
  await show(guest, "Save profile");
  await guest.close();
  const c = await login("customer");
  await visit(c, "accounts");
  await show(c, "This area is unavailable for your account.");
  assert.equal((await c.request.get(url + "/api/users")).status(), 403);
  mark("Owner dashboard and account management");
  const o = await login("owner");
  await o
    .getByRole("heading", { name: "Profit & loss", exact: true })
    .waitFor();
  for (const view of ["accounts", "expenses", "reports"]) {
    await visit(o, view);
    assert.equal(await o.locator("main [role=alert]").count(), 0);
  }
  mark("Administrator settings and audit");
  const a = await login("administrator");
  await visit(a, "settings");
  const keyCard = a
    .locator("section")
    .filter({
      has: a.getByRole("heading", { name: "maps.api_key", exact: true }),
    })
    .last();
  const testKey = random();
  await keyCard.locator('input[name="credential"]').fill(testKey);
  await keyCard.getByRole("button", { name: "Save private key" }).click();
  await click(a, "Confirm");
  await keyCard.getByText(/value hidden/).waitFor();
  assert.equal(
    (await keyCard.locator('input[name="credential"]').inputValue()).length,
    0,
  );
  assert(
    !(await (await a.request.get(url + "/api/settings")).text()).includes(
      testKey,
    ),
  );
  await keyCard.getByRole("button", { name: "Remove stored key" }).click();
  await click(a, "Confirm");
  await keyCard.getByText("No saved key").waitFor();
  await visit(a, "audit");
  assert.equal(await a.locator("main [role=alert]").count(), 0);
  await visit(c, "logout");
  await click(c, "Sign out");
  await c.waitForURL(url + "/");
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
