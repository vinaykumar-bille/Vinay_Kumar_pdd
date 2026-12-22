import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import dbStore from '../models/store.js';

const IS_PROD = process.env.NODE_ENV === 'production';

if (IS_PROD && (!process.env.JWT_SECRET || process.env.JWT_SECRET.trim().length < 32)) {
  throw new Error('FATAL: JWT_SECRET environment variable (minimum 32 characters) is required in production.');
}

// Never commit a hardcoded production secret; generate ephemeral CSPRNG secret for local dev/test if unset
const JWT_SECRET =
  process.env.JWT_SECRET && process.env.JWT_SECRET.trim() !== ''
    ? process.env.JWT_SECRET.trim()
    : crypto.randomBytes(48).toString('hex');

const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '24h';

export const generateToken = (user) => {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      role: (user.role || 'PATIENT').toUpperCase(),
      name: user.name,
      docId: user.docId || '',
    },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  );
};

export const verifySocketToken = async (token) => {
  if (!token || typeof token !== 'string') return null;
  const cleaned = token.startsWith('Bearer ') ? token.slice(7).trim() : token.trim();
  if (!cleaned) return null;
  try {
    const decoded = jwt.verify(cleaned, JWT_SECRET);
    const user = await dbStore.findUserById(decoded.id);
    if (!user || user.accountStatus !== 'ACTIVE') return null;
    return user;
  } catch {
    return null;
  }
};

export const AUTH_COOKIE_NAME = 'mediflow_jwt';
export const CSRF_COOKIE_NAME = 'mediflow_csrf';

export const parseCookies = (cookieHeader) => {
  const cookies = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') return cookies;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) cookies[key] = decodeURIComponent(val);
  }
  return cookies;
};

export const setAuthCookies = (res, jwtToken) => {
  const csrfToken = crypto.randomBytes(24).toString('hex');
  const maxAgeSec = 24 * 60 * 60;
  const secureFlag = IS_PROD ? '; Secure' : '';
  res.setHeader('Set-Cookie', [
    `${AUTH_COOKIE_NAME}=${encodeURIComponent(jwtToken)}; HttpOnly; Path=/; Max-Age=${maxAgeSec}; SameSite=Lax${secureFlag}`,
    `${CSRF_COOKIE_NAME}=${encodeURIComponent(csrfToken)}; Path=/; Max-Age=${maxAgeSec}; SameSite=Lax${secureFlag}`
  ]);
  return csrfToken;
};

export const clearAuthCookies = (res) => {
  const secureFlag = IS_PROD ? '; Secure' : '';
  res.setHeader('Set-Cookie', [
    `${AUTH_COOKIE_NAME}=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax${secureFlag}`,
    `${CSRF_COOKIE_NAME}=; Path=/; Max-Age=0; SameSite=Lax${secureFlag}`
  ]);
};

export const verifyAuth = async (req, res, next) => {
  try {
    let token = req.headers.authorization;
    let usedCookieAuth = false;

    if (token && token.startsWith('Bearer ')) {
      token = token.slice(7, token.length).trim();
    } else if (req.headers['x-auth-token']) {
      token = String(req.headers['x-auth-token']).trim();
    } else {
      const cookies = parseCookies(req.headers?.cookie);
      if (cookies[AUTH_COOKIE_NAME]) {
        token = cookies[AUTH_COOKIE_NAME];
        usedCookieAuth = true;
      }
    }

    if (!token) {
      return res.status(401).json({ error: 'Authentication required. No token provided.' });
    }

    // Double-submit CSRF protection for cookie-authenticated state-changing requests
    if (usedCookieAuth && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
      const cookies = parseCookies(req.headers?.cookie);
      const csrfCookie = cookies[CSRF_COOKIE_NAME] || '';
      const csrfHeader = String(req.headers['x-csrf-token'] || '');
      const validCsrf =
        csrfCookie.length > 0 &&
        csrfCookie.length === csrfHeader.length &&
        crypto.timingSafeEqual(Buffer.from(csrfCookie), Buffer.from(csrfHeader));
      if (!validCsrf) {
        return res.status(403).json({ error: 'CSRF validation failed. Missing or invalid X-CSRF-Token header.' });
      }
    }

    try {
      const decoded = jwt.verify(token, JWT_SECRET);
      const user = await dbStore.findUserById(decoded.id);
      if (!user) {
        return res.status(401).json({ error: 'User associated with this token no longer exists.' });
      }
      if (user.accountStatus !== 'ACTIVE') {
        return res.status(403).json({ error: 'Account has been deactivated. Please contact administrator.' });
      }

      req.user = user;
      next();
    } catch {
      return res.status(401).json({ error: 'Session has expired or token is invalid. Please log in again.' });
    }
  } catch {
    res.status(500).json({ error: 'Authentication processing failed.' });
  }
};

export const authorizeRoles = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'User not authenticated.' });
    }

    const userRole = (req.user.role || '').toUpperCase();
    const normalizedAllowed = allowedRoles.map((r) => r.toUpperCase());

    if (!normalizedAllowed.includes(userRole)) {
      return res.status(403).json({
        error: `Access Denied: This action requires one of the following roles: [${allowedRoles.join(', ')}]. Your current role is "${userRole}".`,
      });
    }

    next();
  };
};

// Recursively strip MongoDB operator keys ($) and prototype-pollution keys
const sanitizeObject = (value) => {
  if (!value || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(sanitizeObject);
  const cleaned = {};
  for (const [k, v] of Object.entries(value)) {
    if (k.startsWith('$') || k === '__proto__' || k === 'constructor' || k === 'prototype') {
      continue;
    }
    cleaned[k] = sanitizeObject(v);
  }
  return cleaned;
};

export const sanitizeRequestInput = (req, _res, next) => {
  if (req.body && typeof req.body === 'object') req.body = sanitizeObject(req.body);
  if (req.query && typeof req.query === 'object') req.query = sanitizeObject(req.query);
  if (req.params && typeof req.params === 'object') req.params = sanitizeObject(req.params);
  next();
};
