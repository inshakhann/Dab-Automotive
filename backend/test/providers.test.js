const { test } = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");
const { EventEmitter } = require("node:events");

// This file runs in its own Node test process. Never connect to a provider.
test("HTTPS email accepts only confirmed submissions and never retries via SMTP", async t => {
  const path = require.resolve("../src/integrations/email.service");
  const old = process.env;
  const cached = require.cache[path];
  t.after(() => {
    process.env = old;
    delete require.cache[path];
    if (cached) require.cache[path] = cached;
  });
  process.env = { ...old, MAIL_MODE: "brevo", MAIL_FROM: "sender@example.invalid", BREVO_API_KEY: "" };
  delete require.cache[path];
  const mail = require(path);
  const send = () => mail.sendPasswordResetOtp("user@example.invalid", "123456");
  const request = t.mock.method(global, "fetch", async () =>
    Response.json({ messageId: "test" }, { status: 201 }));
  await assert.rejects(send, /BREVO_API_KEY/);
  assert.equal(request.mock.callCount(), 0);
  process.env.BREVO_API_KEY = "offline-test";
  await send();
  const [url, options] = request.mock.calls[0].arguments;
  assert.equal(url, "https://api.brevo.com/v3/smtp/email");
  assert.equal(options.redirect, "error");
  assert.equal(options.headers["api-key"], "offline-test");
  const body = JSON.parse(options.body);
  assert.equal(body.sender.email, "sender@example.invalid");
  assert.deepEqual(body.to, [{ email: "user@example.invalid" }]);
  assert.match(body.textContent, /123456/);
  await mail.sendStaffDecisionEmail({ email: "staff@example.invalid", status: "active", role: "mechanic" });
  for (const status of [201, 401, 429, 500]) {
    request.mock.mockImplementation(async () => Response.json({ message: "private" }, { status }));
    await assert.rejects(send, e => e.code === "BREVO_HTTP_" + status && !e.message.includes("private"));
  }
  request.mock.mockImplementation(async () => { throw new Error("timeout"); });
  await assert.rejects(send, /timeout/);
  assert.equal(request.mock.callCount(), 7);
});

const adapter = name => require("../src/integrations/" + name + ".service");
const settings = require.resolve("../src/modules/settings/settings.service");
require.cache[settings] = { exports: { getSetting: async key =>
  key.endsWith(".base_url") ? "http://example.invalid/" : null } };

test("Llama accepts a trailing slash and uses the provider response", async t => {
  const request = t.mock.method(global, "fetch", async () => Response.json({ response: "answer", done:true, done_reason:"stop" }));
  const result = await adapter("llama").generateLlamaResponse({ agentType: "GENERAL", message: "hello" });
  assert.equal(result.reply, "answer");
  assert.equal(request.mock.calls[0].arguments[0], "http://example.invalid/api/generate");
  const body = JSON.parse(request.mock.calls[0].arguments[1].body);
  assert.equal(body.prompt, "hello");
  assert.ok(body.system.includes("cannot access"));
  assert.deepEqual(body.options, { temperature: 0, seed: 42, num_predict: 80 });
});

test("GENERAL rejects unavailable and incomplete answers without fabricating fallback advice", async t => {
  const { generateLlamaResponse } = adapter("llama");
  let response;
  t.mock.method(global, "fetch", async () => {
    if (!response) throw new Error("offline");
    return Response.json(response);
  });
  for (response of [null, {response:"No completion metadata"}, {response:"Please share your account number.",done:true,done_reason:"stop"}, { response: " " }, { response: "partial", done: false },
    { response: "partial", done_reason: "length" }, { error: "offline", response: "invalid" }]) {
    await assert.rejects(generateLlamaResponse({ agentType: "GENERAL", message: "What are your hours?" }),
      { statusCode: 503 });
  }
});

test("BOOKING remains deterministic without a model", async t => {
  const request = t.mock.method(global, "fetch", async () => { throw new Error("unexpected request"); });
  const result = await adapter("llama").generateLlamaResponse({
    agentType: "BOOKING", message: "Oil change tomorrow"
  });
  assert.equal(result.state.serviceType, "Oil & Filter Change");
  assert.equal(result.state.preferredDate, "tomorrow");
  assert.equal(request.mock.callCount(), 0);
});

test("BERT rejects missing confidence and preserves zero", async t => {
  let score = 0;
  t.mock.method(global, "fetch", async () =>
    Response.json({ sentiment_label: "NEUTRAL", confidence_score: score }));
  const analyze = adapter("sentiment").analyzeWithBert;
  assert.equal((await analyze("review")).confidence_score, 0);
  for (score of [null, false, "", 1.1]) assert.equal(await analyze("review"), null);
});

