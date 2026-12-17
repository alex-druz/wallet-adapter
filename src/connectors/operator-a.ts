// Connector for operator A (the igaming-wallet-mock wallet).
// Operator A answers business errors with HTTP 200 and a number in the "error" field:
//   0 OK · 1 Insufficient funds · 2 Player not found · 3 Invalid token
//   4 Bad request parameters · 5 Transaction not found · 6 Transaction already cancelled

import type { ErrorCode, WalletResult } from '../contract.ts';
import { toMinor } from '../money.ts';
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
