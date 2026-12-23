// The contract: the one language the game speaks with the adapter, whatever the operator.

export type ErrorCode =
  | 'INSUFFICIENT_FUNDS'
  | 'PLAYER_NOT_FOUND'
  | 'INVALID_SESSION'
  | 'BAD_REQUEST'
  | 'TRANSACTION_NOT_FOUND'
  | 'TRANSACTION_CANCELLED'
  | 'NO_ANSWER' // we don't know if the money moved
  | 'BET_REFUNDED' // no answer to the bet, so it was cancelled: the money is safe
  | 'UNKNOWN_ERROR'; // the operator sent something we don't understand

// Money is in cents.
export type WalletResult =
  | { ok: true; balance: number }
  | { ok: false; error: ErrorCode };

export type BetRequest = {
  playerId: string;
  roundId: string;
  transactionId: string;
  amount: number; // cents
};

export type WinRequest = BetRequest; // amount can be 0 (a losing round)

export type RefundRequest = {
  playerId: string;
  transactionId: string; // the id of the bet to cancel
};

// What every connector can do, whatever the operator.
export interface Connector {
  balance(playerId: string): Promise<WalletResult>;
  bet(request: BetRequest): Promise<WalletResult>;
  win(request: WinRequest): Promise<WalletResult>;
  refund(request: RefundRequest): Promise<WalletResult>;
}
