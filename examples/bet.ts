// Places a bet on a running igaming-wallet-mock, then retries it: node examples/bet.ts player-1001 500
import { randomUUID } from 'node:crypto';
import { placeOperatorABet } from '../src/connectors/operator-a.ts';

const config = {
  baseUrl: process.env.OPERATOR_A_URL ?? 'http://localhost:8080',
  secret: process.env.OPERATOR_A_SECRET ?? 'test-secret',
  timeoutMs: 5000,
};
const bet = {
  playerId: process.argv[2] ?? 'player-1001',
  roundId: randomUUID(),
  transactionId: randomUUID(),
  amount: Number(process.argv[3] ?? 500), // cents
};

console.log('first time    ', await placeOperatorABet(config, bet));
console.log('same bet again', await placeOperatorABet(config, bet));
