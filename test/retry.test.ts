import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { placeOperatorABet } from '../src/connectors/operator-a.ts';
import type { WalletResult } from '../src/contract.ts';
import { withRetry } from '../src/retry.ts';

const noAnswer: WalletResult = { ok: false, error: 'NO_ANSWER' };
const noMoney: WalletResult = { ok: false, error: 'INSUFFICIENT_FUNDS' };
const success: WalletResult = { ok: true, balance: 9500 };

const noWait = async () => {};

// A fake call: gives the answers one by one and counts how many times it was called.
function fakeCall(...answers: WalletResult[]) {
  const fake = {
    count: 0,
    call: async () => {
      fake.count += 1;
      const answer = answers[fake.count - 1];
      if (!answer) throw new Error(`called too many times: ${fake.count}`);
      return answer;
    },
  };
  return fake;
}

describe('withRetry', () => {
  test('an answer at once: no second call', async () => {
    const fake = fakeCall(success);
    assert.deepEqual(await withRetry(fake.call, 3, 1000, noWait), success);
    assert.equal(fake.count, 1);
  });

  test('no answer, then success: called twice', async () => {
    const fake = fakeCall(noAnswer, success);
    assert.deepEqual(await withRetry(fake.call, 3, 1000, noWait), success);
    assert.equal(fake.count, 2);
  });

  test('never an answer: gives up after 3 tries with NO_ANSWER', async () => {
    const fake = fakeCall(noAnswer, noAnswer, noAnswer);
    assert.deepEqual(await withRetry(fake.call, 3, 1000, noWait), noAnswer);
    assert.equal(fake.count, 3);
  });

  test('"not enough money" is an answer, so it is not repeated', async () => {
    const fake = fakeCall(noMoney);
    assert.deepEqual(await withRetry(fake.call, 3, 1000, noWait), noMoney);
    assert.equal(fake.count, 1);
  });

  test('waits 1, 2 and 4 seconds between four tries', async () => {
    const pauses: number[] = [];
    const wait = async (ms: number) => {
      pauses.push(ms);
    };
    const fake = fakeCall(noAnswer, noAnswer, noAnswer, noAnswer);
    assert.deepEqual(await withRetry(fake.call, 4, 1000, wait), noAnswer);
    assert.deepEqual(pauses, [1000, 2000, 4000]);
  });

  test('an answer at once: no pause', async () => {
    const pauses: number[] = [];
    const wait = async (ms: number) => {
      pauses.push(ms);
    };
    await withRetry(fakeCall(success).call, 4, 1000, wait);
    assert.deepEqual(pauses, []);
  });

  test('the operator took the money but the answer was lost: the retry does not charge twice', async () => {
    let balance = 100;
    const ids: string[] = [];
    const server = createServer(async (request, response) => {
      let text = '';
      for await (const chunk of request) text += chunk;
      const body = JSON.parse(text);
      if (!ids.includes(body.transactionId)) balance -= body.amount;
      ids.push(body.transactionId);
      if (ids.length === 1) {
        request.socket.destroy(); // the money is taken, but the answer never arrives
        return;
      }
      response.end(JSON.stringify({ error: 0, balance }));
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address() as AddressInfo;
    const config = { baseUrl: `http://127.0.0.1:${port}`, secret: 'test-secret', timeoutMs: 5000 };
    const bet = { playerId: 'player-1001', roundId: 'round-1', transactionId: 'tx-1', amount: 500 };

    try {
      const result = await withRetry(() => placeOperatorABet(config, bet), 3, 1000, noWait);
      assert.deepEqual(result, { ok: true, balance: 9500 });
      assert.deepEqual(ids, ['tx-1', 'tx-1']);
    } finally {
      server.closeAllConnections();
      server.close();
    }
  });
});
