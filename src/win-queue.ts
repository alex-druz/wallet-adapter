// Wins that the operator didn't confirm. They wait in a database file, so a restart doesn't lose them.
import { DatabaseSync } from 'node:sqlite';
import type { ErrorCode, WalletResult, WinRequest } from './contract.ts';
import { toCsv } from './csv.ts';
import { fromMinor } from './money.ts';

// Opens the queue and creates the file and the table the first time.
// The amount is in cents. PRIMARY KEY: the same transaction can't be in the queue twice.
// refused_with is empty while the win waits. If the operator refused the win, it holds the error code.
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
  // This column is newer than the table, so a file made before it gets it here.
  const columns = db.prepare('PRAGMA table_info(undelivered_wins)').all();
  if (!columns.some((column) => column.name === 'refused_with')) {
    db.exec('ALTER TABLE undelivered_wins ADD COLUMN refused_with TEXT');
  }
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

// The wins that wait for the operator, the oldest first. Refused wins are not here: a person looks at them.
export function listWins(db: DatabaseSync): WinRequest[] {
  const rows = db.prepare('SELECT * FROM undelivered_wins WHERE refused_with IS NULL ORDER BY rowid').all();
  return rows.map((row) => ({
    playerId: String(row.player_id),
    roundId: String(row.round_id),
    transactionId: String(row.transaction_id),
    amount: Number(row.amount),
  }));
}

// The operator confirmed the win, so it leaves the queue.
function removeWin(db: DatabaseSync, win: WinRequest): void {
  db.prepare('DELETE FROM undelivered_wins WHERE transaction_id = ?').run(win.transactionId);
}

// The operator refused the win. It stays in the table for a person, but is not sent again.
function markRefused(db: DatabaseSync, win: WinRequest, error: ErrorCode): void {
  db.prepare('UPDATE undelivered_wins SET refused_with = ? WHERE transaction_id = ?').run(error, win.transactionId);
}

// The queue as a table for the support team, the oldest win first, the refused wins too.
// People read it, so the amount is 50.00 and not 5000 cents.
export function winsToCsv(db: DatabaseSync): string {
  const rows = db.prepare('SELECT * FROM undelivered_wins ORDER BY rowid').all();
  return toCsv([
    ['saved at (UTC)', 'player', 'round', 'transaction', 'amount', 'status'],
    ...rows.map((row) => [
      String(row.saved_at),
      String(row.player_id),
      String(row.round_id),
      String(row.transaction_id),
      fromMinor(Number(row.amount)).toFixed(2),
      row.refused_with === null ? 'waiting' : `refused: ${row.refused_with}`,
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

export type DeliveryReport = { delivered: number; waiting: number; refused: number };

// Goes through the queue once and sends every waiting win again, with the same transactionId.
// If the operator had already paid it and only the answer was lost, it doesn't pay twice.
export async function deliverWins(
  db: DatabaseSync,
  pay: (win: WinRequest) => Promise<WalletResult>,
): Promise<DeliveryReport> {
  const report: DeliveryReport = { delivered: 0, waiting: 0, refused: 0 };
  for (const win of listWins(db)) {
    const result = await pay(win);
    if (result.ok) {
      removeWin(db, win);
      report.delivered += 1;
    } else if (result.error === 'NO_ANSWER' || result.error === 'UNKNOWN_ERROR') {
      report.waiting += 1; // not a clear answer, so the win stays in the queue
    } else {
      markRefused(db, win, result.error);
      report.refused += 1;
    }
  }
  return report;
}
