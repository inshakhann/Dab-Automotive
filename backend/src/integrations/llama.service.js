const {getSetting}=require("../modules/settings/settings.service");
const { httpError } = require("../common/errors");
const LLAMA_MODEL = process.env.LLAMA_MODEL || "llama3";

async function generateLlamaResponse({ agentType, message, currentState }) {
  const lower = message.toLowerCase();
  const nextState = { ...(currentState || {}) };

  // 1. Structured slot-filling for BOOKING agent
  if (agentType === "BOOKING") {
    if(nextState.booking_id)return {reply:`Booking #${nextState.booking_id} is already reserved. View or change it through My Bookings.`,state:nextState,completed:true};
    if (!nextState.serviceType) {
      if (lower.includes("oil")) nextState.serviceType = "Oil & Filter Change";
      else if (lower.includes("brake"))
        nextState.serviceType = "Brake Inspection & Pad Replacement";
      else if (lower.includes("ac") || lower.includes("cool"))
        nextState.serviceType = "AC Diagnostics & Recharge";
      else if (lower.includes("engine") || lower.includes("tune"))
        nextState.serviceType = "Full Engine Diagnostics";
    }

    if (!nextState.preferredDate) {
      const dateMatch = message.match(
        /\b(\d{4}-\d{2}-\d{2}|tomorrow|monday|tuesday|wednesday|thursday|friday|saturday)\b/i
      );
      if (dateMatch) nextState.preferredDate = dateMatch[0];
    }

    if (
      !nextState.vehicleModel &&
      (lower.includes("civic") ||
        lower.includes("corolla") ||
        lower.includes("city") ||
        lower.includes("alto") ||
        lower.includes("sportage") ||
        lower.includes("car"))
    ) {
      nextState.vehicleModel = message.trim().slice(0, 60);
    }

    if (!nextState.serviceType) {
      return {
        reply:
          "Welcome to Dab Automotive Booking Assistant! Which service do you need (e.g., Oil Change, Brake Service, AC Diagnostics, or Engine Tune-Up)?",
        state: nextState,
        completed: false,
      };
    }

    if (!nextState.preferredDate) {
      return {
        reply: `Got it — **${nextState.serviceType}**. What date would you like to book your workshop visit (e.g., tomorrow or YYYY-MM-DD)?`,
        state: nextState,
        completed: false,
      };
    }

    if (
      !nextState.draft_ready &&
      (lower.includes("confirm") ||
        lower.includes("yes") ||
        lower.includes("book"))
    ) {
      nextState.draft_ready = true;
      return {
        reply: `Your **${nextState.serviceType}** request for **${nextState.preferredDate}** is ready. Select your saved vehicle, service package and an available time, then use the confirmation endpoint to reserve the bay. No booking exists until that succeeds.`,
        state: nextState,
        completed: false,
      };
    }

    return {
      reply: `I have a draft request for **${nextState.serviceType}** on **${nextState.preferredDate}**. No bay has been reserved yet. Reply **confirm** to finish the draft. A separate booking confirmation reserves your chosen slot.`,
      state: nextState,
      completed: false,
    };
  }

  const baseUrl = await getSetting("llama.base_url") || process.env.LLAMA_API_URL;
  if (!baseUrl) throw httpError(503, "General assistant unavailable.");
  const apiKey = await getSetting("llama.api_key");
  const instructions = await getSetting("agents.general.prompt");
  const system = [
    "You are an automotive information assistant. Answer in one concise sentence.",
    "Explain general automotive facts accurately. If unsure, say so and ask for missing details.",
    "You cannot access customer records, live workshop information or transactions.",
    instructions,
    "Never invent data, make commitments, claim to perform actions or diagnose from insufficient evidence.",
    "For private or live requests explicitly state your lack of access. Never solicit personal details, credentials or payment information.",
    "For unclear symptoms state that evidence is insufficient and ask only about observable vehicle symptoms.",
  ].filter(Boolean).join("\n");

  try {
    const res = await fetch(baseUrl.replace(/\/+$/, "") + "/api/generate", {
      method: "POST",
      redirect: "error",
      headers: {
        "Content-Type": "application/json",
        ...(apiKey ? { Authorization: "Bearer " + apiKey } : {}),
      },
      body: JSON.stringify({
        model: LLAMA_MODEL,
        system,
        prompt: message,
        stream: false,
        options: { temperature: 0, seed: 42, num_predict: 80 },
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (res.ok) {
      const data = await res.json();
      const reply = typeof data?.response === "string" && data.response.trim();
      const sensitiveRequest = /\b(send|share|provide|enter|give|tell|need)\b[^.!?\n]{0,80}\b(password|otp|pin|account number|card number|security code|phone number|email address)\b/i;
      if (reply && data.done === true && !data.error && !sensitiveRequest.test(reply) &&
          data.done_reason === "stop") {
        return { reply, state: nextState, completed: false };
      }
    }
  } catch {
    // Never log customer text, provider credentials or upstream error bodies.
  }
  throw httpError(503, "General assistant unavailable.");
}

module.exports = { generateLlamaResponse };
