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