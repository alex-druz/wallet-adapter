import type {WalletResult} from './contract.ts';

// Repeats a call to the operator while there is no answer, at most maxTries times in total.
export async function withRetry(call: () => Promise<WalletResult>, maxTries: number): Promise<WalletResult> {
  let result = await call();
  let tries = 1;

  while (!result.ok && result.error === 'NO_ANSWER' && tries < maxTries) {
    result = await call();
    tries = tries + 1;
  }

  return result;
}
