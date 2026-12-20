# MediFlow AI — Changelog & Audit History

All notable technical changes, security remediations, branding updates, and architectural enhancements are documented in this file.

---

## [1.4.1] - 2026-12-21 (Branch: `development/phase-2` — Runtime Debug Audit)

### Security, Dependency & Documentation Fixes
- **`web/src/pages/Register.jsx`**: Removed hardcoded `Password@123`, `1998-05-14`, `Male`, `Chennai`, and pre-checked `termsConsent: true` defaults.
- **`render.yaml`**: Fixed Python AI service `healthCheckPath` from `/health` to `/api/ai/health`.
- **Safe `npm audit fix` (no `--force`)**:
  - `backend/`: `10` (`3` critical, `5` high) → `4` (`2` critical, `0` high, `2` moderate).
  - `web/`: `14` (`1` critical, `8` high) → `4` (`1` critical, `1` high, `2` moderate).
  - `mobile/`: `4` (`0` critical, `1` high) → `3` (`0` critical, `0` high, `3` moderate).
- **Updated outdated SDK 51 docs**: `ARCHITECTURE.md`, `MOBILE_BUILD_GUIDE.md`, `RELEASE_CHECKLIST.md`, `SECURITY_AUDIT.md`, `TEST_REPORT.md`.
- **Added `docs/FINAL_DEBUG_REPORT.md`** documenting all discovered issues, root causes, live probes, and remaining blockers.

---

## [1.4.0] - 2026-12-21 (Branch: `development/phase-2` — Expo SDK 58 Upgrade)

### Mobile Upgraded from Expo SDK 51 to SDK 58
- **Core Dependencies (`mobile/package.json` & `mobile/package-lock.json`)**:
  - Upgraded `expo` `~51.0.0` → `~58.1.4`, `react` `18.2.0` → `19.3.0`, `react-native` `0.74.5` → `0.88.2`, `expo-status-bar` `~1.12.1` → `~58.0.6`, `@babel/core` `^7.25.2`, `@types/react` `~19.3.0`, and `typescript` `~6.0.3`.
  - Added `expo-secure-store` `~58.0.4` for encrypted on-device JWT/session storage (`mobile/src/utils/secureStorage.ts`, wired into `mobile/src/context/AuthContext.tsx`).
  - Removed obsolete SDK 51 `metro` and `@react-native-community/cli-server-api` workaround pins (SDK 58 bundles `@expo/metro`).
  - Total `mobile/` packages reduced from `1,692` to `498`; `npm audit` findings reduced from **52** (`2` critical, `14` high, `29` moderate, `7` low) to **4** (`0` critical, `1` high, `3` moderate, `0` low).
- **SDK 58 Compatibility & Branding Fixes**:
  - `mobile/App.tsx`: Removed deprecated `backgroundColor` prop from `<StatusBar>` (RN 0.88 edge-to-edge); updated header title to `MediFlow AI`.
  - `mobile/app.json`: Registered `expo-secure-store` plugin and removed deprecated top-level `splash` field.

### Verification Results
- `npx tsc --noEmit` (`mobile/`): Passed (exit code `0`).
- `npx expo install --check`: `Dependencies are up to date` (exit code `0`).
- `npx expo-doctor`: **20/20 checks passed. No issues detected!**

---

## [1.3.0] - 2026-12-20 (Branch: `development/phase-2` — Milestones 3–5)

