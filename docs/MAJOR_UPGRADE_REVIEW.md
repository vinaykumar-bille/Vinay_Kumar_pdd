# MediFlow AI — Major Dependency Upgrade Review

- **Date:** `2026-12-22`
- **Branch:** `development/phase-2`
- **Policy:** Do **not** run `npm audit fix --force`. Evaluate major upgrades on an isolated branch after live MongoDB Atlas and full E2E checks are available.

---

## 1. Backend: `mongoose@8.3.1` → `mongoose@9.13.6+`

### Advisories Addressed by Upgrade
- `GHSA-qmhq-mh7j-xr7c` (**Critical**): MongoDB Node.js driver SRV validation redirect.
- `GHSA-77w5-j825-v4qm` (**High**): MongoDB driver timeout reply mismatch.
- `GHSA-c5cf-gf4q-92vj` (**Moderate**): MongoDB driver OIDC `ALLOWED_HOSTS` confusion.
- *(Note: `express` and `qs` moderate advisories were already resolved non-breakingly in commit `9a3bae5`.)*

### Codebase Impact Audit (`backend/src/models/schemas.js`, `backend/src/models/mongoStore.js`, `backend/src/config/db.js`)
- **`schemas.js`:** Uses standard `mongoose.Schema`, `unique: true`, `index: true`, and `partialFilterExpression` — compatible with Mongoose 9; verify no deprecated `useNewUrlParser` / `useUnifiedTopology` options (already absent in `db.js`).
- **`mongoStore.js`:** Uses `findByIdAndUpdate(..., { new: true })`, `findOneAndUpdate(..., { upsert: true, new: true })`, `find().lean()`, `countDocuments()`, and `updateOne(..., { $setOnInsert }, { upsert: true })`.
  - Check **Mongoose 9** breaking change: `returnDocument: 'after'` replaces `{ new: true }` warnings/removals in strict mode — update all `new: true` options during migration.
  - Verify `11000` duplicate-key error handling on `AppointmentSchema` partial unique index against a **live MongoDB Atlas** cluster (not just in-memory tests).
- **Recommended Safe Rollout:**
  1. Branch `chore/upgrade-mongoose-9` from `development/phase-2`.
  2. Install `mongoose@^9.13.6` inside `backend/`.
  3. Update `{ new: true }` → `{ returnDocument: 'after' }` in `mongoStore.js`.
  4. Run `npm run test:backend` AND live MongoDB Atlas CRUD + concurrency tests before merging.

---

## 2. Web: `react-router-dom@6.22.3` → `react-router-dom@7.18.8+`

### Advisories Addressed by Upgrade
- `GHSA-x8j4-g9rr-8j87` (**High**): Polynomial-time ReDoS in `matchPath` / `matchRoutes` trailing-slash handling.
- `GHSA-wrjc-x8rr-h8h6` (**Moderate**): Open redirect via backslash in `<Link>` / `useNavigate`.
- `GHSA-7m2v-44vx-v55w` (**Moderate**): Open redirect via tab character in `redirect()`.
- `GHSA-337j-9hxr-rhxg` (**Moderate**, SSR-only — not applicable to MediFlow's client-side SPA build).

### Codebase Impact Audit (`web/src/`)
- Uses `BrowserRouter` (`main.jsx`), `Routes`, `Route`, `Link`, `Navigate`, `useNavigate`, `useLocation`, `useParams`.
- Does **not** use loaders, actions, `redirect()`, or SSR hydration.
- **Recommended Safe Rollout:**
  1. Branch `chore/upgrade-react-router-7` from `development/phase-2`.
  2. Upgrade `react-router-dom@^7.18.8` inside `web/` (or migrate imports cleanly; v7 maintains `<BrowserRouter>` SPA compatibility with `v7_startTransition` / `v7_relativeSplatPath` flags already standard).
  3. Run `npm run build:web` and manually verify `/`, `/login`, `/register`, `/about`, `/contact`, `/medical-disclaimer`, `/privacy-policy`, `/terms-and-conditions`, `/telehealth-room/:id`, and `404` routes.

---

## 3. Mobile: Expo SDK `58` (Preserved — Do Not Downgrade)
- All `13` `npm audit --omit=dev` findings trace to **3 build-time-only** upstream packages (`plist` `GHSA-rwwr-mcmf-whxp`, `minimatch` `GHSA-g3hv-75wg-m249`, `minimatch` `GHSA-c859-jr93-m5j4`).
- None run on the Android device runtime; `npm audit fix --force` would downgrade `expo` to SDK `52` and break the working app.
- Track upstream Expo SDK 58 patch releases instead.
