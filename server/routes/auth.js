const express = require('express');
const { rateLimit } = require('express-rate-limit');
const isEmail = require('validator/lib/isEmail');
const User = require('../models/User');
const { hashPassword, verifyPassword } = require('../services/passwords');
const { COOKIE_OPTIONS, SESSION_COOKIE, requireSessionRequestHeader } = require('../middleware/session');

const router = express.Router();
const registrationLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'Too many registration attempts. Try again later.' },
});
const loginLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: { message: 'Too many sign-in attempts. Try again later.' },
});
const readJson = express.json({ limit: '8kb' });

router.use((request, response, next) => {
  response.set('Cache-Control', 'no-store');
  next();
});

function profile(user) {
  return { id: user.id, email: user.email, timeZone: user.timeZone };
}

function credentials(body = {}) {
  return {
    email: typeof body.email === 'string' ? body.email.trim().toLowerCase() : '',
    password: typeof body.password === 'string' ? body.password : '',
  };
}

function normalizeTimeZone(value) {
  if (typeof value !== 'string' || value.length > 100 || /^[+-]/.test(value.trim())) {
    return null;
  }

  try {
    return new Intl.DateTimeFormat('en', { timeZone: value.trim() }).resolvedOptions().timeZone;
  } catch {
    return null;
  }
}

router.post('/register', registrationLimit, readJson, async (request, response) => {
  const fields = {};
  const { email, password } = credentials(request.body);
  const passwordLength = Array.from(password).length;
  const timeZone = normalizeTimeZone(request.body?.timeZone);

  if (email.length > 254 || !isEmail(email, { allow_utf8_local_part: false })) {
    fields.email = 'Enter a valid email address.';
  }
  if (passwordLength < 15 || passwordLength > 128) {
    fields.password = 'Use 15 to 128 characters.';
  }
  if (!timeZone) {
    fields.timeZone = 'Enter a valid time zone, such as Asia/Kathmandu.';
  }
  if (Object.keys(fields).length) {
    return response.status(400).json({ message: 'Check the highlighted fields.', fields });
  }

  try {
    const passwordHash = await hashPassword(password);
    const user = await User.create({ email, passwordHash, timeZone });
    return response.status(201).json({ user: profile(user) });
  } catch (error) {
    if (error.code === 11000 && error.keyPattern?.email) {
      return response.status(409).json({
        message: 'An account with this email already exists.',
        fields: { email: 'This email is already registered.' },
      });
    }
    throw error;
  }
});

router.post('/login', requireSessionRequestHeader, loginLimit, readJson, async (request, response) => {
  const { email, password } = credentials(request.body);
  if (!email || email.length > 254 || !password || Array.from(password).length > 128) {
    return response.status(400).json({ message: 'Enter a valid email address and password.' });
  }

  const user = await User.findOne({ email }).select('+passwordHash');
  if (!(await verifyPassword(password, user?.passwordHash))) {
    return response.status(401).json({ message: 'Email or password is incorrect.' });
  }

  await new Promise((resolve, reject) => request.session.regenerate(error => error ? reject(error) : resolve()));
  request.session.userId = user.id;
  await new Promise((resolve, reject) => request.session.save(error => error ? reject(error) : resolve()));
  return response.json({ user: profile(user) });
});

router.get('/me', async (request, response) => {
  const userId = request.session.userId;
  const user = userId ? await User.findById(userId) : null;
  if (!user) return response.status(401).json({ message: 'Please sign in.' });
  return response.json({ user: profile(user) });
});

router.post('/logout', requireSessionRequestHeader, async (request, response) => {
  await new Promise((resolve, reject) => request.session.destroy(error => error ? reject(error) : resolve()));
  return response.clearCookie(SESSION_COOKIE, COOKIE_OPTIONS).status(204).end();
});

router.use((error, request, response, next) => {
  if (response.headersSent) return next(error);

  if (error.type === 'entity.parse.failed') {
    return response.status(400).json({ message: 'Send a valid JSON request.' });
  }
  if (error.type === 'entity.too.large') {
    return response.status(413).json({ message: 'The registration request is too large.' });
  }
  if (error.status === 415) {
    return response.status(415).json({ message: 'Unsupported request encoding.' });
  }
  console.error('Account request failed', { name: error.name, code: error.code });
  return response.status(500).json({ message: 'Unable to complete the account request. Try again later.' });
});

module.exports = router;
