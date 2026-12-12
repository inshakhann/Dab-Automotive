const {getSetting}=require("../modules/settings/settings.service");
const LLAMA_MODEL = process.env.LLAMA_MODEL || "llama3";

async function generateLlamaResponse({ agentType, message, currentState }) {
  const LLAMA_API_URL=await getSetting('llama.base_url')||process.env.LLAMA_API_URL||'';
  const apiKey=await getSetting('llama.api_key');
  const prompt=await getSetting(`agents.${agentType.toLowerCase()}.prompt`);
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

  // 2. Live Llama LLM call if LLAMA_API_URL is configured (e.g. Ollama / vLLM)
  if (LLAMA_API_URL) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const res = await fetch(`${LLAMA_API_URL.replace(/\/+$/, '')}/api/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(apiKey?{Authorization:`Bearer ${apiKey}`}:{}) },
        body: JSON.stringify({
          model: LLAMA_MODEL,
          prompt: `${prompt || "You are the Dab Automotive AI Advisor in Pakistan. Do not invent prices, opening times, availability or completed bookings."}\nCustomer: ${message}\nAssistant:`,
          stream: false,
        }),
        signal: controller.signal,
      });

      if (res.ok) {
        const data = await res.json();
        if (data?.response) {
          return {
            reply: data.response.trim(),
            state: nextState,
            completed: false,
          };
        }
      }
    } catch (err) {
      console.warn("Llama service offline, using local automotive knowledge fallback:", err.message);
    } finally {
      clearTimeout(timeout);
    }
  }

  // 3. Offline Automotive Advisor Fallback
  if (lower.includes("hour") || lower.includes("open") || lower.includes("time")) {
    return {
      reply:
        "Booking slots run from 09:00 to 18:00 Pakistan time. Please check the available-slots endpoint for your chosen date and package.",
      state: nextState,
      completed: false,
    };
  }

  if (lower.includes("price") || lower.includes("cost") || lower.includes("quote")) {
    return {
      reply:
        "Please check the service/packages catalogue for current prices. I cannot quote a price without a catalogue lookup.",
      state: nextState,
      completed: false,
    };
  }

  if (
    lower.includes("brake") ||
    lower.includes("noise") ||
    lower.includes("squeak") ||
    lower.includes("vibration")
  ) {
    return {
      reply:
        "Squeaking or vibration while braking usually indicates worn brake pads or warped rotors. Arrange a brake inspection before driving further if braking feels unsafe.",
      state: nextState,
      completed: false,
    };
  }

  return {
    reply:
      "I am the Dab Automotive AI Assistant. Ask me about workshop hours, service pricing, vehicle symptoms, or switch to the BOOKING agent to schedule an appointment.",
    state: nextState,
    completed: false,
  };
}

module.exports = { generateLlamaResponse };