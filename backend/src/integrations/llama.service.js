const LLAMA_API_URL = process.env.LLAMA_API_URL || "";
const LLAMA_MODEL = process.env.LLAMA_MODEL || "llama3";

async function generateLlamaResponse({ agentType, message, currentState }) {
  const lower = message.toLowerCase();
  const nextState = { ...(currentState || {}) };

  // 1. Structured slot-filling for BOOKING agent
  if (agentType === "BOOKING") {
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
      !nextState.confirmed &&
      (lower.includes("confirm") ||
        lower.includes("yes") ||
        lower.includes("book"))
    ) {
      nextState.confirmed = true;
      return {
        reply: `Your **${nextState.serviceType}** request for **${nextState.preferredDate}** has been logged! Our workshop coordinator will confirm your bay slot shortly.`,
        state: nextState,
        completed: true,
      };
    }

    return {
      reply: `I have **${nextState.serviceType}** scheduled for **${nextState.preferredDate}**. Reply **confirm** to submit this booking request.`,
      state: nextState,
      completed: false,
    };
  }

  // 2. Live Llama LLM call if LLAMA_API_URL is configured (e.g. Ollama / vLLM)
  if (LLAMA_API_URL) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const res = await fetch(`${LLAMA_API_URL}/api/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: LLAMA_MODEL,
          prompt: `You are the Dab Automotive AI Advisor in Pakistan. Answer concisely and helpfully.\nCustomer: ${message}\nAssistant:`,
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
        "Dab Automotive is open Monday through Saturday from 9:00 AM to 7:00 PM.",
      state: nextState,
      completed: false,
    };
  }

  if (lower.includes("price") || lower.includes("cost") || lower.includes("quote")) {
    return {
      reply:
        "Standard oil changes start at PKR 4,500, brake pad replacements from PKR 6,000, and full OBD-II computer diagnostics at PKR 2,500. Would you like to start a BOOKING conversation?",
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
        "Squeaking or vibration while braking usually indicates worn brake pads or warped rotors. We recommend a 20-minute brake inspection before long highway drives.",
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