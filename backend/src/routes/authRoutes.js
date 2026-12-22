import crypto from 'crypto';
import express from 'express';
import bcrypt from 'bcryptjs';
import dbStore from '../models/store.js';
import { generateToken, verifyAuth, setAuthCookies, clearAuthCookies } from '../middleware/auth.js';
import { sendVerificationEmail, sendPasswordResetEmail } from '../services/emailService.js';

const router = express.Router();

const hashToken = (rawToken) =>
  crypto.createHash('sha256').update(String(rawToken)).digest('hex');

const safeCompareHex = (a, b) => {
  if (!a || !b || typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) {
    return false;
  }
  try {
    return crypto.timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
  } catch {
    return false;
  }
};

const isValidEmail = (email) =>
  typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

// Register new patient account (strictly locks role to PATIENT to prevent privilege escalation)
router.post('/register', async (req, res) => {
  try {
    const { name, email, password, phone, gender, dateOfBirth, city } = req.body;

    if (!name || !String(name).trim() || !email || !password) {
      return res.status(400).json({ error: 'Name, email, and password are required fields.' });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Please provide a valid email address.' });
    }
    if (String(password).length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters long.' });
    }

    const existing = await dbStore.findUserByEmail(email.trim());
    if (existing) {
      return res.status(409).json({ error: 'An account with this email address already exists. Please log in.' });
    }

    const passwordHash = await bcrypt.hash(String(password), 10);
    const verificationToken = crypto.randomBytes(32).toString('hex');

    const newUser = await dbStore.createUser({
      name: String(name).trim(),
      email: email.trim().toLowerCase(),
      passwordHash,
      phone: phone ? String(phone).trim() : '',
      role: 'PATIENT', // Never trust client-supplied role during public registration
      emailVerified: false,
      verificationTokenHash: hashToken(verificationToken),
      verificationExpiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      gender,
      dateOfBirth,
      city
    });

    const token = generateToken(newUser);
    const csrfToken = setAuthCookies(res, token);
    const {
      passwordHash: _ph,
      verificationTokenHash: _vth,
      passwordResetTokenHash: _prth,
      ...userSafe
    } = newUser;

    const mailResult = await sendVerificationEmail({
      email: newUser.email,
      name: newUser.name,
      verificationToken
    });

    res.status(201).json({
      message: 'Account registered successfully.',
      user: userSafe,
      token,
      csrfToken,
      emailVerificationStatus: mailResult.status
    });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Verify email using single-use expiring token
router.post('/verify-email', async (req, res) => {
  try {
    const { email, token } = req.body;
    if (!email || !token) {
      return res.status(400).json({ error: 'Email and verification token are required.' });
    }

    const user = await dbStore.findUserByEmail(String(email).trim());
    if (!user || !user.verificationTokenHash) {
      return res.status(400).json({ error: 'Invalid or expired verification token.' });
    }

    const isExpired =
      user.verificationExpiresAt && new Date(user.verificationExpiresAt).getTime() < Date.now();
    const tokenMatches = safeCompareHex(hashToken(token), user.verificationTokenHash);
    if (!tokenMatches || isExpired) {
      return res.status(400).json({ error: 'Invalid or expired verification token.' });
    }

    await dbStore.updateUser(user.id, {
      emailVerified: true,
      verificationTokenHash: '',
      verificationExpiresAt: null
    });

    res.json({ success: true, message: 'Email address verified successfully.' });
  } catch {
    res.status(500).json({ error: 'Email verification failed.' });
  }
});

// Login - strict password & role verification
router.post('/login', async (req, res) => {
  try {
    const { email, password, role } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email address and password are required.' });
    }

    const user = await dbStore.findUserByEmail(String(email).trim());
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password. Please verify your credentials.' });
    }

    if (role && user.role.toUpperCase() !== String(role).toUpperCase()) {
      return res.status(403).json({
        error: `Account role mismatch: Selected role is "${String(role).toUpperCase()}", but this account is registered as "${user.role}".`
      });
    }

    if (user.accountStatus !== 'ACTIVE') {
      return res.status(403).json({ error: 'This account is currently inactive. Contact administrator.' });
    }

    if (!user.passwordHash) {
      return res.status(401).json({ error: 'Invalid credentials configuration.' });
    }

    const match = await bcrypt.compare(String(password), user.passwordHash);
    if (!match) {
      return res.status(401).json({ error: 'Invalid email or password. Please verify your credentials.' });
    }

    const token = generateToken(user);
    const csrfToken = setAuthCookies(res, token);
    const {
      passwordHash: _ph,
      verificationTokenHash: _vth,
      passwordResetTokenHash: _prth,
      ...userSafe
    } = user;

    await dbStore.logAudit({
      userId: user.id,
      userName: user.name,
      userRole: user.role,
      action: 'USER_LOGIN',
      entityType: 'USER',
      entityId: user.id,
      details: 'Authenticated login succeeded.'
    });

    res.json({
      message: 'Login successful.',
      user: userSafe,
      token,
      csrfToken
    });
  } catch {
    res.status(500).json({ error: 'Authentication failed.' });
  }
});

// Current User Me
router.get('/me', verifyAuth, async (req, res) => {
  try {
    const {
      passwordHash: _ph,
      verificationTokenHash: _vth,
      passwordResetTokenHash: _prth,
      ...userSafe
    } = req.user;
    let extra = {};
    if (req.user.role === 'PATIENT') {
      extra = await dbStore.getPatientProfile(req.user.id);
    }
    res.json({ ...userSafe, ...extra });
  } catch {
    res.status(500).json({ error: 'Unable to retrieve user profile.' });
  }
});

// Logout (clears HttpOnly JWT & CSRF cookies)
router.post('/logout', (_req, res) => {
  clearAuthCookies(res);
  res.json({ success: true, message: 'Logged out successfully.' });
});

// Delete own account (requires current password confirmation; protects last admin)
router.delete('/account', verifyAuth, async (req, res) => {
  try {
    const { password } = req.body || {};
    if (!password) {
      return res.status(400).json({ error: 'Current password confirmation is required to delete your account.' });
    }

    const match = await bcrypt.compare(String(password), req.user.passwordHash);
    if (!match) {
      return res.status(401).json({ error: 'Incorrect password. Account deletion cancelled.' });
    }

    const result = await dbStore.deleteUserAccount(req.user.id);
    if (!result) {
      return res.status(404).json({ error: 'Account not found.' });
    }

    clearAuthCookies(res);
    res.json({
      success: true,
      message: 'Your account and associated personal records have been permanently deleted.'
    });
  } catch (error) {
    res.status(400).json({ error: error.message || 'Unable to delete account.' });
  }
});

// Change password (authenticated)
router.post('/change-password', verifyAuth, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Current password and new password are required.' });
    }
    if (String(newPassword).length < 8) {
      return res.status(400).json({ error: 'New password must be at least 8 characters long.' });
    }

    const match = await bcrypt.compare(String(currentPassword), req.user.passwordHash);
    if (!match) {
      return res.status(401).json({ error: 'Current password is incorrect.' });
    }

    const passwordHash = await bcrypt.hash(String(newPassword), 10);
    await dbStore.updateUser(req.user.id, { passwordHash });

    await dbStore.logAudit({
      userId: req.user.id,
      userName: req.user.name,
      userRole: req.user.role,
      action: 'PASSWORD_CHANGED',
      entityType: 'USER',
      entityId: req.user.id,
      details: 'Password updated by authenticated user.'
    });

    res.json({ success: true, message: 'Password updated successfully.' });
  } catch {
    res.status(500).json({ error: 'Failed to update password.' });
  }
});

