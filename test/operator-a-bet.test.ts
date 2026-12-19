import { afterEach, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { placeOperatorABet } from '../src/connectors/operator-a.ts';
import type { OperatorAConfig } from '../src/connectors/operator-a.ts';

// A fake operator A with one player who has 100.00. It remembers transactions, like the real one.
describe('placeOperatorABet', () => {
  let server: Server;
  let config: OperatorAConfig;
  let received: { path: string | undefined; body: any }[];

  beforeEach(async () => {
    let balance = 100;
    const answers = new Map<string, object>();
    received = [];
    server = createServer(async (request, response) => {
      let text = '';
      for await (const chunk of request) text += chunk;
      const body = JSON.parse(text);
      received.push({ path: request.url, body });
      let answer = answers.get(body.transactionId);
      if (!answer && body.amount > balance) answer = { error: 1, balance };
      if (!answer) {
        balance -= body.amount;
        answer = { error: 0, balance };
        answers.set(body.transactionId, answer);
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
});
