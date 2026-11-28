// Unknown /api/* paths must answer JSON 404, never the SPA index.html.
// Spawns the real server with dummy env on a scratch port: the /api 404
// fires before any database access, so no MongoDB is needed.
import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = 31100 + Math.floor(Math.random() * 500);
const BASE = `http://127.0.0.1:${PORT}`;

let child;

const waitForServer = () =>
  new Promise((resolve, reject) => {
    const deadline = setTimeout(() => reject(new Error('server did not start in time')), 20000);
    child = spawn(process.execPath, ['server.js'], {
      cwd: path.join(__dirname, '..'),
      env: {
        ...process.env,
        NODE_ENV: 'production',
        PORT: String(PORT),
        MONGODB_URI: 'mongodb://127.0.0.1:27017/penlix-api-404-test',
        JWT_SECRET: 'test-jwt-secret',
        GEMINI_API_KEY: 'test-gemini-key',
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    child.stdout.on('data', (chunk) => {
      if (chunk.toString().includes('Server running')) {
        clearTimeout(deadline);
        resolve();
      }
    });
    child.on('error', (err) => {
      clearTimeout(deadline);
      reject(err);
    });
    child.on('exit', (code) => {
      clearTimeout(deadline);
      reject(new Error(`server exited early with code ${code}`));
    });
  });

after(async () => {
  if (!child || child.exitCode !== null) return;
  child.kill('SIGTERM');
  await new Promise((resolve) => {
    child.once('exit', resolve);
    setTimeout(resolve, 5000);
  });
});

describe('unknown /api/* paths return JSON 404', () => {
  it('answers 404 JSON for an unknown top-level /api path', async () => {
    await waitForServer();
    const res = await fetch(`${BASE}/api/does-not-exist`);
    assert.equal(res.status, 404);
    assert.match(res.headers.get('content-type'), /application\/json/);
    assert.deepEqual(await res.json(), { message: 'Not found' });
  });

  it('answers 404 JSON for an unknown path under a mounted router', async () => {
    const res = await fetch(`${BASE}/api/auth/does-not-exist`);
    assert.equal(res.status, 404);
    assert.match(res.headers.get('content-type'), /application\/json/);
    assert.deepEqual(await res.json(), { message: 'Not found' });
  });

  it('still reaches real /api routes (health answers JSON, not the 404)', async () => {
    const res = await fetch(`${BASE}/api/health`);
    // 200 with Mongo up, 503 degraded without it — either way JSON.
    assert.ok([200, 503].includes(res.status));
    assert.match(res.headers.get('content-type'), /application\/json/);
    const body = await res.json();
    assert.equal(typeof body.status, 'string');
  });
});
