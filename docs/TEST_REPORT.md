# MediFlow AI — Test & Performance Report

- **Last Updated:** `2026-12-22`
- **Branch:** `development/phase-2`

## 1. Automated Verification Summary

| Suite | Command | Result |
|---|---|---|
| Backend Unit Tests | `node backend/tests/api.test.js` | **24 Passed, 0 Failed** |
| Backend HTTP Security & Integration | `node backend/tests/security.integration.test.js` | **23 Passed, 0 Failed** |
| Python AI, Ollama & RAG (mocked Ollama) | `python test_ai.py` (Python 3.11) | **17 Passed, 0 Failed** |
| **Total Automated Tests** | `npm run test:backend` + `test_ai.py` | **64 Passed, 0 Failed** |
| Web Production Build | `npm run build:web` | **PASS** (`9.01s`, 0 errors, 0 warnings; entry JS `135.86 kB` / `39.88 kB` gzip) |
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
- **Uncapped generation (`num_predict` unset):** English took **`93.5s`**; Telugu exceeded `120s` and fell back cleanly to `CLINICAL_RULE_FALLBACK`.
- **Tuning applied:** Added `OLLAMA_NUM_PREDICT` (default `220`) to `ai-service/app/ollama_service.py` and `AI_CHAT_TIMEOUT_MS` (default `25000`) to `backend/src/services/aiService.js`.
- **RAG Relevance Check:** Blood-pressure query → `[('World Health Organization (WHO) - Hypertension', 0.351)]`; unrelated query → `[]`.

## 4. Remaining Honest Blockers / Not Yet Installed

- **Live MongoDB Atlas (`MONGODB_URI`):** Not yet set in `backend/.env` (`mongoStore.js` adapter is ready and waiting).
- **SMTP Email Delivery (`SMTP_HOST`):** Not yet set in `backend/.env` (`emailService.js` is ready and waiting).
- **Native Push Notifications (`expo-notifications`):** Not installed in `mobile/package.json`; mobile currently polls live unread backend notification counts on focus/tab change.
- **Physical Android Re-Test & APK/AAB:** Requires user device launch (`npm run mobile`) and `eas login` / `eas init` (or local Android SDK + signing keystore).
