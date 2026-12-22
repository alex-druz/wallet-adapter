import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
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
});