test("S3-compatible storage supports mocked upload, read and delete", async t => {
  const sent = [];
  class S3Client {
    async send(command) {
      sent.push(command);
      if (command.constructor.name === "GetObjectCommand") {
        if (command.Key === "missing") {
          throw Object.assign(new Error("not found"), { name: "NoSuchKey" });
        }
        return { Body: { [Symbol.asyncIterator]: async function* () { yield Buffer.from("fixture"); } }, ContentType: "image/png" };
      }
    }
  }
  class PutObjectCommand { constructor(input) { Object.assign(this, input); this.constructorName = "PutObjectCommand"; } }
  class GetObjectCommand { constructor(input) { Object.assign(this, input); this.constructorName = "GetObjectCommand"; } }
  class DeleteObjectCommand { constructor(input) { Object.assign(this, input); this.constructorName = "DeleteObjectCommand"; } }
  const load = Module._load;
  t.mock.method(Module, "_load", function (id, ...args) {
    if (id === "@aws-sdk/client-s3")
      return { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand };
    return load.call(this, id, ...args);
  });
  Object.assign(process.env, {
    OBJECT_STORAGE_ENABLED: "true",
    S3_ENDPOINT: "https://example.r2.cloudflarestorage.com",
    S3_REGION: "auto",
    S3_BUCKET: "fixture",
    S3_ACCESS_KEY_ID: "fixture",
    S3_SECRET_ACCESS_KEY: "fixture",
  });
  const storagePath = require.resolve("../src/integrations/storage.service");
  delete require.cache[storagePath];
  const storage = require(storagePath);
  const saved = await storage.saveUpload({ originalname: "photo.png", mimetype: "image/png", buffer: Buffer.from("fixture") });
  assert.match(saved.photoUrl, /^\/uploads\/photo-[\w-]+\.png$/);
  const filename = saved.filename;
  const read = await storage.getUpload(filename);
  assert.equal(read.contentType, "image/png");
  assert.equal(await storage.getUpload("missing"), null);
  await storage.deleteUpload(filename);
  assert.equal(sent.filter(command => command.constructorName === "PutObjectCommand").length, 1);
  assert.equal(sent.filter(command => command.constructorName === "GetObjectCommand").length, 2);
  assert.equal(sent.filter(command => command.constructorName === "DeleteObjectCommand").length, 1);
  assert.equal(await storage.getUpload("../secret"), null);
});

test("WhatsApp skips disabled delivery and includes only configured maps", async t => {
  const wa = adapter("whatsapp");
  process.env.WHATSAPP_ENABLED = "false";
  assert.ok((await wa.sendBookingWhatsAppReminder({})).skipped);
  let body, browserArgs;
  class Client extends EventEmitter {
    constructor(options) {
      super();
      browserArgs = options.puppeteer.args;
    }
    async initialize() { this.emit("ready"); }
    async sendMessage(id, message) { body = message; }
  }
  const load = Module._load;
  t.mock.method(Module, "_load", function (id, ...args) {
    if (id === "whatsapp-web.js") return { Client, LocalAuth: class {} };
    if (id === "qrcode-terminal") return {};
    return load.call(this, id, ...args);
  });
  process.env.WHATSAPP_ENABLED = "true";
  delete process.env.WORKSHOP_MAP_URL;
  wa.initWhatsApp();
  assert.equal(browserArgs.includes("--no-sandbox"), false);
  assert.equal(browserArgs.includes("--disable-setuid-sandbox"), false);
  const reminder = { phone: "03000000000", startTime: 0 };
  await wa.sendBookingWhatsAppReminder(reminder);
  assert.doesNotMatch(body, /maps.google.com/);
  process.env.WORKSHOP_MAP_URL = "https://example.invalid/workshop";
  await wa.sendBookingWhatsAppReminder(reminder);
  assert.ok(body.includes(process.env.WORKSHOP_MAP_URL));
});

test("SMTP requires STARTTLS on 587 and reports rejected OTP delivery", async t => {
  Object.assign(process.env, { MAIL_MODE: "smtp", SMTP_PORT: "587", SMTP_HOST: "example.invalid",
    SMTP_USER: "fixture", SMTP_PASS: "fixture", MAIL_FROM: "sender@example.invalid" });
  const transport = t.mock.method(require("nodemailer"), "createTransport", () => ({
    sendMail: async () => ({ accepted: [] })
  }));
  await assert.rejects(adapter("email").sendPasswordResetOtp("test@example.invalid", "fixture"), /did not accept/);
  assert.equal(transport.mock.calls[0].arguments[0].requireTLS, true);
});
