const express = require('express');
const mongoose = require('mongoose');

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

  if (!mongoUri) {
    throw new Error('Set MONGODB_URI in server/.env');
  }

  await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 5000 });
  console.log(`Connected to MongoDB database: ${mongoose.connection.name}`);

  const server = app.listen(port, () => {
    console.log(`Express server listening at http://localhost:${port}`);
  });

  server.on('error', async (error) => {
    console.error(`Express failed to listen: ${error.message}`);
    process.exitCode = 1;
    await mongoose.disconnect();
  });
}

start().catch((error) => {
  console.error(`Server startup failed: ${error.message}`);
  process.exitCode = 1;
});
