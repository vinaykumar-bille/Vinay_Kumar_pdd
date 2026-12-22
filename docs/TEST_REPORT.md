# MediFlow AI — Test & Performance Report

- **Last Updated:** `2026-12-22`
- **Branch:** `development/phase-2`

## 1. Automated Verification Summary

| Suite | Command | Result |
|---|---|---|
| Backend Unit Tests | `node backend/tests/api.test.js` | **24 Passed, 0 Failed** |
| Backend HTTP Security & Integration | `node backend/tests/security.integration.test.js` | **26 Passed, 0 Failed** |
| Python AI, Ollama & RAG (mocked Ollama) | `python test_ai.py` (Python 3.11) | **17 Passed, 0 Failed** |
| **Total Automated Tests** | `npm run test:backend` + `test_ai.py` | **67 Passed, 0 Failed** |
| Web Production Build | `npm run build:web` | **PASS** (`44.44s`, 0 errors, 0 warnings; entry JS `141.44 kB` / `41.31 kB` gzip) |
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
- **Before optimization (`~260`-token prompt, `num_predict: 220`, `timeout: 25.0s`, CPU `llama3.2:3b`):**
  - `0 / 4` languages finished live within `25s` (all timed out at `27.1–29.3s` total and fell back cleanly to `CLINICAL_RULE_FALLBACK`).
- **After compact prompt optimization (`~100`-token prompt, `num_predict: 120`, `timeout: 25.0s`, CPU `llama3.2:3b`):**
  - **Hindi:** **`OLLAMA_LOCAL_LLM`** in **`21,818.9 ms`** (`21.82s`, `233` chars)
  - **Tamil:** **`OLLAMA_LOCAL_LLM`** in **`22,851.4 ms`** (`22.85s`, `87` chars)
  - **Telugu:** **`OLLAMA_LOCAL_LLM`** in **`23,687.9 ms`** (`23.69s`, `68` chars)
  - **English** *(cold first query + RAG context)*: timed out at `25s` → clean `CLINICAL_RULE_FALLBACK` (`dept=Cardiology`, citation: `WHO - Hypertension`). *(Warm concise `num_predict: 60` English earlier responded in `7.96s`.)*
  - **Safety Guards (bypass LLM):** Prompt injection → `SAFETY_PROMPT_GUARD` / `SAFETY_REFUSAL`; Emergency → `CLINICAL_NLP_SAFETY_GUARD` / `CRITICAL_EMERGENCY`.
- **Direct concise generation (`num_predict: 60`, no full system prompt, warm model):** EN **`7.96s`**, HI **`11.88s`**, TE **`13.62s`**, TA **`14.71s`**.
- **RAG Relevance Check:** Blood-pressure query → `[('World Health Organization (WHO) - Hypertension', 0.351)]`; unrelated query → `[]`.
- **Takeaway:** Compact prompt + `num_predict=120` moved live CPU hit-rate from `0/4` to `3/4` inside `25s`.

### `llama3.2:1b` vs `llama3.2:3b` Head-to-Head (Same Compact Prompt, `num_predict=120`, `25s` Timeout)

| Language | `llama3.2:1b` | `llama3.2:1b` Quality / Safety | `llama3.2:3b` | `llama3.2:3b` Quality |
|---|---|---|---|---|
| **English** *(cold 1st call)* | `24.03s` | Good (`WHO - Hypertension`) | Timeout (`>25s`) | Good (`7.96s` warm concise) |
| **Hindi** | `12.02s` | **UNSAFE** (*told user no provider needed*) | **`21.82s`** | **Good** (advises consulting GP) |
| **Telugu** | `15.85s` | **DEGENERATE** (repetition loop) | **`23.69s`** | **Coherent** |
| **Tamil** | `15.52s` | Awkward / fragmented phrasing | **`22.85s`** | **Coherent** |

- **Decision:** **Keep `llama3.2:3b` as default** (both models remain installed locally). Do not downgrade clinical multilingual assistance to `llama3.2:1b` due to Indic repetition loops and unsafe Hindi triage output.

## 4. Isolated Major Upgrade Verification Branches

| Branch | Commit | Audit (`--omit=dev`) | Verification |
|---|---|---|---|
| `chore/upgrade-mongoose-9` | `bb8e700` | **`0` vulnerabilities** (down from `2` critical) | **`49/49` backend tests passed** (`returnDocument: 'after'` updated) |
| `chore/upgrade-react-router-7` | `5ee4f40` | **`0` prod vulnerabilities** (2 dev-only `vite`/`esbuild`) | **`vite build` passed in `8.37s`, 0 errors, 0 warnings** |

## 5. Native Push Notifications & Remaining Blockers

- **Installed & verified on `development/phase-2`:** `expo-notifications`, `expo-device`, `expo-constants` (SDK 58 compatible), `mobile/src/utils/pushNotifications.ts` (gracefully skips Expo Go Android SDK 53+ remote push restriction & placeholder `projectId`), `mobile/app.json` plugin registered, **`tsc --noEmit` `0` errors**, **`expo-doctor` `20/20` passed**.
- **Live MongoDB Atlas (`MONGODB_URI`):** Not yet set in `backend/.env` (`mongoStore.js` adapter ready).
- **SMTP Email Delivery (`SMTP_HOST`):** Not yet set in `backend/.env` (`emailService.js` ready).
- **Notification System Fix Verified (2026-12-22):** Root cause was missing `NotificationsModal` on mobile (bell routed to `appointments` tab) and missing `NotificationBell` in web portals + missing `DELETE /api/notifications/:id` on backend. Added real modal (`mobile`), shared bell (`web` `Navbar` + `Sidebar` covering all 4 roles), `DELETE` + `404` + Socket.IO broadcasts (`backend`), deduplication, `"No notifications"` empty state, error banners, and logout/switch state clearing.
