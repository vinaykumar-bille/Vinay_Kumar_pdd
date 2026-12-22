import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB strict limit

const ALLOWED_EXTENSIONS = new Set([
  '.pdf', '.png', '.jpg', '.jpeg', '.webp', '.dcm', '.txt', '.csv'
]);

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/dicom',
  'text/plain',
  'text/csv',
  'application/octet-stream'
]);

// Store encrypted blobs outside any public web directory
const DEFAULT_STORAGE_DIR = path.resolve(process.cwd(), 'private_storage', 'medical_records');

const getStorageDir = () => {
  const dir = process.env.MEDICAL_RECORDS_DIR
    ? path.resolve(process.env.MEDICAL_RECORDS_DIR)
    : DEFAULT_STORAGE_DIR;
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
};

// Derive a 32-byte AES-256 key (ephemeral CSPRNG fallback only in non-production)
let devFallbackKey = null;
const getEncryptionKey = () => {
  const raw = process.env.DOCUMENT_ENCRYPTION_KEY;
  if (raw && raw.trim().length >= 32) {
    return crypto.createHash('sha256').update(raw.trim()).digest();
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('FATAL: DOCUMENT_ENCRYPTION_KEY (minimum 32 chars) is required in production for private medical record storage.');
  }
  if (!devFallbackKey) {
    devFallbackKey = crypto.randomBytes(32);
  }
  return devFallbackKey;
};

export const validateMedicalFileMeta = (fileName, mimeType, byteLength = 0) => {
  const cleanName = String(fileName || '').trim();
  if (!cleanName) {
    throw new Error('fileName is required.');
  }
  const baseName = path.basename(cleanName);
  const ext = path.extname(baseName).toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    throw new Error('Unsupported file type. Allowed formats: PDF, PNG, JPG, JPEG, WEBP, DCM, TXT, CSV.');
  }
  if (mimeType && !ALLOWED_MIME_TYPES.has(String(mimeType).toLowerCase())) {
    throw new Error(`Unsupported MIME type: ${mimeType}.`);
  }
  if (byteLength > MAX_FILE_BYTES) {
    throw new Error('File exceeds maximum allowable size of 10 MB.');
  }
  return { cleanName: baseName, ext };
};

export const saveEncryptedDocument = (fileName, mimeType, contentBuffer) => {
  if (!Buffer.isBuffer(contentBuffer) || contentBuffer.length === 0) {
    throw new Error('Document content cannot be empty.');
  }
  const { cleanName, ext } = validateMedicalFileMeta(fileName, mimeType, contentBuffer.length);
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(contentBuffer), cipher.final()]);
  const authTag = cipher.getAuthTag();

  const storageKey = `${crypto.randomUUID()}${ext}.enc`;
  const targetPath = path.join(getStorageDir(), storageKey);
  const payload = Buffer.concat([iv, authTag, encrypted]);
  fs.writeFileSync(targetPath, payload, { mode: 0o600 });

  return {
    storageKey,
    cleanName,
    byteLength: contentBuffer.length,
    fileSizeLabel: contentBuffer.length >= 1024 * 1024
      ? `${(contentBuffer.length / (1024 * 1024)).toFixed(2)} MB`
      : `${Math.max(1, Math.round(contentBuffer.length / 1024))} KB`
  };
};

export const readEncryptedDocument = (storageKey) => {
  if (!storageKey || typeof storageKey !== 'string') {
    throw new Error('Invalid storage key.');
  }
  const safeName = path.basename(storageKey);
  if (safeName !== storageKey || safeName.includes('..')) {
    throw new Error('Path traversal attempt rejected.');
  }
  const targetPath = path.join(getStorageDir(), safeName);
  if (!fs.existsSync(targetPath)) {
    return null;
  }
  const payload = fs.readFileSync(targetPath);
  if (payload.length < 28) {
    throw new Error('Corrupted encrypted document payload.');
  }
  const iv = payload.subarray(0, 12);
  const authTag = payload.subarray(12, 28);
  const encrypted = payload.subarray(28);
  const key = getEncryptionKey();
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]);
};

export const deleteEncryptedDocument = (storageKey) => {
  if (!storageKey || typeof storageKey !== 'string') return false;
  const safeName = path.basename(storageKey);
  if (safeName !== storageKey || safeName.includes('..')) return false;
  const targetPath = path.join(getStorageDir(), safeName);
  if (fs.existsSync(targetPath)) {
    fs.unlinkSync(targetPath);
    return true;
  }
  return false;
};

export default {
  MAX_FILE_BYTES,
  validateMedicalFileMeta,
  saveEncryptedDocument,
  readEncryptedDocument,
  deleteEncryptedDocument
};
