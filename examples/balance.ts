// Asks a running igaming-wallet-mock for a balance: node examples/balance.ts player-1001
import { getOperatorABalance } from '../src/connectors/operator-a.ts';

const config = {
  baseUrl: process.env.OPERATOR_A_URL ?? 'http://localhost:8080',
  secret: process.env.OPERATOR_A_SECRET ?? 'test-secret',
  timeoutMs: 5000,
};
const playerId = process.argv[2] ?? 'player-1001';

console.log(playerId, await getOperatorABalance(config, playerId));