// Forgot Password (prevents account enumeration & never logs or exposes reset tokens/passwords)
router.post('/forgot-password', async (req, res) => {
  try {
    const { email } = req.body;
    if (!email || !isValidEmail(email)) {
      return res.status(400).json({ error: 'Please provide a valid email address.' });
    }

    const user = await dbStore.findUserByEmail(String(email).trim());
    let deliveryStatus = process.env.SMTP_HOST ? 'DISPATCHED' : 'SMTP_NOT_CONFIGURED';
    if (user) {
      const resetToken = crypto.randomBytes(32).toString('hex');
      await dbStore.updateUser(user.id, {
        passwordResetTokenHash: hashToken(resetToken),
        passwordResetExpiresAt: new Date(Date.now() + 30 * 60 * 1000).toISOString()
      });
      await dbStore.logAudit({
        userId: user.id,
        userName: user.name,
        userRole: user.role,
        action: 'PASSWORD_RESET_REQUESTED',
        entityType: 'USER',
        entityId: user.id,
        details: 'Single-use password reset token generated (30-minute expiry).'
      });
      const mailResult = await sendPasswordResetEmail({
        email: user.email,
        name: user.name,
        resetToken
      });
      deliveryStatus = mailResult.status;
    }

    res.json({
      success: true,
      message: 'If an account exists for that email address, password reset instructions have been prepared.',
      deliveryStatus
    });
  } catch {
    res.status(500).json({ error: 'Unable to process password reset request.' });
  }
});

// Reset Password (requires valid, unexpired, single-use reset token)
router.post('/reset-password', async (req, res) => {
  try {
    const { email, resetToken, newPassword } = req.body;
    if (!email || !resetToken || !newPassword) {
      return res.status(400).json({ error: 'Email, resetToken, and newPassword are required.' });
    }
    if (String(newPassword).length < 8) {
      return res.status(400).json({ error: 'New password must be at least 8 characters long.' });
    }

    const user = await dbStore.findUserByEmail(String(email).trim());
    if (!user || !user.passwordResetTokenHash || !user.passwordResetExpiresAt) {
      return res.status(400).json({ error: 'Invalid or expired password reset token.' });
    }

    const isExpired = new Date(user.passwordResetExpiresAt).getTime() < Date.now();
    const tokenMatches = safeCompareHex(hashToken(resetToken), user.passwordResetTokenHash);
    if (!tokenMatches || isExpired) {
      return res.status(400).json({ error: 'Invalid or expired password reset token.' });
    }

    const passwordHash = await bcrypt.hash(String(newPassword), 10);
    await dbStore.updateUser(user.id, {
      passwordHash,
      passwordResetTokenHash: '',
      passwordResetExpiresAt: null
    });

    await dbStore.logAudit({
      userId: user.id,
      userName: user.name,
      userRole: user.role,
      action: 'PASSWORD_RESET_COMPLETED',
      entityType: 'USER',
      entityId: user.id,
      details: 'Password reset completed via single-use token.'
    });

    res.json({ success: true, message: 'Password has been updated successfully. Please log in with your new password.' });
  } catch {
    res.status(500).json({ error: 'Unable to reset password.' });
  }
});

export default router;
