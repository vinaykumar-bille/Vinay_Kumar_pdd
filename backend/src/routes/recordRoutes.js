import express from 'express';
import dbStore from '../models/store.js';
import { verifyAuth } from '../middleware/auth.js';
import {
  validateMedicalFileMeta,
  saveEncryptedDocument,
  readEncryptedDocument,
  deleteEncryptedDocument
} from '../services/storageService.js';

const router = express.Router();

// Retrieve medical records by patient ID (Protected by patient ownership & clinical staff role)
router.get('/:patientId', verifyAuth, async (req, res) => {
  try {
    const targetPatientId = req.params.patientId;

    if (req.user.role === 'PATIENT' && targetPatientId !== req.user.id) {
      return res.status(403).json({ error: 'Access denied: You cannot view records of another patient.' });
    }

    const list = await dbStore.getRecordsByPatient(targetPatientId);
    res.json(list);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Upload a new medical record (supports optional AES-256-GCM encrypted private file payload via contentBase64)
router.post('/', verifyAuth, async (req, res) => {
  try {
    let { patientId, fileName, fileSize, mimeType, recordType, description, fileUrl, contentBase64 } = req.body;

    // Enforce patient identity from authenticated session
    if (req.user.role === 'PATIENT') {
      patientId = req.user.id;
    } else if (!patientId) {
      return res.status(400).json({ error: 'patientId is required.' });
    }

    const { cleanName } = validateMedicalFileMeta(fileName, mimeType, 0);

    const cleanUrl = fileUrl ? String(fileUrl).trim() : '';
    if (cleanUrl && !/^https?:\/\//i.test(cleanUrl)) {
      return res.status(400).json({ error: 'Invalid fileUrl protocol. Only http/https URLs are allowed.' });
    }

    const patient = await dbStore.findUserById(patientId);
    if (!patient) {
      return res.status(404).json({ error: 'Patient account not found.' });
    }

    let storageKey = '';
    let resolvedSize = fileSize || 'Metadata only';
    if (contentBase64 && typeof contentBase64 === 'string') {
      const cleanedB64 = contentBase64.replace(/^data:[^;]+;base64,/, '');
      const buf = Buffer.from(cleanedB64, 'base64');
      const saved = saveEncryptedDocument(cleanName, mimeType, buf);
      storageKey = saved.storageKey;
      resolvedSize = saved.fileSizeLabel;
    }

    const newRecord = await dbStore.createRecord({
      patientId,
      patientName: patient.name,
      fileName: cleanName,
      fileSize: resolvedSize,
      mimeType: mimeType || '',
      recordType: recordType || 'LAB_REPORT',
      description: description || 'Clinical diagnostic document',
      fileUrl: storageKey ? '' : cleanUrl,
      storageKey
    });

    await dbStore.logAudit({
      userId: req.user.id,
      userName: req.user.name,
      userRole: req.user.role,
      action: 'UPLOAD_MEDICAL_RECORD',
      entityType: 'MEDICAL_RECORD',
      entityId: newRecord.id,
      details: `Uploaded ${newRecord.recordType} document (${cleanName})${storageKey ? ' [AES-256-GCM encrypted private storage]' : ''} for patient ${patientId}`
    });

    // Do not expose internal filesystem storageKey in API response
    const { storageKey: _sk, ...safeRecord } = newRecord;
    res.status(201).json({ ...safeRecord, hasEncryptedFile: Boolean(storageKey) });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Download an encrypted private medical record (strict ownership & audit log)
router.get('/:id/download', verifyAuth, async (req, res) => {
  try {
    const record = await dbStore.getRecordById(req.params.id);
    if (!record) {
      return res.status(404).json({ error: 'Record not found.' });
    }
    if (req.user.role === 'PATIENT' && record.patientId !== req.user.id) {
      return res.status(403).json({ error: 'Access denied: You cannot download another patient\'s medical record.' });
    }
    if (!record.storageKey) {
      return res.status(404).json({ error: 'No private encrypted file is attached to this record.' });
    }

    const decrypted = readEncryptedDocument(record.storageKey);
    if (!decrypted) {
      return res.status(404).json({ error: 'Stored document blob not found.' });
    }

    await dbStore.logAudit({
      userId: req.user.id,
      userName: req.user.name,
      userRole: req.user.role,
      action: 'DOWNLOAD_MEDICAL_RECORD',
      entityType: 'MEDICAL_RECORD',
      entityId: record.id,
      details: `Authorized download of ${record.fileName} for patient ${record.patientId}`
    });

    res.setHeader('Content-Type', record.mimeType || 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename="${String(record.fileName).replace(/"/g, '')}"`);
    res.setHeader('Cache-Control', 'no-store');
    res.send(decrypted);
  } catch (error) {
    res.status(500).json({ error: error.message || 'Unable to download medical record.' });
  }
});

// Delete medical record (Ownership verification enforced)
router.delete('/:id', verifyAuth, async (req, res) => {
  try {
    const record = await dbStore.getRecordById(req.params.id);
    if (!record) {
      return res.status(404).json({ error: 'Record not found.' });
    }

    if (req.user.role === 'PATIENT' && record.patientId !== req.user.id) {
      return res.status(403).json({ error: 'Access denied: You cannot delete another patient\'s records.' });
    }

    if (record.storageKey) {
      deleteEncryptedDocument(record.storageKey);
    }
    await dbStore.deleteRecord(req.params.id);

    await dbStore.logAudit({
      userId: req.user.id,
      userName: req.user.name,
      userRole: req.user.role,
      action: 'DELETE_MEDICAL_RECORD',
      entityType: 'MEDICAL_RECORD',
      entityId: req.params.id,
      details: `Deleted medical record ${record.fileName} for patient ${record.patientId}`
    });

    res.json({ success: true, message: 'Medical record deleted successfully.' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
