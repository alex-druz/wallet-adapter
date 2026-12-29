// Connector for operator A (the igaming-wallet-mock wallet).
// Operator A answers business errors with HTTP 200 and a number in the "error" field:
//   0 OK · 1 Insufficient funds · 2 Player not found · 3 Invalid token
//   4 Bad request parameters · 5 Transaction not found · 6 Transaction already cancelled

import type { BetRequest, ErrorCode, RefundRequest, WalletResult, WinRequest } from '../contract.ts';
import { fromMinor, toMinor } from '../money.ts';
import { withRetry } from '../retry.ts';
import { sign } from '../signing.ts';

export function mapOperatorAError(code: number): ErrorCode {
  if (code === 1) {
    return 'INSUFFICIENT_FUNDS';
  }
  if (code === 2) {
    return 'PLAYER_NOT_FOUND';
  }
  if (code === 3) {
    return 'INVALID_SESSION';
  }
  if (code === 4) {
    return 'BAD_REQUEST';
  }
  if (code === 5) {
    return 'TRANSACTION_NOT_FOUND';
  }
  if (code === 6) {
    return 'TRANSACTION_CANCELLED';
  }
  return 'UNKNOWN_ERROR';
}

export type OperatorAResponse = {
  error: number;
  balance?: number; // decimal, e.g. 98.5
};

export function readOperatorAResponse(response: OperatorAResponse): WalletResult {
  if (response.error !== 0) {
    return { ok: false, error: mapOperatorAError(response.error) };
  }
  // Success without a balance is a broken answer: never invent one.
  if (response.balance === undefined) {
    return { ok: false, error: 'UNKNOWN_ERROR' };
  }
  return { ok: true, balance: toMinor(response.balance) };
}

// Operator A checks every request: X-Signature = HMAC-SHA256 of "<timestamp>.<body>".
// timestamp = Unix time in seconds. Header values are always text.
export function signOperatorARequest(body: string, secret: string, timestamp: number): Record<string, string> {
  return {
    'X-Timestamp': String(timestamp),
    'X-Signature': sign(`${timestamp}.${body}`, secret),
  };
}

export type OperatorAConfig = {
  baseUrl: string; // e.g. http://localhost:8080
  secret: string;
  timeoutMs: number;
};

// Sends one signed request to operator A and turns the answer into our WalletResult.
export async function callOperatorA(config: OperatorAConfig, path: string, payload: object): Promise<WalletResult> {
  const body = JSON.stringify(payload);
  const timestamp = Math.floor(Date.now() / 1000);
  try {
    const response = await fetch(config.baseUrl + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...signOperatorARequest(body, config.secret, timestamp) },
      body: body,
      signal: AbortSignal.timeout(config.timeoutMs),
    });
    if (response.status >= 500) {
      return { ok: false, error: 'NO_ANSWER' };
    }
    const answer = await response.json();
    return readOperatorAResponse(answer);
  } catch {
    return { ok: false, error: 'NO_ANSWER' };
  }
}

export async function getOperatorABalance(config: OperatorAConfig, playerId: string): Promise<WalletResult> {
  return callOperatorA(config, '/wallet/balance', { playerId });
}

// Takes the bet from the player's balance. We count in cents, operator A wants a decimal: 500 -> 5.
// No answer: one more try after a second. Not more, because the player is waiting.
// Still no answer: cancel the bet, so the player doesn't pay for a round that never started.
export async function placeOperatorABet(config: OperatorAConfig, request: BetRequest): Promise<WalletResult> {
  const sendBet = () => callOperatorA(config, '/wallet/bet', {
    playerId: request.playerId,
    roundId: request.roundId,
    transactionId: request.transactionId,
    amount: fromMinor(request.amount),
  });
  const bet = await withRetry(sendBet, 2, 1000);
  if (bet.ok || bet.error !== 'NO_ANSWER') {
    return bet;
  }

  const refund = await refundOperatorABet(config, { playerId: request.playerId, transactionId: request.transactionId });
  if (refund.ok) {
    return { ok: false, error: 'BET_REFUNDED' };
  }
  return bet;
}

// Adds the win to the player's balance. The amount can be 0: a losing round.
// No answer: up to three tries. A win is never cancelled, because the money already belongs to the player.
export async function payOperatorAWin(config: OperatorAConfig, request: WinRequest): Promise<WalletResult> {
  const sendWin = () => callOperatorA(config, '/wallet/win', {
    playerId: request.playerId,
    roundId: request.roundId,
    transactionId: request.transactionId,
    amount: fromMinor(request.amount),
  });
  return withRetry(sendWin, 3, 1000);
}

// Cancels a bet. No amount: operator A remembers how much the bet was.
export async function refundOperatorABet(config: OperatorAConfig, request: RefundRequest): Promise<WalletResult> {
  return callOperatorA(config, '/wallet/refund', {
    playerId: request.playerId,
    transactionId: request.transactionId,
  });
}
