const express = require('express');
const { rateLimit } = require('express-rate-limit');
const requireUser = require('../middleware/requireUser');
const { requireSessionRequestHeader } = require('../middleware/session');
const { generateTaskSuggestion, SuggestionError } = require('../services/taskSuggestions');

const router = express.Router();
const suggestionsLimit = rateLimit({
  windowMs: 60_000,
  limit: 8,
  keyGenerator: request => request.user.id,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'Too many suggestion requests. Try again in a minute.' },
});

router.use((request, response, next) => {
  response.set('Cache-Control', 'no-store');
  return next();
});

router.post('/suggestions', requireUser, requireSessionRequestHeader, suggestionsLimit,
  express.json({ limit: '32kb' }), async (request, response) => {
    const { mode, title, description = '' } = request.body ?? {};
    if (!['description', 'steps'].includes(mode)) {
      return response.status(400).json({ message: 'Choose description or steps.' });
    }
    if (typeof title !== 'string' || !title.trim() || title.trim().length > 120) {
      return response.status(400).json({ message: 'Enter a task title of up to 120 characters first.' });
    }
    if (typeof description !== 'string' || description.length > 4000) {
      return response.status(400).json({ message: 'Use a description of up to 4,000 characters.' });
    }

    const suggestion = await generateTaskSuggestion({ mode, title: title.trim(), description: description.trim() });
    return response.json({ suggestion });
  });

router.use((error, request, response, next) => {
  if (response.headersSent) return next(error);
  if (error instanceof SuggestionError) {
    if (error.retryAfter) response.set('Retry-After', String(error.retryAfter));
    return response.status(error.status).json({ message: error.message });
  }
  if (error.type === 'entity.parse.failed') {
    return response.status(400).json({ message: 'Send a valid JSON request.' });
  }
  if (error.type === 'entity.too.large') {
    return response.status(413).json({ message: 'The suggestion request is too large.' });
  }
  if (error.status === 415) {
    return response.status(415).json({ message: 'Unsupported request encoding.' });
  }
  console.error('Task suggestion failed', { name: error.name, code: error.code });
  return response.status(500).json({ message: 'Unable to generate a suggestion. Try again later.' });
});

module.exports = router;
