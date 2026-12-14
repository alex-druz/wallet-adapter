// Connector for operator A (the igaming-wallet-mock wallet).
// Operator A answers business errors with HTTP 200 and a number in the "error" field:
//   0 OK · 1 Insufficient funds · 2 Player not found · 3 Invalid token
//   4 Bad request parameters · 5 Transaction not found · 6 Transaction already cancelled

import type { ErrorCode } from '../contract.ts';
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