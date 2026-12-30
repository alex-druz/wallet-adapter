import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { WalletResult } from '../src/contract.ts';
import { deliverWins, listWins, openWinQueue, payWinOrSave, saveWin, winsToCsv } from '../src/win-queue.ts';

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
  test('the table for support: the time, the ids, a readable amount and the status', () => {
    const db = openWinQueue(':memory:');
    db.exec(`
      INSERT INTO undelivered_wins (saved_at, player_id, round_id, transaction_id, amount, refused_with) VALUES
        ('2026-12-30 09:15:02', 'player-1001', 'round-1', 'tx-2', 5000, NULL),
        ('2026-12-30 09:18:40', 'player-1002', 'round-7', 'tx-9', 1250, 'TRANSACTION_NOT_FOUND'),
        ('2026-12-30 09:18:41', 'player-1003', 'round-8', 'tx-12', 5, NULL)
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

  test('a queue file made before refused wins existed still opens', () => {
    const folder = mkdtempSync(join(tmpdir(), 'win-queue-'));
    try {
      const file = join(folder, 'queue.db');
      const old = new DatabaseSync(file);
      old.exec(`
        CREATE TABLE undelivered_wins (
          transaction_id TEXT PRIMARY KEY, player_id TEXT NOT NULL, round_id TEXT NOT NULL,
          amount INTEGER NOT NULL, saved_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        ) STRICT;
        INSERT INTO undelivered_wins (transaction_id, player_id, round_id, amount)
        VALUES ('tx-2', 'player-1001', 'round-1', 1250);
      `);
      old.close();

      const db = openWinQueue(file);
      assert.deepEqual(listWins(db), [win]);
      db.close();
    } finally {
      rmSync(folder, { recursive: true });
    }
  });
});

describe('delivery of the saved wins', () => {
  const first = { playerId: 'player-1001', roundId: 'round-1', transactionId: 'tx-2', amount: 1250 };
  const second = { playerId: 'player-1002', roundId: 'round-7', transactionId: 'tx-9', amount: 500 };

  test('the operator is back: every win is sent once, the same as before, and leaves the queue', async () => {
    const db = openWinQueue(':memory:');
    saveWin(db, first);
    saveWin(db, second);
    const sent: object[] = [];
    const report = await deliverWins(db, async (win) => {
      sent.push(win);
      return { ok: true, balance: 10750 };
    });
    assert.deepEqual(report, { delivered: 2, waiting: 0, refused: 0 });
    assert.deepEqual(sent, [first, second]);
    assert.deepEqual(listWins(db), []);
  });

  for (const error of ['NO_ANSWER', 'UNKNOWN_ERROR'] as const) {
    test(`${error}: not a clear answer, so the win stays in the queue`, async () => {
      const db = openWinQueue(':memory:');
      saveWin(db, first);
      assert.deepEqual(await deliverWins(db, async () => ({ ok: false, error })), { delivered: 0, waiting: 1, refused: 0 });
      assert.deepEqual(listWins(db), [first]);
    });
  }

  test('the operator refuses: the win is not sent again, but support still sees it', async () => {
    const db = openWinQueue(':memory:');
    saveWin(db, first);
    const refuse = async (): Promise<WalletResult> => ({ ok: false, error: 'TRANSACTION_NOT_FOUND' });
    assert.deepEqual(await deliverWins(db, refuse), { delivered: 0, waiting: 0, refused: 1 });
    assert.deepEqual(await deliverWins(db, refuse), { delivered: 0, waiting: 0, refused: 0 });
    assert.match(winsToCsv(db), /"tx-2","12.50","refused: TRANSACTION_NOT_FOUND"/);
  });

  test('one win without an answer does not stop the others', async () => {
    const db = openWinQueue(':memory:');
    saveWin(db, first);
    saveWin(db, second);
    const report = await deliverWins(db, async (win) =>
      win.transactionId === 'tx-2' ? { ok: false, error: 'NO_ANSWER' } : { ok: true, balance: 500 });
    assert.deepEqual(report, { delivered: 1, waiting: 1, refused: 0 });
    assert.deepEqual(listWins(db), [first]);
  });
});
