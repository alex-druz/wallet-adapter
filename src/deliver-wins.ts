// Sends the wins from queue.db to operator A again, once through the queue: npm run deliver-wins
import { payOperatorAWin } from './connectors/operator-a.ts';
import { deliverWins, openWinQueue } from './win-queue.ts';

const config = {
  baseUrl: process.env.OPERATOR_A_URL ?? 'http://localhost:8080',
  secret: process.env.OPERATOR_A_SECRET ?? 'test-secret',
  timeoutMs: 5000,
};
const db = openWinQueue('queue.db');
const report = await deliverWins(db, (win) => payOperatorAWin(config, win));
db.close();

console.log(`Delivered: ${report.delivered}`);
console.log(`Still waiting: ${report.waiting}`);
console.log(`Refused, for a person: ${report.refused}`);