### Backend Security, Auth & Database Schema Hardening
- **`backend/src/middleware/auth.js`**: Removed hardcoded fallback `JWT_SECRET` (requires >=32-char env secret in production; CSPRNG ephemeral secret in dev/test). Added `verifySocketToken()` and `sanitizeRequestInput()` (NoSQL / prototype-pollution guard).
- **`backend/src/routes/authRoutes.js`**: Locked `/register` to `role: 'PATIENT'` (closed privilege escalation), enforced min 8-char password, replaced unauthenticated `/reset-password` with SHA-256 hashed single-use expiring tokens, removed email enumeration & `"Password@123"` disclosure on `/forgot-password`, added `/verify-email` and authenticated `/change-password`.
- **`backend/src/routes/notificationRoutes.js`, `receptionistRoutes.js`, `analyticsRoutes.js`**: Enforced `verifyAuth`, strict RBAC, ownership validation, CSV formula-injection neutralization, and CSPRNG random passwords for walk-in patients.
- **`backend/src/routes/doctorRoutes.js` & `recordRoutes.js`**: Enforced doctor ownership and blocked self-verification on `PUT /doctors/:id`; added file extension and `http(s)` URL validation on record uploads.
- **`backend/server.js` & `backend/src/config/openapi.js`**: Added restricted `ALLOWED_ORIGINS` CORS, JWT-authenticated Socket.IO rooms, security headers, auth rate limiter, ADMIN-only non-prod `/api/seed/reset`, graceful shutdown, and `/api/docs/openapi.json`.
- **`backend/src/config/db.js` & `backend/src/models/schemas.js`**: Reported truthful `connected`/`persistent` status; added partial unique index on active appointments; removed fake doctor rating defaults; added `Consultation`, `Feedback`, and `UserSession` schemas.
- **`backend/tests/security.integration.test.js`**: Added 16 real HTTP security, RBAC, single-use reset token, upload validation, concurrent booking race (`201` + `409`), and full lifecycle integration tests; wired into `package.json` `test` and `test:backend`.

### AI Lightweight RAG, Performance & Deployment Readiness
- **`ai-service/app/rag_service.py` & `ollama_service.py`**: Added RAM-friendly cosine-similarity RAG corpus with genuine WHO/CDC/NHS/MedlinePlus/MoHFW citations, `detect_prompt_injection()` refusal guard, and strict language validation (English, Telugu, Tamil, Hindi). Expanded `test_ai.py` to 17 tests.
- **`web/vite.config.js`**: Added `manualChunks` splitting (`react-vendor`, `charts`, `icons`) eliminating >500 kB chunk warning (`7.78s` build).
- **Deployment Configs**: Created `mobile/eas.json`, `web/vercel.json`, and `render.yaml`.
- **Documentation Suite**: Created `docs/MASTER_DEVELOPMENT_TRACKER.md`, `TEST_REPORT.md`, `SECURITY_AUDIT.md`, `DATABASE_SCHEMA.md`, `API_DOCUMENTATION.md`, `ARCHITECTURE.md`, `DEPLOYMENT_GUIDE.md`, `MOBILE_BUILD_GUIDE.md`, `AI_SAFETY.md`, and `RELEASE_CHECKLIST.md`.

### Verification Results
- **57 Automated Tests Passed, 0 Failed** (24 backend unit + 16 backend HTTP security/integration + 17 Python AI/RAG with mocked Ollama).
- Web production build: `7.78s`, 0 errors, 0 chunk-size warnings.
- Mobile TypeScript: 0 errors.

---

## [1.2.2] - 2026-12-20 (Branch: `development/phase-2` — Tasks 1 & 2)

### Removed Unsafe Demo & Fallback Data (Web & Mobile)
- **`mobile/src/services/api.ts`**:
  - Removed all fabricated production datasets (`FALLBACK_DOCTORS`, `fallbackAppointments`, `fallbackPrescriptions`, fake medical records, fake notifications, fake availability slots, and fake offline AI triage confidence `0.92`).
  - Added explicit development-only `DEMO_MODE` flag (`__DEV__ && EXPO_PUBLIC_DEMO_MODE === 'true'`), defaulting to `false` in production.
  - Added `formatApiError()` distinguishing HTTP server errors, timeouts, and unreachable backend errors; removed default `Password@123` parameter from `auth.login()`; added `auth.logout()`.
- **`mobile/src/context/AuthContext.tsx` & `mobile/src/screens/LoginScreen.tsx`**:
  - Removed default `Password@123` password, pre-filled shared credentials, and unconditional 1-click demo login buttons.
  - Gated `demoLogin()` strictly behind `DEMO_MODE` (throws outside explicit dev demo mode).
  - Updated `LoginScreen.tsx` to use clean MediFlow Navy (`#15324F`) / Teal (`#087F8C`) styling with rectangular `rounded` corners and no emojis.
