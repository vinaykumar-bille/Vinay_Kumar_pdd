# MediFlow AI — Database Schema (`backend/src/models/schemas.js`)

Mongoose schemas are defined for **MongoDB Atlas** persistence. Local development without `MONGODB_URI` operates in explicitly labeled `IN_MEMORY_DEV_ONLY` mode (`connected: false, persistent: false`).

## Collections & Key Indexes

| Collection | Key Fields | Constraints & Indexes |
|---|---|---|
| `User` | `name`, `email`, `passwordHash`, `role`, `accountStatus`, `emailVerified`, `verificationTokenHash`, `passwordResetTokenHash`, `passwordResetExpiresAt`, `docId` | Unique `email` (lowercased); role enum `['ADMIN','DOCTOR','PATIENT','RECEPTIONIST']`; `accountStatus` enum includes `'PENDING_VERIFICATION'` |
| `Patient` | `userId`, `bloodGroup`, `allergies`, `chronicConditions`, `emergencyContactName`, `emergencyContactPhone`, `medicalHistoryNotes` | Unique `userId` |
| `Doctor` | `userId`, `name`, `email`, `specialization`, `department`, `qualifications`, `registrationNumber`, `experienceYears`, `consultationFee`, `verificationStatus`, `rating`, `reviewCount` | Indexed `specialization`, `department`, `clinicId`, `verificationStatus`; defaults `verificationStatus: 'PENDING'`, `rating: 0`, `reviewCount: 0` |
| `Clinic` | `name`, `address`, `city`, `phone`, `email`, `departments`, `operatingHours`, `consultationModes` | Timestamps enabled |
| `Specialization` | `name`, `description`, `icon`, `active`, `doctorCount` | Unique `name` |
| `DoctorAvailability` | `doctorId`, `clinicId`, `workingDays`, `startTime`, `endTime`, `slotDurationMinutes`, `breaks`, `leaveDates` | Unique `doctorId` |
| `Appointment` | `appointmentNumber`, `patientId`, `doctorId`, `department`, `appointmentDate`, `startTime`, `consultationType`, `status`, `cancellationReason`, `rescheduleHistory` | Unique `appointmentNumber`; **partial unique index** on `{ doctorId: 1, appointmentDate: 1, startTime: 1 }` for active statuses (`PENDING`, `CONFIRMED`, `RESCHEDULED`, `CHECKED_IN`, `IN_CONSULTATION`) to prevent concurrent double-booking |
| `Prescription` | `appointmentId`, `patientId`, `doctorId`, `diagnosis`, `medications[]`, `advice`, `followUpDate`, `issuedAt` | Indexed `appointmentId`, `patientId`, `doctorId` |
| `MedicalRecord` | `patientId`, `fileName`, `fileSize`, `mimeType`, `recordType`, `description`, `fileUrl`, `uploadedAt` | Indexed `patientId` |
| `Notification` | `userId`, `title`, `message`, `type`, `read` | Indexed `userId`, `read` |
| `Consultation` | `appointmentId`, `patientId`, `doctorId`, `mode`, `roomId`, `status`, `startedAt`, `endedAt`, `notes` | Unique `appointmentId`; indexed `patientId`, `doctorId` |
| `Feedback` | `appointmentId`, `patientId`, `doctorId`, `rating` (1–5), `comment` | Unique `appointmentId`; indexed `patientId`, `doctorId` |
| `UserSession` | `userId`, `tokenHash`, `userAgent`, `ipAddress`, `revoked`, `expiresAt` | Unique `tokenHash`; indexed `userId`, `revoked`, `expiresAt` |
| `AuditLog` | `userId`, `userName`, `userRole`, `action`, `entityType`, `entityId`, `details`, `timestamp` | Indexed `userId`, `action`, `timestamp` |

## Backup & Recovery Guidance

- Enable automated daily snapshots and point-in-time recovery (PITR) on MongoDB Atlas M10+ clusters for production.
- Never store `MONGODB_URI` or database exports containing real patient information in Git.
