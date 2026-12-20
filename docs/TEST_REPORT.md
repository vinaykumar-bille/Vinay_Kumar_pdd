# MediFlow AI — Test Report

- **Date:** `2026-12-20`
- **Branch:** `development/phase-2`
- **Environment:** Windows 11, Node.js `v24.16.0`, npm `11.13.0`, Python `3.11`

## Summary of Executed Checks

| Suite | Command | Passed | Failed | Notes |
|---|---|---|---|---|
| Root / `backend/` / `web/` Lock Files | `npm ci --dry-run` | 3/3 | 0 | 0 damaged lock file entries |
| `mobile/` Clean Install | `npm ci --prefix mobile` | 1/1 | 0 | 1,691 packages, 0 lockfile warnings |
| Backend Unit Tests | `node backend/tests/api.test.js` | 24 | 0 | Seed data, booking, rescheduling, AI triage, RBAC, password check |
| Backend HTTP Security & Integration | `node backend/tests/security.integration.test.js` | 16 | 0 | Real HTTP server: privilege escalation, single-use reset tokens, 401/403 RBAC, cross-patient record/notification denial, file upload validation, concurrent booking race (`201` + `409`), full lifecycle |
| Python AI, Ollama & RAG Tests | `python test_ai.py` (Python 3.11) | 17 | 0 | Mocked Ollama responses; RAG WHO citation check, no fabrication, prompt-injection guard, multilingual validation |
| Web Production Build | `npm run build:web` | 1/1 | 0 | Built in `7.78s`; 0 chunk-size warnings after `manualChunks` splitting (`index-j4bR-TSF.js` `478.22 kB`) |
| Mobile TypeScript Check | `cd mobile && npx tsc --noEmit` | 1/1 | 0 | Exit code `0` |
| Expo Config Verification | `cd mobile && npx expo config --type public` | 1/1 | 0 | Loaded `MediFlow AI` SDK 51 config |

**Total Automated Tests Executed:** **57 Passed, 0 Failed** (`24` backend unit + `16` backend HTTP security/integration + `17` Python AI/RAG).

## Not Executed / Blocked

- **Live MongoDB Atlas Persistence:** Not executed (`MONGODB_URI` is blank in local `backend/.env`).
- **Live Ollama (`llama3.2:3b`) Inference:** Not executed in automated runs (tests use mocked HTTP responses).
- **Android APK / AAB Build & Physical Device Test:** Not executed in this environment (requires Expo/EAS login or local Android SDK + signing keystore).
- **GitHub Actions Remote Run Verification:** `gh` CLI is not installed locally; inspect live runs at `https://github.com/vinaykumar-bille/Vinay_Kumar_pdd/actions`.
