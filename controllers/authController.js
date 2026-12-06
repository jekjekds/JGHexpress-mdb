const User = require('../models/User');
const {
  normalizeRole,
  hashPassword,
  verifyPassword,
  signToken,
  setSessionCookie,
  clearSessionCookie
} = require('../middleware/authMiddleware');

const ALLOWED_ROLES = ['student', 'teacher'];

const formatUser = user => ({
  id: String(user._id),
  name: user.name,
  email: user.email,
  role: normalizeRole(user.role)
});

// REGISTER (Student or Teacher)
exports.register = async (req, res, next) => {
  try {
    const body = req.body;
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return res.status(400).json({ message: 'Please provide your registration details.' });
    }

    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const rawRole = body.role === undefined ? 'student' : String(body.role).trim().toLowerCase();

    if (!name) {
      return res.status(400).json({ message: 'Full name is required.' });
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ message: 'Please enter a valid email address.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters.' });
    }
    if (password.length > 128) {
      return res.status(400).json({ message: 'Password is too long.' });
    }
    if (!ALLOWED_ROLES.includes(rawRole)) {
      return res.status(400).json({ message: 'Role must be either student or teacher.' });
    }

    const existing = await User.findOne({ email }).lean();
    if (existing) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    const user = await User.create({
      name,
      email,
      passwordHash: hashPassword(password),
      role: rawRole
    });

    const token = signToken({ sub: String(user._id), email: user.email, role: rawRole });
    setSessionCookie(res, token);

    res.status(201).json({
      message: 'Account created successfully.',
      user: formatUser(user),
      token
    });
  } catch (error) {
    next(error);
  }
};

// LOGIN (Student or Teacher)
exports.login = async (req, res, next) => {
  try {
    const body = req.body;
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return res.status(400).json({ message: 'Please enter your email and password.' });
    }

    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }

    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const role = normalizeRole(user.role);
    const token = signToken({ sub: String(user._id), email: user.email, role });
    setSessionCookie(res, token);

    res.status(200).json({
      message: 'Signed in successfully.',
      user: formatUser(user),
      token
    });
  } catch (error) {
    next(error);
  }
};

// LOGOUT
exports.logout = (req, res) => {
  clearSessionCookie(res);
  res.status(200).json({ message: 'Signed out successfully.' });
};

// CURRENT SESSION USER
exports.getCurrentUser = (req, res) => {
  res.status(200).json({ user: req.user });
};
