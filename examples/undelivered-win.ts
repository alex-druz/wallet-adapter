// Pays a win and shows the queue. Without a running operator the win is saved: node examples/undelivered-win.ts
import { randomUUID } from 'node:crypto';
import { payOperatorAWin } from '../src/connectors/operator-a.ts';
import { listWins, openWinQueue, payWinOrSave } from '../src/win-queue.ts';

const config = {
  baseUrl: process.env.OPERATOR_A_URL ?? 'http://localhost:8080',
  secret: process.env.OPERATOR_A_SECRET ?? 'test-secret',
  timeoutMs: 5000,
};
const db = openWinQueue('queue.db');
const win = { playerId: 'player-1001', roundId: randomUUID(), transactionId: randomUUID(), amount: 5000 };

console.log('win 50.00', await payWinOrSave(db, win, (win) => payOperatorAWin(config, win)));
console.log('in the queue:', listWins(db));
