// The contract: the one language the game speaks with the adapter, whatever the operator.
// Each operator has its own error codes; a connector translates them into these.

export type ErrorCode =
  | 'INSUFFICIENT_FUNDS' // the player can't afford the bet
  | 'PLAYER_NOT_FOUND' // the operator doesn't know this player
  | 'INVALID_SESSION' // the player's token or session is not valid (expired, wrong)
  | 'BAD_REQUEST' // the request itself is wrong (missing field, bad amount)
  | 'TRANSACTION_NOT_FOUND' // e.g. a win or refund for a bet the operator never saw
  | 'TRANSACTION_CANCELLED' // the transaction was already refunded
  | 'UNKNOWN_ERROR'; // the operator sent a code we don't know: never guess, never crash

// What every wallet call gives back to the game: either a success with the balance,
// or a failure with one of our error codes. Never both. Money is in cents.
export type WalletResult =
  | { ok: true; balance: number }
  | { ok: false; error: ErrorCode };

export type BetRequest = {
  playerId: string;
  roundId: string;
  transactionId: string;
  amount: number; // cents
};

export type WinRequest = BetRequest; // a win has the same fields; amount can be 0 (a losing round)

export type RefundRequest = {
  playerId: string;
  transactionId: string; // the id of the bet to cancel
};

// What every connector can do, whatever the operator.
// Promise = "the answer comes later", because the operator is called over the network.
export interface Connector {
  balance(playerId: string): Promise<WalletResult>;
  bet(request: BetRequest): Promise<WalletResult>;
  win(request: WinRequest): Promise<WalletResult>;
  refund(request: RefundRequest): Promise<WalletResult>;
}
