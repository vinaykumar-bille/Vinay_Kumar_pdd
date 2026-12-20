# MediFlow AI — API Documentation

Live OpenAPI 3.0.3 JSON specification is served by the backend at:

```text
GET http://localhost:5000/api/docs/openapi.json
```

All protected routes require:

```http
Authorization: Bearer <JWT_TOKEN>
```

## Core Endpoints

| Group | Method & Path | Auth / Role | Purpose |
|---|---|---|---|
| System | `GET /api/health` | Public | Health check & truthful DB status (`connected`, `persistent`, `mode`) |
| System | `GET /api/docs/openapi.json` | Public | OpenAPI 3.0.3 JSON spec |
| System | `POST /api/seed/reset` | `ADMIN` (disabled in production) | Reset synthetic dev store |
| Auth | `POST /api/auth/register` | Public (locked to `PATIENT`) | Register patient account (min 8-char password) |
| Auth | `POST /api/auth/login` | Public (rate-limited) | Verify bcrypt credentials & issue JWT |
| Auth | `GET /api/auth/me` | Authenticated | Return active profile (safe fields only) |
| Auth | `POST /api/auth/change-password` | Authenticated | Change password with current password check |
| Auth | `POST /api/auth/verify-email` | Public | Consume single-use verification token |
| Auth | `POST /api/auth/forgot-password` | Public (rate-limited) | Generate expiring single-use reset token (no enumeration) |
| Auth | `POST /api/auth/reset-password` | Public (token required) | Reset password via valid SHA-256 hashed token |
| Doctors | `GET /api/doctors` | Public | Search/filter doctors |
| Doctors | `GET /api/doctors/specializations` | Public | List clinical specializations |
| Doctors | `GET /api/doctors/:id/availability?date=YYYY-MM-DD` | Public | Dynamic open slots honoring working days, leaves, and bookings |
| Doctors | `POST /api/doctors` / `DELETE /api/doctors/:id` | `ADMIN` | Manage doctor registry |
| Doctors | `PUT /api/doctors/:id` | `ADMIN` or owning `DOCTOR` | Update profile (non-admins cannot edit `verificationStatus`) |
| Appointments | `GET /api/appointments` | Authenticated (role-scoped) | List own / assigned appointments |
| Appointments | `POST /api/appointments` | Authenticated | Concurrency-safe booking bound to `req.user.id` |
| Appointments | `PATCH /api/appointments/:id/reschedule` | Owner / Staff | Reschedule with working-day/leave/past-date validation |
| Appointments | `PATCH /api/appointments/:id/cancel` | Owner / Staff | Cancel and release slot |
| Appointments | `PATCH /api/appointments/:id/status` | Clinical Staff | Status updates (`CHECKED_IN`, `IN_CONSULTATION`, `COMPLETED`) |
| Prescriptions | `GET /api/prescriptions` | Authenticated (role-scoped) | View authorized prescriptions |
| Prescriptions | `POST /api/prescriptions` | `DOCTOR` / `ADMIN` | Issue digital prescription |
| Records | `GET /api/records/:patientId` | Owner / Staff | Retrieve patient records |
| Records | `POST /api/records` | Owner / Staff | Upload validated record metadata (`.pdf`, images, `.dcm`, `.txt`, `.csv`) |
| Records | `DELETE /api/records/:id` | Owner / Staff | Delete record |
| Notifications | `GET /api/notifications/:userId` | Owner / `ADMIN` | Retrieve notifications |
| Notifications | `PATCH /api/notifications/:id/read` | Owner / `ADMIN` | Mark single notification read |
| Notifications | `PUT /api/notifications/:userId/read` | Owner / `ADMIN` | Mark all notifications read |
| Receptionist | `GET /api/receptionist/queue` | `RECEPTIONIST` / `DOCTOR` / `ADMIN` | Clinic waiting queue |
| Receptionist | `POST /api/receptionist/check-in/:id` | Staff | Check in patient |
| Receptionist | `POST /api/receptionist/call-in/:id` | Staff | Move to `IN_CONSULTATION` |
| Receptionist | `POST /api/receptionist/book` (`/walk-in`) | Staff | Walk-in booking (CSPRNG random password for new accounts) |
| Analytics | `GET /api/analytics/overview` | Public (non-PHI aggregates) | Hospital counts |
| Analytics | `GET /api/analytics/audit-logs` | `ADMIN` | Audit log stream |
| Analytics | `GET /api/analytics/export/appointments` | `ADMIN` | CSV export with formula-injection protection |
| AI | `POST /api/ai/chat` | Authenticated | Multilingual RAG + Ollama + emergency safety override |
| AI | `GET /api/ai/ollama/status` | Authenticated / Health | Ollama connectivity & model availability |
| AI | `POST /api/ai/triage` / `specialty-guidance` / `recommend-doctors` | Authenticated | Symptom NLP triage & doctor ranking |
| AI | `GET /api/ai/appointment-forecast` | Authenticated | 7-day operational demand forecast |
