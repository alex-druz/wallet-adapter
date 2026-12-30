// Pays a win and shows the queue. Without a running operator the win is saved.
// The amount is in cents: node examples/undelivered-win.ts player-1001 5000
import { randomUUID } from 'node:crypto';
import { payOperatorAWin } from '../src/connectors/operator-a.ts';
import { listWins, openWinQueue, payWinOrSave } from '../src/win-queue.ts';

const config = {
  baseUrl: process.env.OPERATOR_A_URL ?? 'http://localhost:8080',
  secret: process.env.OPERATOR_A_SECRET ?? 'test-secret',
  timeoutMs: 5000,
};
const db = openWinQueue('queue.db');
const playerId = process.argv[2] ?? 'player-1001';
const amount = Number(process.argv[3] ?? 5000);
const win = { playerId, roundId: randomUUID(), transactionId: randomUUID(), amount };

console.log('win', amount, await payWinOrSave(db, win, (win) => payOperatorAWin(config, win)));
console.log('in the queue:', listWins(db));
