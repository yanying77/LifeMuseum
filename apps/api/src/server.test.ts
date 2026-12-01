import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { createServer } from './server.js';

test('responds to health checks without accessing a database or cloud provider', async () => {
  const server = createServer();
  try {
    const response = await server.inject({ method: 'GET', url: '/health' });
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.json(), { status: 'ok' });
  } finally {
    await server.close();
  }
});
