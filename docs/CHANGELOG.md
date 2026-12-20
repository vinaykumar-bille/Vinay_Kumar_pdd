# MediFlow AI — Changelog & Audit History

All notable technical changes, security remediations, branding updates, and architectural enhancements are documented in this file.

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
