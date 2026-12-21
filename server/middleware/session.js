const session = require('express-session');
const { MongoStore } = require('connect-mongo');

const SESSION_COOKIE = 'task.sid';
const COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  path: '/',
};

function createSessionMiddleware(client, dbName, secret) {
  return session({
    name: SESSION_COOKIE,
    secret,
    store: MongoStore.create({ client, dbName }),
    resave: false,
    saveUninitialized: false,
    cookie: { ...COOKIE_OPTIONS, maxAge: 8 * 60 * 60 * 1000 },
  });
}

function requireSessionRequestHeader(request, response, next) {
  // Cross-origin browser requests with this header require CORS permission.
  if (request.get('X-CSRF-Protection') !== '1') {
    return response.status(403).json({ message: 'The session request is missing its protection header.' });
  }
  return next();
}

module.exports = { COOKIE_OPTIONS, SESSION_COOKIE, createSessionMiddleware, requireSessionRequestHeader };