- **Mobile Screens Error/Empty States & Cleanup**:
  - Updated `HomeScreen.tsx`, `DoctorSearchScreen.tsx`, `AppointmentsListScreen.tsx`, `PrescriptionsScreen.tsx`, and `BookingScreen.tsx` to show explicit network/server error messages with Retry buttons instead of silently displaying empty states or fake data.
  - Removed fake slot fallbacks in `BookingScreen.tsx`, fake `doc.rating` displays in `HomeScreen.tsx` and `DoctorSearchScreen.tsx`, hardcoded `'Vinay Kumar'` fallback in `HomeScreen.tsx`, and hardcoded past date `'2026-10-28'` in `AppointmentsListScreen.tsx`.
- **`web/src/utils/api.js`**:
  - Removed the entire `healthnet_mock_db` `localStorage` mock database and all silent fallback handlers.
  - Configured `API_BASE_URL` via `import.meta.env.VITE_API_URL` (instead of hardcoded localhost) and added explicit `DEMO_MODE = Boolean(import.meta.env.DEV && import.meta.env.VITE_DEMO_MODE === 'true')`.
  - Added `api.specializations` alias (fixing `api.specializations.getAll()` in `LandingPage.jsx`) and removed hardcoded fallback overview counts (`|| 8`, `|| 10`, `|| 42`, `|| 2`) from `LandingPage.jsx`.
- **`web/src/context/AuthContext.jsx` & `web/src/pages/Login.jsx`**:
  - Required both `medibook_active_user` and `medibook_jwt_token` on session restore; cleared stale user profiles lacking a JWT.
  - Removed default `Password@123` password and unconditional quick-demo login; gated dev demo access strictly behind `VITE_DEMO_MODE=true`; aligned dev demo emails with backend seed accounts; rebranded portal to **MediFlow AI** with Navy/Teal styling and no emojis.
- **`mobile/.env.example` & `web/.env.example`**:
  - Documented `EXPO_PUBLIC_DEMO_MODE=false` and `VITE_DEMO_MODE=false` (local `.env` files untouched).

### Verification Results
- `npx tsc --noEmit` (`mobile/`): Passed (exit code 0).
- `npm run build:web`: Built cleanly in 15.51s (0 errors; JS bundle reduced from `1,068.55 kB` to `1,051.25 kB`).
- `node backend/tests/api.test.js`: 24 Passed, 0 Failed.
- `ai-service/test_ai.py` (Python 3.11, mocked Ollama): 13 Passed, 0 Failed.

### Remaining Security Findings Queued for Tasks 3–6
- `backend/server.js`: Unauthenticated `POST /api/seed/reset`, open `cors({ origin: '*' })`, unauthenticated Socket.IO room `join`.
- `backend/src/routes/authRoutes.js`: Unauthenticated `/reset-password`, client-supplied `role` allowed on `/register`, email enumeration & default password disclosure in `/forgot-password`.
- MongoDB Atlas live connection verification and `origin/security/phase-1-hardening` review queued for Tasks 3–4.

---

## [1.2.1] - 2026-12-20 (Branch: `development/phase-2` — Milestone 1)

### Dependency Lock File & GitHub Actions CI Repairs
- **Synchronized `mobile/package-lock.json`**:
  - Added missing root `devDependencies` entry for `@react-native-community/cli-server-api` (`^13.6.9`) to match `mobile/package.json` commit `eb3703c`.
  - Hoisted `@react-native-community/cli-server-api@13.6.9` (with nested `ws@6.2.9`) and `metro@0.80.12` cleanly without manual `node_modules` copies.
  - Repaired 4 damaged empty stub entries in `mobile/package-lock.json` (`@types/istanbul-lib-report`, `@types/node`, `@types/prop-types`, `@types/yargs-parser`) that triggered `npm warn reify invalid or damaged lockfile detected`.
  - Verified clean `npm ci --prefix mobile` succeeded (exit code 0, 1691 packages added, 0 lockfile warnings).
