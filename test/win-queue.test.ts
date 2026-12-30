import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { WalletResult } from '../src/contract.ts';
import { listWins, openWinQueue, payWinOrSave, saveWin } from '../src/win-queue.ts';

describe('queue of undelivered wins', () => {
  const win = { playerId: 'player-1001', roundId: 'round-1', transactionId: 'tx-2', amount: 1250 };
  const noAnswer: WalletResult = { ok: false, error: 'NO_ANSWER' };

  // ':memory:' is a database without a file: every test gets a new empty one.
  test('no answer: the win is saved, the game still gets NO_ANSWER', async () => {
    const db = openWinQueue(':memory:');
    assert.deepEqual(await payWinOrSave(db, win, async () => noAnswer), noAnswer);
    assert.deepEqual(listWins(db), [win]);
  });

  test('the win is paid: nothing is saved', async () => {
    const db = openWinQueue(':memory:');
    const paid: WalletResult = { ok: true, balance: 10750 };
    assert.deepEqual(await payWinOrSave(db, win, async () => paid), paid);
    assert.deepEqual(listWins(db), []);
  });

  test('the operator says no: it is an answer, so nothing is saved', async () => {
    const db = openWinQueue(':memory:');
    const refused: WalletResult = { ok: false, error: 'TRANSACTION_NOT_FOUND' };
    assert.deepEqual(await payWinOrSave(db, win, async () => refused), refused);
    assert.deepEqual(listWins(db), []);
  });

  test('the same win twice: it is in the queue once', () => {
    const db = openWinQueue(':memory:');
    saveWin(db, win);
    saveWin(db, win);
    assert.deepEqual(listWins(db), [win]);
  });

  test('the wins are still there after a restart, the oldest first', () => {
    const folder = mkdtempSync(join(tmpdir(), 'win-queue-'));
    try {
      const file = join(folder, 'queue.db');
      const later = { ...win, transactionId: 'tx-1' };
      const before = openWinQueue(file);
      saveWin(before, win);
      saveWin(before, later);
      before.close();

      const after = openWinQueue(file);
      assert.deepEqual(listWins(after), [win, later]);
      after.close();
    } finally {
      rmSync(folder, { recursive: true });
    }
  });
});
