import { afterEach, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { placeOperatorABet, refundOperatorABet } from '../src/connectors/operator-a.ts';
import type { OperatorAConfig } from '../src/connectors/operator-a.ts';

// A fake operator A with one player who has 100.00. It remembers transactions, like the real one.
describe('placeOperatorABet', () => {
  let server: Server;
  let config: OperatorAConfig;
  let received: { path: string | undefined; body: any }[];
  let lostAnswers: number; // how many answers get lost on the way back
  let serverErrors: number; // how many requests are processed but answered with HTTP 500

  beforeEach(async () => {
    let balance = 100;
    const answers = new Map<string, object>();
    const charged = new Map<string, number>();
    const refunded = new Set<string>();
    received = [];
    lostAnswers = 0;
    serverErrors = 0;
    server = createServer(async (request, response) => {
      let text = '';
      for await (const chunk of request) text += chunk;
      const body = JSON.parse(text);
      received.push({ path: request.url, body });
      let answer = answers.get(body.transactionId);
      if (request.url === '/wallet/refund') {
        if (answer && !refunded.has(body.transactionId)) balance += charged.get(body.transactionId) ?? 0;
        refunded.add(body.transactionId);
        answer = { error: 0, balance };
      }
      if (!answer && body.amount > balance) answer = { error: 1, balance };
      if (!answer) {
        balance -= body.amount;
        answer = { error: 0, balance };
        answers.set(body.transactionId, answer);
        charged.set(body.transactionId, body.amount);
      }
      if (received.length <= lostAnswers) {
        request.socket.destroy(); // the request is processed, but the answer never arrives
        return;
      }
      if (received.length <= serverErrors) {
        response.writeHead(500, { 'Content-Type': 'application/json' });
        response.end(JSON.stringify({ error: 'internal_error' }));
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

  const bet = { playerId: 'player-1001', roundId: 'round-1', transactionId: 'tx-1', amount: 550 };

  test('sends the bet to /wallet/bet, with the amount as a decimal', async () => {
    await placeOperatorABet(config, bet);
    assert.deepEqual(received, [
      { path: '/wallet/bet', body: { playerId: 'player-1001', roundId: 'round-1', transactionId: 'tx-1', amount: 5.5 } },
    ]);
  });

  test('returns the new balance in cents', async () => {
    assert.deepEqual(await placeOperatorABet(config, bet), { ok: true, balance: 9450 });
  });

  test('a bet bigger than the balance is INSUFFICIENT_FUNDS', async () => {
    assert.deepEqual(await placeOperatorABet(config, { ...bet, amount: 10001 }), { ok: false, error: 'INSUFFICIENT_FUNDS' });
  });

  test('the same bet sent twice is charged once', async () => {
    await placeOperatorABet(config, bet);
    assert.deepEqual(await placeOperatorABet(config, bet), { ok: true, balance: 9450 });
  });

  test('the money is taken but the answer is lost: the bet is sent again and charged once', async () => {
    lostAnswers = 1;
    assert.deepEqual(await placeOperatorABet(config, bet), { ok: true, balance: 9450 });
    assert.deepEqual(received.map((request) => request.body.transactionId), ['tx-1', 'tx-1']);
  });

  test('no answer twice: the bet is refunded and the money is back', async () => {
    lostAnswers = 2;
    assert.deepEqual(await placeOperatorABet(config, bet), { ok: false, error: 'BET_REFUNDED' });
    assert.deepEqual(received.map((request) => request.path), ['/wallet/bet', '/wallet/bet', '/wallet/refund']);
    assert.deepEqual(received[2]?.body, { playerId: 'player-1001', transactionId: 'tx-1' });
    assert.deepEqual(await refundOperatorABet(config, bet), { ok: true, balance: 10000 });
  });

  test('no answer to the refund either: NO_ANSWER, because we still do not know', async () => {
    lostAnswers = 10;
    assert.deepEqual(await placeOperatorABet(config, bet), { ok: false, error: 'NO_ANSWER' });
    assert.equal(received.length, 3);
  });

  test('HTTP 500 after the money was taken: the bet is sent again and charged once', async () => {
    serverErrors = 1;
    assert.deepEqual(await placeOperatorABet(config, bet), { ok: true, balance: 9450 });
    assert.equal(received.length, 2);
  });

  test('HTTP 500 twice: the bet is refunded', async () => {
    serverErrors = 2;
    assert.deepEqual(await placeOperatorABet(config, bet), { ok: false, error: 'BET_REFUNDED' });
    assert.deepEqual(received.map((request) => request.path), ['/wallet/bet', '/wallet/bet', '/wallet/refund']);
  });

  test('"not enough money" is an answer: no refund', async () => {
    await placeOperatorABet(config, { ...bet, amount: 10001 });
    assert.equal(received.length, 1);
  });
});
