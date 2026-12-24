// Local presentation only. Never load the normal server or its reminder scheduler.
const fs = require("node:fs"),
  path = require("node:path"),
  crypto = require("node:crypto"),
  cp = require("node:child_process");
const root = path.resolve(__dirname, "../../backend"),
  back = require("node:module").createRequire(path.join(root, "package.json"));
const e = back("dotenv").parse(fs.readFileSync(path.join(root, ".env")));
const assert = require("node:assert/strict");
assert(["localhost", "127.0.0.1"].includes(e.PGHOST));
const dir = path.join(
  process.env.LOCALAPPDATA || require("node:os").homedir(),
  "DAB-Automotive-LocalDemo",
);
const config = path.join(dir, "instance.json"),
  logins = path.join(dir, "Logins.txt");
const random = () => crypto.randomBytes(32).toString("hex");
const dbName = "dab_demo_" + crypto.randomBytes(6).toString("hex");
const { Client } = back("pg");
const fresh = !fs.existsSync(config);
const state = fresh
  ? { database: dbName, key: random() }
  : JSON.parse(fs.readFileSync(config, "utf8"));
assert(
  /^dab_demo_[0-9a-f]{12}$/.test(state.database) &&
    state.database !== e.PGDATABASE,
);
Object.assign(process.env, {
  PGHOST: "127.0.0.1",
  PGPORT: e.PGPORT,
  PGUSER: e.PGUSER,
  PGPASSWORD: e.PGPASSWORD,
  PGDATABASE: state.database,
  PGOPTIONS: "-c search_path=public",
  NODE_ENV: "test",
  DAB_LOCAL_DEMO: "1",
  CLIENT_URL: "http://127.0.0.1:3200",
  JWT_SECRET: random(),
  OTP_SECRET: random(),
  SETTINGS_ENCRYPTION_KEY: state.key,
  MAIL_MODE: "test",
  REMINDERS_ENABLED: "false",
  WHATSAPP_ENABLED: "false",
  VOICE_CALL_ENABLED: "false",
  GENERAL_AI_QUALITY_APPROVED: "false",
  GOOGLE_MAPS_ENABLED: "false",
  GOOGLE_TRANSLATE_ENABLED: "false",
  WORKSHOP_LATITUDE: "",
  WORKSHOP_LONGITUDE: "",
});
const roles = [
  "customer",
  "mechanic",
  "store_manager",
  "owner",
  "administrator",
];
let created = false;
let stage = "initialization",
  web,
  server,
  io,
  db;
