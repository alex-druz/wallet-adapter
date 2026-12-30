// Wins that the operator didn't confirm. They wait in a database file, so a restart doesn't lose them.
import { DatabaseSync } from 'node:sqlite';
import type { WalletResult, WinRequest } from './contract.ts';
import { toCsv } from './csv.ts';
import { fromMinor } from './money.ts';

// Opens the queue and creates the file and the table the first time.
// The amount is in cents. PRIMARY KEY: the same transaction can't be in the queue twice.
export function openWinQueue(file: string): DatabaseSync {
  const db = new DatabaseSync(file);
  db.exec(`
    CREATE TABLE IF NOT EXISTS undelivered_wins (
      transaction_id TEXT PRIMARY KEY,
      player_id      TEXT NOT NULL,
      round_id       TEXT NOT NULL,
      amount         INTEGER NOT NULL,
      saved_at       TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) STRICT
  `);
  return db;
}

// Puts a win in the queue. If it is already there, nothing changes.
export function saveWin(db: DatabaseSync, win: WinRequest): void {
  db.prepare(`
    INSERT INTO undelivered_wins (transaction_id, player_id, round_id, amount)
    VALUES (?, ?, ?, ?)
    ON CONFLICT (transaction_id) DO NOTHING
  `).run(win.transactionId, win.playerId, win.roundId, win.amount);
}

// All wins in the queue, the oldest first.
export function listWins(db: DatabaseSync): WinRequest[] {
  const rows = db.prepare('SELECT * FROM undelivered_wins ORDER BY rowid').all();
  return rows.map((row) => ({
    playerId: String(row.player_id),
    roundId: String(row.round_id),
    transactionId: String(row.transaction_id),
    amount: Number(row.amount),
  }));
}

// The queue as a table for the support team, the oldest win first.
// People read it, so the amount is 50.00 and not 5000 cents.
export function winsToCsv(db: DatabaseSync): string {
  const rows = db.prepare('SELECT * FROM undelivered_wins ORDER BY rowid').all();
  return toCsv([
    ['saved at (UTC)', 'player', 'round', 'transaction', 'amount'],
    ...rows.map((row) => [
      String(row.saved_at),
      String(row.player_id),
      String(row.round_id),
      String(row.transaction_id),
      fromMinor(Number(row.amount)).toFixed(2),
    ]),
  ]);
}

// Pays a win. No answer from the operator: the win goes to the queue, so it isn't forgotten.
// Any other error is an answer, so there is nothing to save.
export async function payWinOrSave(
  db: DatabaseSync,
  win: WinRequest,
  pay: (win: WinRequest) => Promise<WalletResult>, // how to pay with this operator
): Promise<WalletResult> {
  const result = await pay(win);
  if (!result.ok && result.error === 'NO_ANSWER') {
    saveWin(db, win);
  }
  return result;
}
