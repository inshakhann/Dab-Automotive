const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { isDate, checkDateRange } = require("../src/common/validation");
const { toMinor, fromMinor } = require("../src/common/money");
const { encryptSecret, decryptSecret } = require("../src/config/encryption");
const { validateSetting } = require("../src/modules/settings/settings.service");
process.env.SETTINGS_ENCRYPTION_KEY = crypto.randomBytes(32).toString("hex");
process.env.OBJECT_STORAGE_ENABLED = "false";
const storage = require("../src/integrations/storage.service");

test("local upload storage saves, reads and deletes files", async () => {
  const saved = await storage.saveUpload({
    originalname: "photo.png",
    mimetype: "image/png",
    buffer: Buffer.from([137,80,78,71,13,10,26,10]),
  });
  const stored = await storage.getUpload(saved.filename);
  assert.equal(stored.contentType, "image/png");
  assert.equal(require("node:fs").existsSync(stored.localPath), true);
  await storage.deleteUpload(saved.filename);
  assert.equal(require("node:fs").existsSync(stored.localPath), false);
});
test("calendar validation catches rollover, zero years and non-string values", () => {
  for (const value of [
    "2026-02-29",
    "2026-04-31",
    "0000-01-01",
    "2026-1-01",
    null,
    [],
    {},
  ])
    assert.equal(isDate(value), false);
  for (const value of ["2024-02-29", "2026-11-26", "9999-12-31"])
    assert.equal(isDate(value), true);
  assert.throws(
    () => checkDateRange({ start_date: "2026-11-27", end_date: "2026-11-26" }),
    { statusCode: 400 },
  );
});
test("money arithmetic is exact for decimals, negative values and large sums", () => {
  assert.equal(fromMinor(toMinor("0.10") + toMinor("0.20")), "0.30");
  assert.equal(fromMinor(toMinor("10.01") - toMinor("12.30")), "-2.29");
  assert.equal(fromMinor(toMinor("999999999999.99") + 1n), "1000000000000.00");
  for (const value of ["1e3", "NaN", "1.001", 5])
    assert.throws(() => toMinor(value));
});
test("encryption uses random IVs and rejects tampering, wrong keys and swapped settings", () => {
  const one = encryptSecret("maps.api_key", "test-only-secret");
  const two = encryptSecret("maps.api_key", "test-only-secret");
  assert.notEqual(one, two);
  assert.ok(!one.includes("test-only-secret"));
  assert.equal(decryptSecret("maps.api_key", one), "test-only-secret");
  assert.throws(() => decryptSecret("translate.api_key", one));
  const parts = one.split(":");
  const ciphertext = Buffer.from(parts[3], "base64");
  ciphertext[0] ^= 1;
  parts[3] = ciphertext.toString("base64");
  assert.throws(() => decryptSecret("maps.api_key", parts.join(":")));
  const original = process.env.SETTINGS_ENCRYPTION_KEY;
  process.env.SETTINGS_ENCRYPTION_KEY = crypto.randomBytes(32).toString("hex");
  assert.throws(() => decryptSecret("maps.api_key", one));
  process.env.SETTINGS_ENCRYPTION_KEY = original;
});
test("setting catalog rejects unknown keys, masked secrets, string booleans and credential URLs", () => {
  for (const [key, value] of [
    ["unknown", "x"],
    ["maps.api_key", "********"],
    ["agents.booking.enabled", "true"],
    ["agents.reminder.interval_minutes", 0],
    ["bert.base_url", "https://user:pass@example.com"],
    ["bert.base_url", "https://example.com?api_key=secret"],
    ["workshop.timezone", "Not/AZone"],
  ])
    assert.throws(() => validateSetting(key, value), { statusCode: 400 });
  for (const [key, value] of [
    ["maps.api_key", null],
    ["agents.booking.enabled", true],
    ["bert.base_url", "http://localhost:8000"],
    ["agents.reminder.interval_minutes", 60],
    ["workshop.timezone", "Asia/Karachi"],
  ])
    assert.doesNotThrow(() => validateSetting(key, value));
});
test("OpenAPI document validates the unified core API documentation", async () => {
  const parser = require("@apidevtools/swagger-parser");
  const spec = await parser.validate(require("../docs/openapi.json"));
  assert.equal(spec.openapi, "3.0.3");
  assert.equal(
    Object.values(spec.paths).reduce(
      (count, path) => count + Object.keys(path).length,
      0,
    ),
    147,
  );
  const corrections = spec.paths["/workshop/jobs/{id}/corrections"];
  assert.ok(corrections.get && corrections.post);
  assert.equal(corrections.delete, undefined);
});

