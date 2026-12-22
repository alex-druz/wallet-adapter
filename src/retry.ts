import { setTimeout as sleep } from 'node:timers/promises';
import type { WalletResult } from './contract.ts';

// Repeats a call to the operator while there is no answer, at most maxTries times in total.
// Waits before each repeat, and every pause is twice as long as the one before.
export async function withRetry(
  call: () => Promise<WalletResult>,
  maxTries: number,
  firstPauseMs: number,
  wait: (ms: number) => Promise<unknown> = sleep, // the tests pass a fake one, so they don't really wait
): Promise<WalletResult> {
  let result = await call();
  let tries = 1;
  let pause = firstPauseMs;

  while (!result.ok && result.error === 'NO_ANSWER' && tries < maxTries) {
    await wait(pause);
    pause = pause * 2;
    result = await call();
    tries = tries + 1;
  }

  return result;
}
