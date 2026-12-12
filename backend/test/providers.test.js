const { test } = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");
const { EventEmitter } = require("node:events");

// This file runs in its own Node test process. Never connect to a provider.
const adapter = name => require("../src/integrations/" + name + ".service");
const settings = require.resolve("../src/modules/settings/settings.service");
require.cache[settings] = { exports: { getSetting: async key =>
  key.endsWith(".base_url") ? "http://example.invalid/" : null } };

test("Llama accepts a trailing slash and uses the provider response", async t => {
  const request = t.mock.method(global, "fetch", async () => Response.json({ response: "answer" }));
  const result = await adapter("llama").generateLlamaResponse({ agentType: "GENERAL", message: "hello" });
  assert.equal(result.reply, "answer");
  assert.equal(request.mock.calls[0].arguments[0], "http://example.invalid/api/generate");
});

test("BERT rejects missing confidence and preserves zero", async t => {
  let score = 0;
  t.mock.method(global, "fetch", async () =>
    Response.json({ sentiment_label: "NEUTRAL", confidence_score: score }));
  const analyze = adapter("sentiment").analyzeWithBert;
  assert.equal((await analyze("review")).confidence_score, 0);
  for (score of [null, false, "", 1.1]) assert.equal(await analyze("review"), null);
});

test("WhatsApp skips disabled delivery and includes only configured maps", async t => {
  const wa = adapter("whatsapp");
  process.env.WHATSAPP_ENABLED = "false";
  assert.ok((await wa.sendBookingWhatsAppReminder({})).skipped);
  let body;
  class Client extends EventEmitter {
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
