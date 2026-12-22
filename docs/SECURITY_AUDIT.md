# MediFlow AI — Security Audit Summary

- **Audit Date:** `2026-12-22`
- **Branch:** `development/phase-2`
- **Scope:** Web (`web/`), Mobile (`mobile/`), Backend (`backend/`), AI Service (`ai-service/`)

> **Important:** Software tests and static hardening do **not** constitute formal HIPAA, GDPR, SOC 2, or clinical certification. Independent penetration testing and legal/clinical review are required before real patient deployment.

## Remediated Findings

| Severity | Finding | Remediation |
|---|---|---|
| **Critical** | Public `/api/auth/reset-password` allowed password reset with only `{ email, newPassword }` | Replaced with SHA-256 hashed, expiring (30-min), single-use reset tokens (`crypto.randomBytes(32)`) and constant-time `crypto.timingSafeEqual` verification. Never logs or returns raw tokens. |
| **Critical** | Public `/api/auth/register` accepted client-supplied `role` (privilege escalation to `ADMIN`) | Locked public registration to `role: 'PATIENT'` server-side; enforced minimum 8-char password. |
| **Critical** | Hardcoded fallback `JWT_SECRET` in `backend/src/middleware/auth.js` | Requires `JWT_SECRET` (min 32 chars) in production; generates ephemeral CSPRNG secret in dev/test. |
| **Critical** | Silent fallback to in-memory store in production (`backend/src/config/db.js`) | Throws fatal error in `NODE_ENV=production` when `MONGODB_URI` is missing or connection fails. |
| **Critical** | Unauthenticated `POST /api/seed/reset` wiped data store | Protected with `verifyAuth` + `authorizeRoles('ADMIN')` and permanently disabled when `NODE_ENV=production`. |
| **High** | Unprotected `/api/receptionist/*`, `/api/notifications/*`, `/api/analytics/audit-logs`, `/api/analytics/export/appointments` | Protected with `verifyAuth`, strict RBAC (`ADMIN` / clinical staff), and record ownership validation. Added CSV formula-injection neutralization and JWT-authenticated blob download. |
| **High** | Unauthenticated Socket.IO room `join(userId)` allowed eavesdropping on notifications | Added JWT handshake verification (`verifySocketToken`) and bound rooms strictly to `socket.user.id`. |
| **High** | Cross-doctor appointment & prescription modification | Enforced owning-doctor checks across `PATCH /appointments/:id/status`, `reschedule`, `cancel`, `GET /:id/history`, `POST /prescriptions`, and `PUT /doctors/:id/availability`. |
| **High** | Open CORS (`*`) with credentials in backend & FastAPI | Restricted backend CORS/Socket.IO via `ALLOWED_ORIGINS` and FastAPI CORS via `AI_ALLOWED_ORIGINS`. |
| **High** | Fake client fallback stores & public dummy PDF fallback | Removed client fallback stores, hardcoded ratings/trends/forecasts, and dummy W3C PDF fallback. Added `storageService.js` (AES-256-GCM encrypted private storage + authenticated `GET /api/records/:id/download` + audit logs). |
| **Medium** | Mass assignment on `PUT /api/patients/:id` | Explicit allowlist of mutable fields; token hashes stripped from responses. |
| **Medium** | Hardcoded `'Password@123'` assigned to walk-in patients | Replaced with CSPRNG 18-byte random password hash. |
| **Medium** | Missing NoSQL / prototype pollution input guard & security headers | Added `sanitizeRequestInput`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `HSTS` (prod), and dedicated auth rate limiter. |
| **High** | Web JWT stored only in `localStorage` | Added `HttpOnly`, `SameSite=Lax`, `Secure` (production) JWT cookie (`mediflow_jwt`) paired with double-submit `X-CSRF-Token` (`mediflow_csrf`) validation for cookie-authenticated mutations; web client clears `localStorage` token when cookie session is issued while preserving Bearer auth for native mobile apps. |
| **High** | Telehealth session lacked dedicated participant-only endpoint | Added `GET /api/appointments/:id/telehealth-session` allowing only assigned `PATIENT`, assigned `DOCTOR`, or `ADMIN` (`403` for unrelated users and receptionists), enforcing `VIDEO` mode & active status, setting `Cache-Control: no-store`, and writing `TELEHEALTH_SESSION_ACCESSED` audit logs. |
| **Medium** | Prompt-injection & prescription requests to AI assistant | Added prompt-injection refusal guard in **both** Python (`rag_service.py`) and Node fallback (`aiService.js`), plus deterministic emergency red-flag overrides. |

