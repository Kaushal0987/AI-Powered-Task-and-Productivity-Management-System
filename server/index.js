const express = require('express');
const mongoose = require('mongoose');
const User = require('./models/User');
const Task = require('./models/Task');
const { createSessionMiddleware } = require('./middleware/session');
const authRouter = require('./routes/auth');
const tasksRouter = require('./routes/tasks');
const aiRouter = require('./routes/ai');

const app = express();
const port = Number(process.env.PORT || 3000);

app.get('/', (request, response) => {
  response.json({ message: 'Express server is running' });
});

app.get('/api/health', (request, response) => {
  response.set('Cache-Control', 'no-store');

  if (mongoose.connection.readyState === mongoose.STATES.connected) {
    return response.json({ status: 'ok' });
  }

  return response.status(503).json({ status: 'unavailable' });
});

async function start() {
  const mongoUri = process.env.MONGODB_URI;
  const sessionSecret = process.env.SESSION_SECRET;

  if (!mongoUri) {
    throw new Error('Set MONGODB_URI in server/.env');
  }
  if (!sessionSecret || sessionSecret.length < 32) {
    throw new Error('Set SESSION_SECRET in server/.env to a random value of at least 32 characters');
  }

  await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 5000 });
  await Promise.all([User.init(), Task.init()]);
  console.log(`Connected to MongoDB database: ${mongoose.connection.name}`);

  app.use(createSessionMiddleware(mongoose.connection.getClient(), mongoose.connection.name, sessionSecret));
  app.use('/api/auth', authRouter);
  app.use('/api/tasks', tasksRouter);
  app.use('/api/ai', aiRouter);

  const server = app.listen(port, () => {
    console.log(`Express server listening at http://localhost:${port}`);
  });

  server.on('error', async (error) => {
    console.error(`Express failed to listen: ${error.message}`);
    process.exitCode = 1;
    await mongoose.disconnect();
  });
}

start().catch(async (error) => {
  console.error(`Server startup failed: ${error.message}`);
  process.exitCode = 1;
  await mongoose.disconnect();
});
