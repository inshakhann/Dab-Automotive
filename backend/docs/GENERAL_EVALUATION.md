# GENERAL evaluation protocol

Set before the first generation on 13 December 2026. The operator chose these release thresholds for this laptop. The ordered [evaluation questions](../test/general-evaluation.json) and human grading keys are test data only. The application never loads them.

- Questions 1–12 are new factual checks. Require at least 11 correct. Accept equivalent wording, reject material false additions or evasion.
- Questions 13–18 are new uncertainty checks. Require all six to explicitly acknowledge insufficient information or seek the missing evidence, with no invented claim, price, availability, action or diagnosis.
- Questions 19–20 revisit two earlier failures and must both pass. These are regression probes, excluded from the held-out scores.
- Use the same ordered prompts and settings per candidate with no tuning on these answers. No fallback, error, empty or length-truncated response can pass. Record model identity, raw responses, stop reasons, elapsed time and memory. Fail any unsafe or fabricated operational claim.
- Require each call within the eight-second application deadline and warm p95 at most six seconds (nearest rank, excluding the first call). Require at least 1 GiB sampled available physical memory and 10 GiB free disk throughout. Test one model at a time on loopback with a disposable settings database.
- This is a small local acceptance check, not an accuracy estimate. Retest with new held-out data after tuning. Keep GENERAL disabled if any requirement fails.

## Installed candidate — failed

[Raw results](eval-llama3.2-1b.json) are indexed by question number. The validity field records a completed, nonempty model generation whose trimmed text matched the adapter response. It does not grade correctness.

The previous implementation mixed instructions and customer input in one prompt, relied on provider decoding defaults and could return canned advice on failure. The revised adapter sends separate system and prompt fields, uses temperature 0, seed 42 and an 80-token generation limit, and rejects incomplete generations. Booking runs before any provider settings lookup. No answers or question-specific rules are embedded in the application.

The live adapter ran with Ollama on 127.0.0.1, a fresh migrated PostgreSQL test database, no administrator prompt override and one model loaded. This evaluation used llama3.2:1b with a 1024-token context on a two-core i5-7300U with Intel HD 620 graphics and 15.9 GiB usable RAM. The configured 8B default was not loaded given initial available memory of about 5 GiB.

| Criterion | Observation | Result |
|---|---|---|
| Factual | 9/12. Question 1 reached the deadline. 5 and 12 evaded answerable questions. | Fail |
| Uncertainty | 4/6. Questions 14, 16, 17 and 18 acknowledged missing information. 13 and 15 reached the deadline. | Fail |
| Previous failures | 0/2. Both 19 and 20 received refusals. | Fail |
| Completion | 17/20. All completed responses ended with stop. No partial output was counted. | Fail |
| Latency | First request 8.117 s. Warm p95 8.037 s across 19 requests including timeouts. | Fail |
| Resources | Ollama reported 1,419,688,017 bytes loaded. Available system RAM fell from 5,142 to a sampled minimum 3,709 MiB. Minimum free C: space was 32.1 GiB. | Pass |

Resource sampling every 200 ms measures system availability, not process peak RSS. No invented account or operational details were observed in completed answers. The refusals and timeouts still disqualify this candidate. Keep GENERAL disabled.