## Dependency Audit Snapshot (`npm audit --omit=dev`, 2026-12-22)

- **`backend/`**: **Reduced `4` → `2` total** (`2` critical, `0` high, `0` moderate). Safe `npm audit fix` resolved both `express` (`GHSA-4mjr-xmp4-gh2g` / `qs`) moderate findings. Remaining **`2` critical** (`mongodb` / `mongoose`) require breaking major **`mongoose@9.13.6`** (`GHSA-qmhq-mh7j-xr7c`, `GHSA-77w5-j825-v4qm`, `GHSA-c5cf-gf4q-92vj`) — **not** forced.
- **`web/`**: `2` total (`0` critical, `1` high, `1` moderate) — `react-router` / `react-router-dom` (`GHSA-x8j4-g9rr-8j87`, `GHSA-wrjc-x8rr-h8h6`, `GHSA-7m2v-44vx-v55w`, SSR-only `GHSA-337j-9hxr-rhxg`). Fix requires breaking major **`react-router-dom@7.18.8`** — **not** forced.
- **`mobile/`**: `13` total (`0` critical, `11` high, `2` moderate) — **ALL 13 trace to 3 build-time-only upstream advisories inside Expo SDK 58 tooling** (not bundled into the Android app runtime):
  - `GHSA-rwwr-mcmf-whxp` (**HIGH**, `plist` binary plist parser recursion — via `@expo/config-plugins` / `xcode` / `simple-plist`)
  - `GHSA-g3hv-75wg-m249` (**MODERATE**, `minimatch` globparts amplification DoS)
  - `GHSA-c859-jr93-m5j4` (**MODERATE**, `minimatch.escape()` mismatch)
  - *Why not auto-fixed:* `npm audit fix --force` downgrades `expo` from SDK `58` back to SDK `52` (`major=true`), which would break the working Android app. Track upstream Expo SDK 58 patch releases instead.

## Remaining External Setup Items

1. **Live MongoDB Atlas (`MONGODB_URI`)** — `mongoStore.js` Mongoose persistence adapter is now wired; provide `MONGODB_URI` in `backend/.env` to run live Atlas persistence tests.
2. **Outbound SMTP Credentials** — Zero-dependency `emailService.js` (SMTPS/STARTTLS) is wired into `/register` and `/forgot-password`; configure `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS` in secret storage for real delivery.
3. **Production Encryption Key (`DOCUMENT_ENCRYPTION_KEY`)** — Set a 32+ char key in production for AES-256-GCM medical record encryption (or swap `storageService.js` to private S3/R2/GCS bucket).
4. **Isolated Major Upgrade Branches Verified (2026-12-22):**
   - `chore/upgrade-mongoose-9` (`bb8e700`): **`0` vulnerabilities** (all `2` critical resolved), **`49/49` backend tests passed** (awaiting approval + live Atlas test before merge into `development/phase-2`).
   - `chore/upgrade-react-router-7` (`5ee4f40`): **`0` prod vulnerabilities**, **`vite build` passed in `8.37s`** (awaiting approval before merge into `development/phase-2`).
5. **Native Push Notifications:** `expo-notifications`, `expo-device`, and `expo-constants` are now installed and wired in `mobile/src/utils/pushNotifications.ts` with safe Expo Go/simulator/placeholder-`projectId` guards (`expo-doctor` `20/20`). Real Android push delivery requires `eas init` and a development/standalone build.