test("local setup preserves existing secrets and database credentials", () => {
  const fs = require("node:fs");
  const os = require("node:os");
  const path = require("node:path");
  const vm = require("node:vm");
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "dab-setup-test-"));
  fs.mkdirSync(path.join(temp, "scripts"));
  try {
    fs.writeFileSync(
      path.join(temp, ".env"),
      "PGDATABASE=keep_this_database\nPGPASSWORD=keep-this-test-password\nJWT_SECRET=keep-existing-test-jwt\nOTP_SECRET=keep-existing-test-otp\n",
    );
    vm.runInNewContext(
      fs.readFileSync(
        path.join(__dirname, "../scripts/setup-local.js"),
        "utf8",
      ),
      {
        require,
        __dirname: path.join(temp, "scripts"),
        console: { log() {} },
      },
    );
    const values = require("dotenv").parse(
      fs.readFileSync(path.join(temp, ".env")),
    );
    assert.equal(values.PGDATABASE, "keep_this_database");
    assert.equal(values.PGPASSWORD, "keep-this-test-password");
    assert.equal(values.JWT_SECRET, "keep-existing-test-jwt");
    assert.equal(values.OTP_SECRET, "keep-existing-test-otp");
    assert.match(values.SETTINGS_ENCRYPTION_KEY, /^[a-f0-9]{64}$/);
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
});