- **Updated Node.js LTS & CI Pipeline (`.github/workflows/ci.yml`, `package.json`)**:
  - Upgraded CI runtime from EOL `node-version: 18.x` to `node-version: '22.x'` (LTS), satisfying `@supabase/supabase-js` (`>=20.0.0`) in `backend/` and `web/`.
  - Updated root `package.json` `engines.node` from `>=16.0.0` to `>=20.0.0`.
  - Added `'development/**'` to CI `push.branches` so `development/phase-2` pushes are verified by GitHub Actions.
  - Configured `cache-dependency-path` to cache all four workspace lock files (`package-lock.json`, `backend/package-lock.json`, `web/package-lock.json`, `mobile/package-lock.json`).

### Verification Results
- `npm ci --dry-run` (root, `backend/`, `web/`): Passed (exit code 0, 0 damaged lockfile entries).
- `npm ci --prefix mobile`: Passed (exit code 0, 1691 packages, 0 lockfile warnings).
- `metro/src/lib/TerminalReporter`, `@react-native-community/cli-server-api`, `compression`: Verified resolvable after clean `npm ci`.
- `node backend/tests/api.test.js`: 24 Passed, 0 Failed.
- `ai-service/test_ai.py` (Python 3.11, mocked Ollama): 13 Passed, 0 Failed.
- `npm run build:web`: Built cleanly in 26.59s (0 errors; chunk-size warning noted).
- `cd mobile && npx tsc --noEmit`: Passed (exit code 0).
- `cd mobile && npx expo config --type public`: Loaded MediFlow AI SDK 51 config cleanly.

### Known Remaining Issues (Queued for Subsequent Milestones)
- `mobile/` reports 52 `npm audit` vulnerabilities (7 low, 29 moderate, 14 high, 2 critical) inherited from Expo SDK 51 / React Native 0.74 transitive dependencies.
- Web bundle emits a Vite chunk-size warning (`1,068.55 kB` JS bundle) and stale `caniuse-lite` browserslist warning.
- Live Ollama (`llama3.2:3b`), `mobile/src/services/api.ts` fallback dataset removal, Expo SDK doctor/install check, and Android device/emulator testing remain for subsequent milestones.

---

## [1.2.0] - 2026-11-25

### 🔐 Security & Authentication Repairs
- **Removed Fake Client JWT Tokens**:
  - `mobile/src/services/api.ts`: Removed client-side dummy token generation on login/registration failure. Now properly bubbles real server error messages.
  - `web/src/utils/api.js`: Eliminated `mock_jwt_token_sample_2026` generation in `apiRequest`.
  - `mobile/src/context/AuthContext.tsx`: Initialized `user` and `token` as `null` instead of pre-populating with mock identities.
- **Strict Password & Credential Verification**:
  - `backend/src/routes/authRoutes.js`: Required email and password on `/login`. Enforced `bcrypt.compare` against hashed credentials, eliminating fallback bypasses.
- **Role-Based Access Control (RBAC) & Ownership Validation**:
  - `backend/src/routes/appointmentRoutes.js`: Enforced `verifyAuth` and patient session binding (`req.user.id`). Restricted status changes to clinical staff (`RECEPTIONIST`, `DOCTOR`, `ADMIN`).
  - `backend/src/routes/prescriptionRoutes.js`: Restricted prescription creation to `DOCTOR` and `ADMIN` roles, bound to authenticated doctor identity. Added `GET /:id` with doctor/patient ownership checks.
  - `backend/src/routes/recordRoutes.js`: Protected patient medical records from cross-patient access on `GET /:patientId`, `POST /`, and `DELETE /:id`.
  - `backend/src/routes/patientRoutes.js`: Protected patient listings to staff only; restricted profile inspection and edits to record owner.

### 📅 Appointment Scheduling & Reliability
- **Doctor Working-Day & Leave Enforcement**:
  - Updated `backend/src/models/store.js` (`createAppointment` and `rescheduleAppointment`) and `appointmentRoutes.js` to validate requested dates against doctor working days and leaves.
