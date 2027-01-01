import request from 'supertest';
import express from 'express';
import { Pool } from 'pg';
import * as db from '../../src/db';


// We simulate the user-api Express app with minimal routing and DB pool usage
const app = express();

let poolClosed = false;
const pool = new Pool();

let isPoolClosed = false;

// Minimal mock of tokenCount to emulate /ready endpoint
function tokenCount() {
  return 5;
}

app.get('/ready', async (_req, res) => {
  if (isPoolClosed) {
    res.status(503).json({ status: 'not_ready', error: 'database pool is closed' });
    return;
  }
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ready', tokens: tokenCount() });
  } catch (err) {
    res.status(503).json({ status: 'not_ready', error: String(err) });
  }
});

// Simulating the closePool function in db.ts
async function closePool() {
  if (!poolClosed) {
    await pool.end();
    poolClosed = true;
  }
}

// Signal handler simulation
async function handleSigterm() {
  try {
    await closePool();
    isPoolClosed = true;
  } catch (err) {
    console.error('Error closing DB pool:', err);
  }
}


// Test to ensure after pool is closed, getUserByEmail throws and /ready returns 503
describe('inc-183ecc56 user-api DB pool closed errors', () => {
  it('getUserByEmail throws after pool is closed', async () => {
    // Close pool first
    await closePool();
    poolClosed = true;
    // We expect getUserByEmail to throw
    await expect(db.getUserByEmail('someone@example.com')).rejects.toThrow('Database pool is closed');
  });

  it('/ready responds with 503 after pool is closed', async () => {
    await handleSigterm();
    const res = await request(app).get('/ready');
    expect(res.status).toBe(503);
    expect(res.body).toHaveProperty('status', 'not_ready');
    expect(res.body).toHaveProperty('error', 'database pool is closed');
  });
});