test("authentication hashes passwords and signs tokens using repository results", async () => {
  const Module = require("node:module");
  const repositoryPath = require.resolve("../src/modules/auth/auth.repository");
  const jwtPath = require.resolve("../src/config/jwt");
  const servicePath = require.resolve("../src/modules/auth/auth.service");
  const previousRepository = require.cache[repositoryPath];
  const previousJwt = require.cache[jwtPath];
  const previousService = require.cache[servicePath];
  const previousSecret = process.env.JWT_SECRET;
  const secret = crypto.randomBytes(32).toString("hex");
  const password = "AuthenticationTest@2026";
  const bcrypt = require("bcrypt");
  const storedUser = {
    id: 9123,
    full_name: "Unit Test User",
    email: "auth-unit@example.test",
    phone: "03000000000",
    role: "customer",
    status: "active",
    token_version: 0,
    failed_login_attempts: 0,
    locked_until: null,
    preferred_language: "en",
  };
  let inserted;
  const repository = {
    findRoleByName: async (name) => ({ id: 1, name }),
    createUser: async (data) => {
      inserted = data;
      storedUser.password_hash = data.password_hash;
      return {
        id: storedUser.id,
        full_name: data.full_name,
        email: data.email,
        phone: data.phone,
        status: data.status,
      };
    },
    withLoginUser: async (email, action) =>
      action(email === storedUser.email ? storedUser : null, {}),
    updateLoginState: async (_client, _id, failedAttempts) => {
      storedUser.failed_login_attempts = failedAttempts;
    },
  };

  process.env.JWT_SECRET = secret;
  delete require.cache[jwtPath];
  delete require.cache[servicePath];
  const fakeRepositoryModule = new Module(repositoryPath, module);
  fakeRepositoryModule.filename = repositoryPath;
  fakeRepositoryModule.loaded = true;
  fakeRepositoryModule.exports = repository;
  require.cache[repositoryPath] = fakeRepositoryModule;

  try {
    const authService = require(servicePath);
    const registration = await authService.registerUser({
      full_name: storedUser.full_name,
      email: storedUser.email,
      phone: storedUser.phone,
      password,
    });

    assert.equal(registration.role, "customer");
    assert.notEqual(inserted.password_hash, password);
    assert.equal(await bcrypt.compare(password, inserted.password_hash), true);

    const result = await authService.loginUser({
      email: storedUser.email,
      password,
    });
    assert.equal(result.user.id, storedUser.id);
    const claims = require("jsonwebtoken").verify(result.access_token, secret, {
      algorithms: ["HS256"],
      issuer: "dab-automotive",
      audience: "dab-api",
    });
    assert.equal(claims.sub, String(storedUser.id));
    assert.equal(claims.token_version, storedUser.token_version);

    const wrongPassword = await authService.loginUser({
      email: storedUser.email,
      password: "WrongPassword@2026",
    });
    assert.equal(wrongPassword.error.status, 401);

    const missingUser = await authService.loginUser({
      email: "missing@example.test",
      password,
    });
    assert.equal(missingUser.error.status, 401);
  } finally {
    delete require.cache[servicePath];
    delete require.cache[jwtPath];
    if (previousRepository) require.cache[repositoryPath] = previousRepository;
    else delete require.cache[repositoryPath];
    if (previousJwt) require.cache[jwtPath] = previousJwt;
    if (previousService) require.cache[servicePath] = previousService;
    if (previousSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousSecret;
  }
});

test("auth rate limiting ignores untrusted forwarded addresses and allowlists proxies", async () => {
  const previousJwtSecret = process.env.JWT_SECRET;
  const previousMailMode = process.env.MAIL_MODE;
  const previousOtpSecret = process.env.OTP_SECRET;
  const previousProxyHops = process.env.TRUST_PROXY_HOPS;
  const previousTrustedProxies = process.env.TRUSTED_PROXY_CIDRS;
  const appModulePath = require.resolve("../src/app");
  const previousAppModule = require.cache[appModulePath];
  delete require.cache[appModulePath];
  process.env.JWT_SECRET = crypto.randomBytes(32).toString("hex");
  process.env.MAIL_MODE = "test";
  process.env.OTP_SECRET = crypto.randomBytes(32).toString("hex");
  delete process.env.TRUST_PROXY_HOPS;
  delete process.env.TRUSTED_PROXY_CIDRS;
  let server;

  try {
    const app = require("../src/app");
    assert.equal(app.get("trust proxy"), false);

    server = await new Promise((resolve) => {
      const instance = app.listen(0, "127.0.0.1", () => resolve(instance));
    });

    const url = `http://127.0.0.1:${server.address().port}/api/auth/register`;
    const request = (forwardedFor) =>
      fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Forwarded-For": forwardedFor,
        },
        body: "{}",
      });

    for (let attempt = 1; attempt <= 30; attempt += 1) {
      const response = await request(
        `198.51.100.${attempt}, 203.0.113.10`,
      );
      assert.equal(response.status, 400);
    }

    assert.equal(
      (await request("192.0.2.50, 203.0.113.10")).status,
      429,
    );
    assert.equal(
      (await request("192.0.2.50, 203.0.113.11")).status,
      429,
    );

    delete require.cache[appModulePath];
    process.env.TRUSTED_PROXY_CIDRS = "not-a-proxy";
    assert.throws(
      () => require("../src/app"),
      /TRUSTED_PROXY_CIDRS must contain valid proxy IPs or CIDRs/,
    );
    delete require.cache[appModulePath];
    process.env.TRUSTED_PROXY_CIDRS = "203.0.113.0/24";
    const configuredApp = require("../src/app");
    const trustProxy = configuredApp.get("trust proxy fn");
    assert.equal(trustProxy("203.0.113.11", 0), true);
    assert.equal(trustProxy("192.0.2.50", 0), false);
  } finally {
    if (server) {
      await new Promise((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
    }
    if (previousJwtSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousJwtSecret;
    if (previousMailMode === undefined) delete process.env.MAIL_MODE;
    else process.env.MAIL_MODE = previousMailMode;
    if (previousOtpSecret === undefined) delete process.env.OTP_SECRET;
    else process.env.OTP_SECRET = previousOtpSecret;
    if (previousProxyHops === undefined) delete process.env.TRUST_PROXY_HOPS;
    else process.env.TRUST_PROXY_HOPS = previousProxyHops;
    if (previousTrustedProxies === undefined) delete process.env.TRUSTED_PROXY_CIDRS;
    else process.env.TRUSTED_PROXY_CIDRS = previousTrustedProxies;
    delete require.cache[appModulePath];
    if (previousAppModule) require.cache[appModulePath] = previousAppModule;
  }
});

test("auth diagnostics record a validated relation for PostgreSQL 42P01", () => {
  const { logAuthDatabaseError } = require("../src/modules/auth/auth.diagnostics");
  const originalError = console.error;
  const logs = [];
  console.error = (...args) => logs.push(args);

  try {
    logAuthDatabaseError("auth.register", {
      code: "42P01",
      table: "users",
      message: "message content is not used when structured metadata is available",
    });
    logAuthDatabaseError("auth.login", {
      code: "42P01",
      message: 'relation "roles" does not exist',
    });
  } finally {
    console.error = originalError;
  }

  assert.deepEqual(logs, [
    [
      "Authentication request failed",
      { operation: "auth.register", code: "42P01", relation: "users" },
    ],
    [
      "Authentication request failed",
      { operation: "auth.login", code: "42P01", relation: "roles" },
    ],
  ]);
});

test("auth diagnostics mark an unparseable 42P01 relation unavailable", () => {
  const { logAuthDatabaseError } = require("../src/modules/auth/auth.diagnostics");
  const originalError = console.error;
  const logs = [];
  console.error = (...args) => logs.push(args);

  try {
    logAuthDatabaseError("auth.login", {
      code: "42P01",
      table: "users; DROP TABLE users",
      message: 'relation "users; DROP TABLE users" does not exist',
    });
  } finally {
    console.error = originalError;
  }

  assert.deepEqual(logs, [
    [
      "Authentication request failed",
      { operation: "auth.login", code: "42P01", relation: "unavailable" },
    ],
  ]);
});

test("auth diagnostics omit relation metadata for other PostgreSQL errors", () => {
  const { logAuthDatabaseError } = require("../src/modules/auth/auth.diagnostics");
  const originalError = console.error;
  const logs = [];
  console.error = (...args) => logs.push(args);

  try {
    logAuthDatabaseError("auth.register", {
      code: "23505",
      table: "users",
      message: 'relation "users" does not exist',
    });
  } finally {
    console.error = originalError;
  }

  assert.deepEqual(logs, [
    [
      "Authentication request failed",
      { operation: "auth.register", code: "23505" },
    ],
  ]);
});

test("register and login diagnostics never include request or SQL data", async () => {
  const Module = require("node:module");
  const servicePath = require.resolve("../src/modules/auth/auth.service");
  const controllerPath = require.resolve("../src/modules/auth/auth.controller");
  const previousService = require.cache[servicePath];
  const previousController = require.cache[controllerPath];
  const originalError = console.error;
  const logs = [];
  const email = "private-diagnostic@example.test";
  const password = "PrivatePassword@2026";
  const jwt = "private-jwt-diagnostic";
  const databaseError = Object.assign(
    new Error('relation "users" does not exist'),
    {
      code: "42P01",
      query: "SELECT secret_query_value",
      parameters: [email, password],
      email,
      token: jwt,
    },
  );
  const fakeServiceModule = new Module(servicePath, module);
  fakeServiceModule.filename = servicePath;
  fakeServiceModule.loaded = true;
  fakeServiceModule.exports = {
    registerUser: async () => {
      throw databaseError;
    },
    loginUser: async () => {
      throw databaseError;
    },
  };

  require.cache[servicePath] = fakeServiceModule;
  delete require.cache[controllerPath];
  console.error = (...args) => logs.push(args);

  try {
    const controller = require(controllerPath);
    const request = {
      body: { email, password },
      cookies: { session: jwt },
      headers: { authorization: `Bearer ${jwt}` },
    };
    const forwardedErrors = [];
    const next = (error) => forwardedErrors.push(error);

    await controller.register(request, {}, next);
    await controller.login(request, {}, next);

    assert.deepEqual(forwardedErrors, [databaseError, databaseError]);
    assert.deepEqual(
      logs.map(([, details]) => details.operation),
      ["auth.register", "auth.login"],
    );
    const serializedLogs = JSON.stringify(logs);
    for (const sensitiveValue of [
      email,
      password,
      jwt,
      "secret_query_value",
    ]) {
      assert.equal(serializedLogs.includes(sensitiveValue), false);
    }
  } finally {
    console.error = originalError;
    delete require.cache[controllerPath];
    if (previousController) require.cache[controllerPath] = previousController;
    if (previousService) require.cache[servicePath] = previousService;
    else delete require.cache[servicePath];
  }
});

test("phone numbers accept Pakistani mobiles and international numbers only", () => {
  const { normalizePhone } = require("../src/common/phone");
  for (const [input, stored] of [
    ["03001234567", "03001234567"],
    [" 0300-123 4567 ", "03001234567"],
    ["923001234567", "923001234567"],
    ["+92 (300) 1234567", "+923001234567"],
    ["+44 20 7946 0958", "+442079460958"],
  ])
    assert.equal(normalizePhone(input), stored);
  for (const bad of [
    "1234567", "-------", "0300123456", "030012345678", "+92300123456",
    "04001234567", "+0123456789", "0300abc4567", "", null, 3001234567,
  ])
    assert.equal(normalizePhone(bad), null, String(bad));

  // Reminder channels must still understand every stored Pakistani format.
  const fs = require("node:fs");
  const path = require("node:path");
  const vm = require("node:vm");
  const load = (file, name) => {
    const source = fs.readFileSync(
      path.join(__dirname, "../src/integrations", file), "utf8");
    const code = source.match(new RegExp(`function ${name}\\([\\s\\S]*?\\n}`))[0];
    return vm.runInNewContext(`(${code})`);
  };
  const whatsapp = load("whatsapp.service.js", "formatWhatsAppId");
  const voice = load("voice.service.js", "formatE164Pakistan");
  for (const phone of ["0300-1234567", "923001234567", "+92 300 1234567"]) {
    assert.equal(whatsapp(normalizePhone(phone)), "923001234567@c.us");
    assert.equal(voice(normalizePhone(phone)), "+923001234567");
  }
});

test("a verification code cannot be used as a password-reset code", () => {
  const previous = process.env.OTP_SECRET;
  process.env.OTP_SECRET = previous || "unit-only-otp-secret-at-least-32-bytes";
  try {
    const { RESET, VERIFY_EMAIL, hashOtp, otpMatches } =
      require("../src/modules/auth/otp");
    const hash = hashOtp(VERIFY_EMAIL, 7, "123456");
    assert.equal(otpMatches(VERIFY_EMAIL, 7, "123456", hash), true);
    assert.equal(otpMatches(RESET, 7, "123456", hash), false);
    assert.equal(otpMatches(VERIFY_EMAIL, 8, "123456", hash), false);
  } finally {
    if (previous === undefined) delete process.env.OTP_SECRET;
  }
});
