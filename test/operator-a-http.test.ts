import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { getOperatorABalance } from '../src/connectors/operator-a.ts';
import { sign } from '../src/signing.ts';

// A tiny fake operator A: checks the signature like the real one and knows one player.
const secret = 'test-secret';
const timeoutMs = 5000;
const server = createServer(async (request, response) => {
  let body = '';
  for await (const chunk of request) body += chunk;
  const answer = (status: number, json: object) => {
    response.writeHead(status, { 'Content-Type': 'application/json' });
    response.end(JSON.stringify(json));
  };
  if (request.headers['x-signature'] !== sign(`${request.headers['x-timestamp']}.${body}`, secret)) {
    return answer(401, { error: 'unauthorized', description: 'invalid signature' });
  }
  if (request.method !== 'POST' || request.url !== '/wallet/balance') return answer(404, { error: 'not found' });
  const { playerId } = JSON.parse(body);
  if (playerId === 'connection-lost') return request.socket.destroy();
  if (playerId === 'error-page') {
    response.writeHead(502, { 'Content-Type': 'text/html' });
    return response.end('<html>502 Bad Gateway</html>');
  }
  if (playerId === 'slow') {
    await new Promise((resolve) => setTimeout(resolve, 300));
    return answer(200, { error: 0, balance: 19.99 });
  }
  if (playerId !== 'player-1001') return answer(200, { error: 2, description: 'Player not found' });
  return answer(200, { error: 0, description: 'OK', currency: 'EUR', balance: 19.99 });
});

describe('getOperatorABalance', () => {
  let baseUrl = '';

  before(async () => {
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  after(() => {
    server.close();
  });

  test('sends a signed request and returns the balance in cents', async () => {
    assert.deepEqual(await getOperatorABalance({ baseUrl, secret, timeoutMs }, 'player-1001'), { ok: true, balance: 1999 });
  });

  test('an unknown player is a failure with our error code', async () => {
    assert.deepEqual(await getOperatorABalance({ baseUrl, secret, timeoutMs }, 'nobody'), { ok: false, error: 'PLAYER_NOT_FOUND' });
  });

  test('a wrong secret is a failure, not a crash', async () => {
    const config = { baseUrl, secret: 'wrong-secret', timeoutMs };
    assert.deepEqual(await getOperatorABalance(config, 'player-1001'), { ok: false, error: 'UNKNOWN_ERROR' });
  });

  test('operator is down: NO_ANSWER instead of a crash', async () => {
    const closed = createServer();
    await new Promise<void>((resolve) => closed.listen(0, '127.0.0.1', resolve));
    const { port } = closed.address() as AddressInfo;
    await new Promise((resolve) => closed.close(resolve)); // now nobody listens on this port
    const config = { baseUrl: `http://127.0.0.1:${port}`, secret, timeoutMs };
    assert.deepEqual(await getOperatorABalance(config, 'player-1001'), { ok: false, error: 'NO_ANSWER' });
  });

  test('connection lost before the answer: NO_ANSWER', async () => {
    assert.deepEqual(await getOperatorABalance({ baseUrl, secret, timeoutMs }, 'connection-lost'), { ok: false, error: 'NO_ANSWER' });
  });

  test('operator thinks longer than our limit: NO_ANSWER', async () => {
    assert.deepEqual(await getOperatorABalance({ baseUrl, secret, timeoutMs: 100 }, 'slow'), { ok: false, error: 'NO_ANSWER' });
  });

  test('a slow answer inside the limit is still a success', async () => {
    assert.deepEqual(await getOperatorABalance({ baseUrl, secret, timeoutMs }, 'slow'), { ok: true, balance: 1999 });
  });

  test('an HTML error page instead of JSON: NO_ANSWER', async () => {
    assert.deepEqual(await getOperatorABalance({ baseUrl, secret, timeoutMs }, 'error-page'), { ok: false, error: 'NO_ANSWER' });
  });
});
