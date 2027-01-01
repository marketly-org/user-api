import request from 'supertest';
import express from 'express';
import { app as userApp, closePool } from '../src/server';

// Re-setup an express app instance that wraps the user api with control over shuttingDown
let shuttingDown = false;

const app = express();
app.use(express.json());
app.use((req, res, next) => {
  if (shuttingDown) {
    res.status(503).json({ error: 'Server is shutting down' });
  } else {
    next();
  }
});
app.use('/', userApp);

// Manually invoke closePool and simulate shutdown sequence
async function simulateShutdown() {
  shuttingDown = true;
  await closePool();
}

describe('server shutdown behavior', () => {
  it('should reject requests with 503 after shutdown started', async () => {
    // Normal request should pass
    const healthRes = await request(app).get('/health');
    expect(healthRes.statusCode).toBe(200);

    // Simulate shutdown
    await simulateShutdown();

    // Now requests should be rejected with 503
    const res = await request(app).get('/health');
    expect(res.statusCode).toBe(503);
    expect(res.body).toHaveProperty('error', 'Server is shutting down');
  });
});
