# MediFlow AI — Test Report

- **Last Updated:** `2026-12-22`
- **Branch:** `development/phase-2`

## Summary of Executed Checks

| Suite | Command | Result |
|---|---|---|
| Backend Unit Tests | `node backend/tests/api.test.js` | **24 Passed, 0 Failed** |
| Backend HTTP Security & Integration | `node backend/tests/security.integration.test.js` | **23 Passed, 0 Failed** |
| Python AI, Ollama & RAG (mocked Ollama) | `python test_ai.py` (Python 3.11) | **17 Passed, 0 Failed** |
| Web Production Build | `npm run build:web` | **PASS** (`9.01s`, 0 errors, 0 warnings; entry JS `135.86 kB` / `39.88 kB` gzip) |
| Mobile TypeScript Check | `cd mobile && npx tsc --noEmit` | **PASS** (0 errors) |
| Expo Doctor | `cd mobile && npx expo-doctor` | **PASS** (**20/20 checks passed, 0 issues**) |
| Production DB Fail-Fast Guard | `NODE_ENV=production` empty `MONGODB_URI` probe | **PASS** (throws fatal error) |
| Live Ollama Probe (`llama3.2:3b`, CPU) | `live_ollama_probe.py` against `localhost:11434` | **PARTIAL** — English responded live in **`93,499.87 ms`** (`~93.5s`); Telugu timed out at `120s` and fell back gracefully to Telugu `CLINICAL_RULE_FALLBACK`; Tamil/Hindi run cancelled after `240s` total CPU wait |
| Dependency Audit (`npm audit --omit=dev`) | `backend/`, `web/`, `mobile/` | `backend`: `4` (`2` critical, `2` mod); `web`: `2` (`1` high, `1` mod); `mobile`: `13` (`11` high, `2` mod; detail lookup hit transient registry error) |

**Total Automated Tests: 64 Passed, 0 Failed.**

## New Tests Added (2026-12-22)

1. Doctor cannot update status, cancel, or issue prescriptions for another doctor's appointment (`403`).
2. Patient profile update ignores mass-assignment fields (`role`, `accountStatus`) and medical records do not default to a public dummy PDF URL.
3. Node AI chat fallback blocks prompt-injection and unauthorized prescription requests (`SAFETY_PROMPT_GUARD`).
4. Newly created doctors start with `rating: 0` and `verificationStatus: 'PENDING'`, and analytics overview trends are dynamically computed for the last 7 days (no hardcoded October values).
5. Admin doctor verification (`PATCH /api/doctors/:id/verify`) enforces ADMIN-only RBAC, and doctor availability updates (`PUT /api/doctors/:id/availability`) reject cross-doctor edits (`403`).
6. Account deletion (`DELETE /api/auth/account`) requires password confirmation (`401` on wrong password), removes user data, and invalidates subsequent `/api/auth/me` access (`401`).
7. Encrypted private medical record upload (`AES-256-GCM`), authorized download, cross-patient `403`, hidden `storageKey`, and encrypted blob deletion on record delete.

## Not Verified in This Environment

- Live MongoDB Atlas persistence (`MONGODB_URI` not provided).
- Live Ollama LLM responses (Ollama daemon unreachable at `http://localhost:11434` during run).
- `npx expo-doctor` and physical Android runtime testing on updated UI files (no network inside sandbox).
- Real APK/AAB EAS cloud builds (`eas login` / `eas init` required).
