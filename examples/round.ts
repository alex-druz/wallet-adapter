// Plays on a running igaming-wallet-mock: a bet, a win, then a bet that is refunded: node examples/round.ts player-1001
import { randomUUID } from 'node:crypto';
import { payOperatorAWin, placeOperatorABet, refundOperatorABet } from '../src/connectors/operator-a.ts';

const config = {
  baseUrl: process.env.OPERATOR_A_URL ?? 'http://localhost:8080',
  secret: process.env.OPERATOR_A_SECRET ?? 'test-secret',
  timeoutMs: 5000,
};
const playerId = process.argv[2] ?? 'player-1001';

const roundId = randomUUID();
console.log('bet 5.00    ', await placeOperatorABet(config, { playerId, roundId, transactionId: randomUUID(), amount: 500 }));
console.log('win 12.50   ', await payOperatorAWin(config, { playerId, roundId, transactionId: randomUUID(), amount: 1250 }));

const badBet = { playerId, roundId: randomUUID(), transactionId: randomUUID(), amount: 2000 };
console.log('bet 20.00   ', await placeOperatorABet(config, badBet));
console.log('refund      ', await refundOperatorABet(config, { playerId, transactionId: badBet.transactionId }));
console.log('refund again', await refundOperatorABet(config, { playerId, transactionId: badBet.transactionId }));