- **Past-Date Prevention**:
  - Strictly rejected appointment bookings and rescheduling attempts with dates prior to current local date. Added `min={todayStr}` in date picker.
- **Removed Hardcoded Patient Identities**:
  - `web/src/pages/LandingPage.jsx`: Replaced fixed `usr_pat_1` with authenticated session user (`user.id`, `user.name`). Redirects unauthenticated users to `/login`.
  - `mobile/src/screens/BookingScreen.tsx`: Replaced fixed `usr_1` fallback with authenticated `user.id`.
- **Parameter Aliasing**:
  - Extended appointment routes to support both `date`/`appointmentDate` and `timeSlot`/`startTime` seamlessly across web and mobile clients.

### 🎨 Branding, UI Design System & Icon Assets
- **Unified MediFlow AI Branding**:
  - Rebranded all occurrences of "MediBook AI" and "HealthNet" across Web and Mobile UI components, headers, footers, notifications, and metadata.
  - Updated page titles in `web/index.html` ("MediFlow AI | Doctor Appointments") and `mobile/app.json`.
- **Production Icon Generation**:
  - Generated 1024x1024 mobile app icon (`mobile/assets/icon.png`), adaptive icon (`mobile/assets/adaptive-icon.png`), and splash screen (`mobile/assets/splash.png`).
  - Generated web favicons: `web/public/favicon.ico`, `favicon-32x32.png`, `favicon-16x16.png`, and `apple-touch-icon.png` (180x180).
  - Designed with crisp white background, Teal cross (`#087F8C`), and Navy heartbeat ECG line (`#15324F`).
- **Cohesive Design Palette**:
  - Updated `web/tailwind.config.js` with Deep Trust Navy `#15324F`, Health Clean Teal `#087F8C`, Soft Muted Gray `#F5F7F9`, and Charcoal `#202B36`.
  - Converted buttons to rectangular shapes with 6–8px radius (`rounded-lg`), removed pill-shaped buttons and purple gradients.
- **Removed Fake Metrics & Content**:
  - `LandingPage.jsx`: Replaced arbitrary star ratings and fake review counts with verified clinical credentials and experience badges.
  - Implemented primary headline: **Find Doctors and Book Appointments Online**.
  - Implemented subtitle: **Search doctors by specialization and availability, schedule consultations, and manage appointments from one secure platform.**
  - Implemented clear CTAs: **Find a Doctor**, **View My Appointments**, **Sign In**, **Register**.

### ⚖️ Legal & Regulatory Compliance Pages
- **Web Legal Pages**:
  - Created `web/src/pages/PrivacyPolicy.jsx` (`/privacy-policy`) detailing HIPAA/GDPR alignment, encryption standards (TLS 1.3, AES-256), and patient data rights.
  - Created `web/src/pages/TermsAndConditions.jsx` (`/terms-and-conditions`) covering medical disclaimers, informed telehealth consent, and cancellation terms.
  - Linked legal pages from `web/src/components/Footer.jsx`.
- **Mobile Legal Modal**:
  - Added dedicated Legal & Compliance modal viewer accessible from `mobile/src/screens/ProfileScreen.tsx`.

### 🌐 Multilingual AI Healthcare Assistant
- **Multilingual Support**:
  - Supported languages: **English**, **Telugu (తెలుగు)**, **Tamil (தமிழ்)**, and **Hindi (हिन्दी)**.
  - Added language selector dropdown in `web/src/components/HealthcareChat.jsx` and chips in `mobile/src/screens/AIAssistantScreen.tsx`.
  - Updated `ai-service/app/main.py` and `ollama_service.py` with language-specific directives while preserving English clinical terminology.
  - Updated `backend/src/routes/aiRoutes.js` and `aiService.js` to forward language parameters.

### 🧪 Automated Verification
- Expanded backend automated tests to 24 tests covering role authorization, working-day validation, password security, and record retrieval.
- Maintained 13 Python AI & Ollama tests verifying emergency triage, model queries, fallback resilience, and prompt safety guardrails.
- Verified web frontend production build (`npm run build:web`).
- Verified mobile TypeScript compilation (`npx tsc --noEmit`).
