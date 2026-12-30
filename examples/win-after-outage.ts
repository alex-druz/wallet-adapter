// A win is saved while operator A is down and delivered when it is back.
// Start igaming-wallet-mock first, then: node examples/win-after-outage.ts player-1001
import { randomUUID } from 'node:crypto';
import { getOperatorABalance, payOperatorAWin, placeOperatorABet } from '../src/connectors/operator-a.ts';
import { deliverWins, openWinQueue, payWinOrSave } from '../src/win-queue.ts';

const working = {
  baseUrl: process.env.OPERATOR_A_URL ?? 'http://localhost:8080',
  secret: process.env.OPERATOR_A_SECRET ?? 'test-secret',
  timeoutMs: 5000,
};
const down = { ...working, baseUrl: 'http://127.0.0.1:9' }; // nobody listens there, as if the operator was down
const playerId = process.argv[2] ?? 'player-1001';
const roundId = randomUUID();
const db = openWinQueue(':memory:');

console.log('bet 5.00       ', await placeOperatorABet(working, { playerId, roundId, transactionId: randomUUID(), amount: 500 }));
const win = { playerId, roundId, transactionId: randomUUID(), amount: 5000 };
console.log('win 50.00, down', await payWinOrSave(db, win, (win) => payOperatorAWin(down, win)));
console.log('balance        ', await getOperatorABalance(working, playerId));
console.log('delivery       ', await deliverWins(db, (win) => payOperatorAWin(working, win)));
console.log('balance        ', await getOperatorABalance(working, playerId));
