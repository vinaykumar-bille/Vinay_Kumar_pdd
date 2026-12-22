import express from 'express';
import dbStore from '../models/store.js';
import { verifyAuth, authorizeRoles } from '../middleware/auth.js';

const router = express.Router();

// List all doctors with filtering and search
router.get('/', async (req, res) => {
  try {
    const { specialization, department, clinicId, consultationMode, search } = req.query;
    const list = await dbStore.getAllDoctors({ specialization, department, clinicId, consultationMode, search });
    res.json(list);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Specializations
router.get('/specializations', async (req, res) => {
  try {
    const list = await dbStore.getAllSpecializations();
    res.json(list);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/specializations', verifyAuth, authorizeRoles('ADMIN'), async (req, res) => {
  try {
    const newSpec = await dbStore.createSpecialization(req.body);
    res.status(201).json(newSpec);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Clinics
router.get('/clinics', async (req, res) => {
  try {
    const list = await dbStore.getAllClinics();
    res.json(list);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Single doctor details
router.get('/:id', async (req, res) => {
  try {
    const doctor = await dbStore.getDoctorById(req.params.id);
    if (!doctor) {
      return res.status(404).json({ error: 'Doctor not found.' });
    }
    const availability = await dbStore.getDoctorAvailability(doctor.id);
    res.json({ ...doctor, availability });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Dynamic availability slots for date
router.get('/:id/availability', async (req, res) => {
  try {
    const { id } = req.params;
    const { date } = req.query;

    if (!date) {
      const schedule = await dbStore.getDoctorAvailability(id);
      return res.json(schedule);
    }

    const slotsData = await dbStore.getDoctorSlotsForDate(id, date);
    res.json(slotsData);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Update doctor availability schedule (Owning doctor or Admin)
router.put('/:id/availability', verifyAuth, authorizeRoles('ADMIN', 'DOCTOR'), async (req, res) => {
  try {
    if (req.user.role === 'DOCTOR' && req.user.docId !== req.params.id && req.user.id !== req.params.id) {
      return res.status(403).json({ error: 'Access denied: You can only update your own schedule.' });
    }
    const doctor = await dbStore.getDoctorById(req.params.id);
    if (!doctor) {
      return res.status(404).json({ error: 'Doctor not found.' });
    }

    const ALLOWED_SCHEDULE_FIELDS = [
      'workingDays',
      'startTime',
      'endTime',
      'slotDurationMinutes',
      'breaks',
      'leaveDates',
      'consultationModes'
    ];
    const updates = {};
    for (const key of ALLOWED_SCHEDULE_FIELDS) {
      if (Object.prototype.hasOwnProperty.call(req.body, key)) {
        updates[key] = req.body[key];
      }
    }

    const updated = await dbStore.updateDoctorAvailability(req.params.id, updates);
    if (Array.isArray(updates.workingDays)) {
      await dbStore.updateDoctor(req.params.id, { availableDays: updates.workingDays });
    }

    await dbStore.logAudit({
      userId: req.user.id,
      userName: req.user.name,
      userRole: req.user.role,
      action: 'UPDATE_DOCTOR_AVAILABILITY',
      entityType: 'DOCTOR',
      entityId: req.params.id,
      details: `Updated schedule for ${doctor.name}`
    });

    res.json(updated);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Approve or reject doctor verification status (Admin only)
router.patch('/:id/verify', verifyAuth, authorizeRoles('ADMIN'), async (req, res) => {
  try {
    const { verificationStatus } = req.body;
    const allowed = ['VERIFIED', 'PENDING', 'REJECTED'];
    const normalized = String(verificationStatus || '').toUpperCase();
    if (!allowed.includes(normalized)) {
      return res.status(400).json({ error: 'verificationStatus must be VERIFIED, PENDING, or REJECTED.' });
    }

    const doctor = await dbStore.getDoctorById(req.params.id);
    if (!doctor) {
      return res.status(404).json({ error: 'Doctor not found.' });
    }

    const updated = await dbStore.updateDoctor(req.params.id, { verificationStatus: normalized });

    await dbStore.logAudit({
      userId: req.user.id,
      userName: req.user.name,
      userRole: req.user.role,
      action: 'VERIFY_DOCTOR',
      entityType: 'DOCTOR',
      entityId: req.params.id,
      details: `Set verificationStatus for ${doctor.name} to ${normalized}`
    });

    res.json(updated);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Create doctor (Admin only)
router.post('/', verifyAuth, authorizeRoles('ADMIN'), async (req, res) => {
  try {
    const newDoc = await dbStore.createDoctor(req.body);
    res.status(201).json(newDoc);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Update doctor (Admin or owning doctor; only Admin can change verificationStatus)
router.put('/:id', verifyAuth, authorizeRoles('ADMIN', 'DOCTOR'), async (req, res) => {
  try {
    if (req.user.role === 'DOCTOR' && req.user.docId !== req.params.id && req.user.id !== req.params.id) {
      return res.status(403).json({ error: 'Access denied: You can only update your own doctor profile.' });
    }
    const updates = { ...req.body };
    if (req.user.role !== 'ADMIN') {
      delete updates.verificationStatus;
      delete updates.role;
    }
    const updated = await dbStore.updateDoctor(req.params.id, updates);
    if (!updated) return res.status(404).json({ error: 'Doctor not found.' });
    res.json(updated);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Delete doctor (Admin only)
router.delete('/:id', verifyAuth, authorizeRoles('ADMIN'), async (req, res) => {
  try {
    await dbStore.deleteDoctor(req.params.id);
    res.json({ success: true, message: 'Doctor profile and schedule removed successfully.' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
