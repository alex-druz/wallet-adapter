import { afterEach, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { payOperatorAWin, refundOperatorABet } from '../src/connectors/operator-a.ts';
import type { OperatorAConfig } from '../src/connectors/operator-a.ts';

// A fake operator A that gives the answer the test asks for and remembers what it received.
describe('win and refund with operator A', () => {
  let server: Server;
  let config: OperatorAConfig;
  let answer: object;
  let received: { path: string | undefined; body: any }[];
  let lostAnswers: number; // how many answers get lost on the way back

  beforeEach(async () => {
    received = [];
    lostAnswers = 0;
    server = createServer(async (request, response) => {
      let text = '';
      for await (const chunk of request) text += chunk;
      received.push({ path: request.url, body: JSON.parse(text) });
      if (received.length <= lostAnswers) {
        request.socket.destroy();
        return;
      }
      response.writeHead(200, { 'Content-Type': 'application/json' });
      response.end(JSON.stringify(answer));
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address() as AddressInfo;
    config = { baseUrl: `http://127.0.0.1:${port}`, secret: 'test-secret', timeoutMs: 5000 };
  });

  afterEach(() => {
    server.close();
  });

  const win = { playerId: 'player-1001', roundId: 'round-1', transactionId: 'tx-2', amount: 1250 };
  const refund = { playerId: 'player-1001', transactionId: 'tx-1' };

  test('win: sends it to /wallet/win with a decimal amount, returns the new balance', async () => {
    answer = { error: 0, balance: 107.5 };
    assert.deepEqual(await payOperatorAWin(config, win), { ok: true, balance: 10750 });
    assert.deepEqual(received, [
      { path: '/wallet/win', body: { playerId: 'player-1001', roundId: 'round-1', transactionId: 'tx-2', amount: 12.5 } },
    ]);
  });

  test('win of 0: a losing round is sent too', async () => {
    answer = { error: 0, balance: 95 };
    assert.deepEqual(await payOperatorAWin(config, { ...win, amount: 0 }), { ok: true, balance: 9500 });
    assert.equal(received[0]?.body.amount, 0);
  });

  test('win for a round the operator never saw: TRANSACTION_NOT_FOUND', async () => {
    answer = { error: 5 };
    assert.deepEqual(await payOperatorAWin(config, win), { ok: false, error: 'TRANSACTION_NOT_FOUND' });
    assert.equal(received.length, 1); // it is an answer, so the win is not sent again
  });

  test('win: the answer is lost, so the same win is sent again', async () => {
    answer = { error: 0, balance: 107.5 };
    lostAnswers = 1;
    assert.deepEqual(await payOperatorAWin(config, win), { ok: true, balance: 10750 });
    assert.equal(received.length, 2);
    assert.deepEqual(received[1], received[0]); // the same transactionId, so it is paid once
  });

  test('win: no answer three times: NO_ANSWER, and the win is never cancelled', async () => {
    lostAnswers = 10;
    assert.deepEqual(await payOperatorAWin(config, win), { ok: false, error: 'NO_ANSWER' });
    assert.deepEqual(received.map((request) => request.path), ['/wallet/win', '/wallet/win', '/wallet/win']);
  });

  test('refund: sends only the player and the bet id to /wallet/refund, returns the new balance', async () => {
    answer = { error: 0, balance: 100 };
    assert.deepEqual(await refundOperatorABet(config, refund), { ok: true, balance: 10000 });
    assert.deepEqual(received, [{ path: '/wallet/refund', body: { playerId: 'player-1001', transactionId: 'tx-1' } }]);
  });
});
