const User = require('../models/User');

async function requireUser(request, response, next) {
  const userId = request.session?.userId;
  const user = userId ? await User.findById(userId) : null;
  if (!user) return response.status(401).json({ message: 'Please sign in.' });

  request.user = user;
  return next();
}

module.exports = requireUser;
