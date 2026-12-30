import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { WalletResult } from '../src/contract.ts';
import { listWins, openWinQueue, payWinOrSave, saveWin, winsToCsv } from '../src/win-queue.ts';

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

  // The same table as in the example file, so the example can't get out of date.
  test('the table for support: the time, the ids and a readable amount', () => {
    const db = openWinQueue(':memory:');
    db.exec(`
      INSERT INTO undelivered_wins (saved_at, player_id, round_id, transaction_id, amount) VALUES
        ('2026-12-30 09:15:02', 'player-1001', 'round-1', 'tx-2', 5000),
        ('2026-12-30 09:18:40', 'player-1002', 'round-7', 'tx-9', 1250),
        ('2026-12-30 09:18:41', 'player-1003', 'round-8', 'tx-12', 5)
    `);
    assert.equal(winsToCsv(db), readFileSync('examples/undelivered-wins.csv', 'utf8'));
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
