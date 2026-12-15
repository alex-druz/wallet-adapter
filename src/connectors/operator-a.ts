// Connector for operator A (the igaming-wallet-mock wallet).
// Operator A answers business errors with HTTP 200 and a number in the "error" field:
//   0 OK · 1 Insufficient funds · 2 Player not found · 3 Invalid token
//   4 Bad request parameters · 5 Transaction not found · 6 Transaction already cancelled

import type { ErrorCode, WalletResult } from '../contract.ts';
import { toMinor } from '../money.ts';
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

// The part of operator A's answer we need. The "?" means the field can be missing.
export type OperatorAResponse = {
  error: number;
  balance?: number; // decimal, e.g. 98.5
};

// Turns operator A's answer into our WalletResult.
export function readOperatorAResponse(response: OperatorAResponse): WalletResult {
  // Not 0: the operator refused. Translate its number into our error code.
  if (response.error !== 0) {
    return { ok: false, error: mapOperatorAError(response.error) };
  }
  // 0 but no balance: a broken answer. Never invent a balance.
  if (response.balance === undefined) {
    return { ok: false, error: 'UNKNOWN_ERROR' };
  }
  // 0 and a balance: success, with the money in cents.
  return { ok: true, balance: toMinor(response.balance) };
}