async function start() {
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  if (fresh) {
    assert(!fs.existsSync(logins));
    const master = new Client({ database: "postgres" });
    await master.connect();
    try {
      await master.query("CREATE DATABASE " + dbName + " TEMPLATE template0");
      created = true;
    } finally {
      await master.end();
    }
  }
  stage = "migrations";
  const migration = cp.spawnSync(process.execPath, ["database/migrate.js"], {
    cwd: root,
    encoding: "utf8",
  });
  assert.equal(migration.status, 0);
  db = back("./src/config/db");
  assert.equal(
    (await db.query("select current_database() as n")).rows[0].n,
    state.database,
  );
  const mail = back("./src/integrations/email.service");
  for (const k of Object.keys(mail))
    if (k.startsWith("send"))
      mail[k] = async () => {
        throw Error("Delivery disabled");
      };
  back("./src/integrations/sentiment.service").analyzeWithBert = async () =>
    null;
  back("./src/integrations/translate.service").translateText = async () => {
    throw Object.assign(Error("Translation disabled in demo"), {
      statusCode: 503,
    });
  };
  const app = back("./src/app");
  server = require("node:http").createServer(app);
  io = back("./src/integrations/socket.service").attachSocket(server, app);
  await new Promise((resolve, reject) =>
    server.once("error", reject).listen(0, "127.0.0.1", resolve),
  );
  const origin = "http://127.0.0.1:" + server.address().port + "/api";
  if (fresh) {
    const tokens = {},
      ids = {},
      lines = [
        "DAB • LOCAL DEMO ONLY • http://127.0.0.1:3200",
        "Synthetic accounts. Do not submit or share this file.",
      ];
    stage = "demo accounts";
    for (const role of roles) {
      const email = role + "@example.invalid",
        password = "Demo!" + random().slice(0, 20);
      const u = (
        await db.query(
          "INSERT INTO users(full_name,email,phone,password_hash,role_id) SELECT $1,$2,'03000000000',$3,id FROM roles WHERE name=$4 RETURNING id,token_version",
          [
            "Demo " + role.replace("_", " "),
            email,
            await back("bcrypt").hash(password, 12),
            role,
          ],
        )
      ).rows[0];
      ids[role] = u.id;
      tokens[role] = back("./src/config/jwt").createAccessToken(u);
      lines.push("", role, email, password);
    }
    async function call(role, endpoint, data, method = "POST") {
      stage = endpoint;
      const res = await fetch(origin + "/" + endpoint, {
        method,
        headers: {
          Authorization: "Bearer " + tokens[role],
          "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw Object.assign(Error(), { code: res.status });
      return (await res.json()).data;
    }
    const owner = (p, d) => call("owner", p, d),
      user = (p, d) => call("customer", p, d),
      store = (p, d) => call("store_manager", p, d);
    await call(
      "administrator",
      "settings",
      {
        settings: {
          "agents.booking.enabled": true,
          "agents.general.enabled": true,
        },
      },
      "PUT",
    );
    await user("customers/me", { city: "Demo city" });
    const v = await user("vehicles", {
      plate_no: "DEMO-101",
      make: "Toyota",
      model: "Corolla",
      year: 2022,
      mileage: 12000,
    });
    const w = await owner("workers", {
      user_id: ids.mechanic,
      designation: "Mechanic",
    });
    await owner("bays", { name: "Demo bay A" });
    await owner("bays", { name: "Demo bay B" });
    let first;
    for (const [name, duration, price] of [
      ["Oil change", 45, 1200],
      ["Brake inspection", 60, 1500],
      ["Engine check", 90, 2400],
    ]) {
      const svc = await owner("services", { name, duration, price });
      const pkg = await owner("packages", {
        name: name + " plan",
        duration,
        price,
        serviceIds: [svc.service_id],
      });
      first ||= pkg;
    }
    const booking = await user("bookings", {
      vehicleId: v.vehicle_id,
      packageId: first.package_id,
      startTime:
        new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10) +
        "T11:00:00+05:00",
    });
    const job = await owner("jobs/create", {
      booking_id: booking.booking_id,
      vehicle_id: v.vehicle_id,
      complaint_details: "Routine maintenance on demo vehicle",
    });
    await call(
      "owner",
      "jobs/" + job.id + "/assign",
      { workerId: w.id },
      "PUT",
    );
    const group = await store("store/categories", {
      name: "Maintenance",
      slug: "maintenance",
    });
    for (const [i, name] of [
      "Oil filter",
      "Air filter",
      "Brake pads",
    ].entries()) {
      const price = 500 * (i + 1);
      const part = await store("inventory/parts", {
        name,
        sku: "DEMO-" + i,
        unit_cost: price / 2,
        unit_price: price,
        web_qty: 12,
        workshop_qty: 10,
        low_stock_threshold: 3,
      });
      const product = await store("store/products", {
        category_id: group.id,
        part_id: part.id,
        name,
        sku: "PART-" + i,
        slug: "part-" + i,
        price,
        compatibility: [
          { make: v.make, model: v.model, year_from: 2020, year_to: 2023 },
        ],
      });
      if (!i)
        await call(
          "customer",
          "store/cart/items/" + product.id,
          { quantity: 1 },
          "PUT",
        );
    }
    await user("store/checkout", {
      delivery_address: "Demo delivery address",
      payment_method: "COD",
      idempotency_key: random().slice(0, 24),
    });
    fs.writeFileSync(logins, lines.join("\n"), { flag: "wx", mode: 0o600 });
    fs.writeFileSync(config, JSON.stringify(state), {
      flag: "wx",
      mode: 0o600,
    });
  }
  if (process.argv.includes("--prepare")) {
    console.log("Demo prepared");
    process.exit(0);
  }
  stage = "frontend";
  const safe = Object.fromEntries(
    Object.entries(process.env).filter(([k]) =>
      /^(PATH|SystemRoot|TEMP|TMP|USERPROFILE|LOCALAPPDATA|APPDATA|COMSPEC|WINDIR|PATHEXT|PROGRAMFILES.*)$/i.test(
        k,
      ),
    ),
  );
  web = cp.spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "start",
      "-H",
      "127.0.0.1",
      "-p",
      "3200",
    ],
    {
      cwd: path.resolve(__dirname, ".."),
      windowsHide: true,
      env: {
        ...safe,
        DAB_API_URL: origin,
        DAB_DEMO: "1",
        NEXT_TELEMETRY_DISABLED: "1",
      },
      stdio: "ignore",
    },
  );
  web.on("exit", () => process.exit(0));
  console.log("Local demo on port 3200. Open Logins.txt privately in " + dir);
}
for (const sig of ["SIGINT", "SIGTERM"])
  process.once(sig, () => {
    web?.kill();
    process.exit(0);
  });
start().catch(async (err) => {
  if (created && !fs.existsSync(config)) {
    await db?.end();
    const master = new Client({ database: "postgres" });
    await master.connect();
    try {
      await master.query("DROP DATABASE " + dbName);
    } finally {
      await master.end();
    }
  }
  console.error("Demo failed at", stage, err.code || err.name);
  process.exit(1);
});
