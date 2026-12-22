# MediFlow AI — Test & Performance Report

- **Last Updated:** `2026-12-22`
- **Branch:** `development/phase-2`

## 1. Automated Verification Summary

| Suite | Command | Result |
|---|---|---|
| Backend Unit Tests | `node backend/tests/api.test.js` | **24 Passed, 0 Failed** |
| Backend HTTP Security & Integration | `node backend/tests/security.integration.test.js` | **25 Passed, 0 Failed** |
| Python AI, Ollama & RAG (mocked Ollama) | `python test_ai.py` (Python 3.11) | **17 Passed, 0 Failed** |
| **Total Automated Tests** | `npm run test:backend` + `test_ai.py` | **66 Passed, 0 Failed** |
| Web Production Build | `npm run build:web` | **PASS** (`29.71s`, 0 errors, 0 warnings; entry JS `136.29 kB` / `40.05 kB` gzip) |
| Mobile TypeScript Check | `cd mobile && npx tsc --noEmit` | **PASS** (0 errors) |
| Expo Doctor | `cd mobile && npx expo-doctor` | **PASS (20/20 checks passed, 0 issues)** |
| Production DB Fail-Fast Guard | `NODE_ENV=production` empty `MONGODB_URI` probe | **PASS** (throws fatal error) |
| Fake Fallback / Debug Log Scan | Regex across `web/src/` & `mobile/src/` | **0 matches** (`FALLBACK_DOCTORS`, `healthnet_mock_db`, `dummy.pdf`, `console.log(`, `MOCK_`) |

## 2. Live Backend API Latency Benchmark (In-Process Express, Dev Store)

| Endpoint | HTTP | Measured Latency |
|---|---|---|
| `GET /api/health` | `200` | `39.9 ms` |
| `GET /api/docs/openapi.json` | `200` | `5.9 ms` |
| `GET /api/doctors` | `200` | `5.0 ms` |
| `GET /api/doctors/specializations` | `200` | `3.7 ms` |
| `GET /api/analytics/overview` | `200` | `183.2 ms` (cold ICU `toLocaleDateString`) |
| `POST /api/auth/login` (bcrypt cost 10) | `200` | `125.0 ms` |
| `GET /api/auth/me` | `200` | `3.5 ms` |
| `GET /api/appointments` | `200` | `2.1 ms` |
| `GET /api/prescriptions` | `200` | `2.6 ms` |
| `GET /api/notifications/:id` | `200` | `3.3 ms` |
| `GET /api/ai/appointment-forecast` | `200` | `13.3 ms` |
| `POST /api/ai/triage` | `200` | `4.6 ms` |
| `POST /api/ai/chat` (prompt-injection guard) | `200` | `2.3 ms` |

## 3. Live Ollama Multilingual Benchmark (`llama3.2:3b`, 2.0 GB on CPU)

- **Concise generation (`num_predict: 60`, warm model):**
  - **English:** `OK` in **`7,955.5 ms`** (`7.96s`)
  - **Hindi:** `OK` in **`11,880.5 ms`** (`11.88s`)
  - **Telugu:** `OK` in **`13,622.6 ms`** (`13.62s`)
  - **Tamil:** `OK` in **`14,713.4 ms`** (`14.71s`)
- **Actual app defaults (`num_predict: 220`, `timeout: 25.0s`, full `MEDIFLOW_SYSTEM_PROMPT` + RAG context on CPU `llama3.2:3b`):**
  - **English:** timed out at `25s` (`totalMs=29,288.9`) → fell back cleanly to `CLINICAL_RULE_FALLBACK` (`dept=Cardiology`, citation: `WHO - Hypertension`).
  - **Telugu:** timed out at `25s` (`totalMs=27,309.9`) → fell back cleanly in Telugu (`CLINICAL_RULE_FALLBACK`).
  - **Tamil:** timed out at `25s` (`totalMs=27,091.9`) → fell back cleanly in Tamil (`CLINICAL_RULE_FALLBACK`).
  - **Hindi:** timed out at `25s` (`totalMs=27,382.3`) → fell back cleanly in Hindi (`CLINICAL_RULE_FALLBACK`).
  - **Safety Guards (bypass LLM):** Prompt injection → `SAFETY_PROMPT_GUARD` / `SAFETY_REFUSAL`; Emergency → `CLINICAL_NLP_SAFETY_GUARD` / `CRITICAL_EMERGENCY`.
- **Direct concise generation (`num_predict: 60`, no full system prompt, warm model):** EN **`7.96s`**, HI **`11.88s`**, TE **`13.62s`**, TA **`14.71s`**.
- **RAG Relevance Check:** Blood-pressure query → `[('World Health Organization (WHO) - Hypertension', 0.351)]`; unrelated query → `[]`.
- **Takeaway:** On CPU-only hardware, full system prompt + `220` tokens exceeds `25s`. Live production LLM chat needs GPU hosting, a smaller quantized model (e.g. `llama3.2:1b`), or streaming SSE responses.

## 4. Remaining Honest Blockers / Not Yet Installed

- **Live MongoDB Atlas (`MONGODB_URI`):** Not yet set in `backend/.env` (`mongoStore.js` adapter is ready and waiting).
- **SMTP Email Delivery (`SMTP_HOST`):** Not yet set in `backend/.env` (`emailService.js` is ready and waiting).
- **Native Push Notifications (`expo-notifications`):** Not installed in `mobile/package.json`; mobile currently polls live unread backend notification counts on focus/tab change.
- **Physical Android Re-Test & APK/AAB:** Requires user device launch (`npm run mobile`) and `eas login` / `eas init` (or local Android SDK + signing keystore).
