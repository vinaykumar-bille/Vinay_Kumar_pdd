import express from 'express';
import dbStore from '../models/store.js';
import { verifyAuth, authorizeRoles } from '../middleware/auth.js';

const router = express.Router();

// Neutralize CSV formula injection (=, +, -, @)
const safeCsvCell = (value) => {
  const str = String(value ?? '').replace(/"/g, '""');
  const prefixed = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${prefixed}"`;
};

// Aggregate non-PHI overview counts (safe for landing page & dashboards)
router.get('/overview', async (_req, res) => {
  try {
    const stats = await dbStore.getAnalyticsOverview();
    res.json(stats);
  } catch {
    res.status(500).json({ error: 'Unable to retrieve analytics overview.' });
  }
});

// CSV Export data generator (ADMIN ONLY — contains patient appointment data)
router.get('/export/appointments', verifyAuth, authorizeRoles('ADMIN'), async (_req, res) => {
  try {
    const list = await dbStore.getAllAppointments();
    const rows = [
      ['AppointmentNumber', 'PatientName', 'DoctorName', 'Department', 'Date', 'Time', 'Type', 'Status', 'Reason'],
      ...list.map((a) => [
        safeCsvCell(a.appointmentNumber),
        safeCsvCell(a.patientName),
        safeCsvCell(a.doctorName),
        safeCsvCell(a.department),
        safeCsvCell(a.appointmentDate),
        safeCsvCell(a.startTime),
        safeCsvCell(a.consultationType),
        safeCsvCell(a.status),
        safeCsvCell(a.reasonForVisit || '')
      ])
    ];

    const csvContent = rows.map((r) => r.join(',')).join('\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="mediflow_appointments_export.csv"');
    res.send(csvContent);
  } catch {
    res.status(500).json({ error: 'Unable to export appointments.' });
  }
});

// System Audit Logs (ADMIN ONLY)
router.get('/audit-logs', verifyAuth, authorizeRoles('ADMIN'), async (req, res) => {
  try {
    const parsedLimit = parseInt(req.query.limit, 10);
    const limit = Number.isFinite(parsedLimit) ? Math.min(Math.max(parsedLimit, 1), 200) : 50;
    const logs = await dbStore.getAuditLogs(limit);
    res.json(logs);
  } catch {
    res.status(500).json({ error: 'Unable to retrieve audit logs.' });
  }
});

export default router;
