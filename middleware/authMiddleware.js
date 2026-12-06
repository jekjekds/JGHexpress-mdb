const crypto = require('node:crypto');
const User = require('../models/User');

const COOKIE_NAME = 'jgh_session';
const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

// Normalize role strictly into 'teacher' or 'student' (legacy admin accounts map to 'teacher').
const normalizeRole = role => {
  const value = typeof role === 'string' ? role.trim().toLowerCase() : '';
  if (value === 'teacher' || value === 'admin' || value === 'administrator') return 'teacher';
  return 'student';
};

const getSecret = () =>
  process.env.AUTH_SECRET ||
  crypto.createHash('sha256').update(process.env.MONGO_URI || 'jgh-elective-3-dev-secret').digest('hex');

const hashPassword = password => {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
};

const verifyPassword = (password, storedHash) => {
  if (typeof storedHash !== 'string' || !storedHash.includes(':')) return false;
  const [salt, key] = storedHash.split(':');
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuffer = Buffer.from(key, 'hex');
  if (derived.length !== keyBuffer.length) return false;
  return crypto.timingSafeEqual(derived, keyBuffer);
};

const signToken = payload => {
  const data = Buffer.from(JSON.stringify({
    ...payload,
    exp: Date.now() + TOKEN_TTL_MS
  })).toString('base64url');
  const sig = crypto.createHmac('sha256', getSecret()).update(data).digest('base64url');
  return `${data}.${sig}`;
};

const verifyToken = token => {
  if (typeof token !== 'string' || !token.includes('.')) return null;
  const [data, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', getSecret()).update(data).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) return null;
  try {
    const payload = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
    if (!payload || typeof payload.exp !== 'number' || payload.exp < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
};

const parseCookies = header => {
  const cookies = {};
  if (typeof header !== 'string' || !header) return cookies;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const name = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    cookies[name] = decodeURIComponent(val);
  }
  return cookies;
};

const extractToken = req => {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  const cookies = parseCookies(req.headers.cookie);
  return cookies[COOKIE_NAME] || null;
};

const setSessionCookie = (res, token) => {
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: TOKEN_TTL_MS,
    path: '/'
  });
};

const clearSessionCookie = res => {
  res.clearCookie(COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/'
  });
};

const requireAuth = async (req, res, next) => {
  try {
    const token = extractToken(req);
    const payload = verifyToken(token);
    if (!payload || !payload.sub) {
      return res.status(401).json({ message: 'Please sign in to access this resource.' });
    }
    const user = await User.findById(payload.sub).lean();
    if (!user) {
      clearSessionCookie(res);
      return res.status(401).json({ message: 'Session expired. Please sign in again.' });
    }
    req.user = {
      id: String(user._id),
      name: user.name,
      email: user.email,
      role: normalizeRole(user.role)
    };
    next();
  } catch (error) {
    next(error);
  }
};

const requireRole = (...allowedRoles) => (req, res, next) => {
  if (!req.user || !allowedRoles.includes(req.user.role)) {
    return res.status(403).json({
      message: 'Access denied. You do not have permission for this action.'
    });
  }
  next();
};

module.exports = {
  COOKIE_NAME,
  normalizeRole,
  hashPassword,
  verifyPassword,
  signToken,
  verifyToken,
  extractToken,
  setSessionCookie,
  clearSessionCookie,
  requireAuth,
  requireRole
};
