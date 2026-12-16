# wallet-adapter

[![tests](https://github.com/alex-druz/wallet-adapter/actions/workflows/tests.yml/badge.svg)](https://github.com/alex-druz/wallet-adapter/actions/workflows/tests.yml)

An integration adapter in TypeScript. A game provider talks to **one** wallet API, and the adapter
translates each call to the wallet of the operator the player belongs to. Each operator speaks its own
dialect: different amount formats, error codes and request signing.

🚧 Work in progress: see the [roadmap](#roadmap) for what is done.

## Handling money

Operators send amounts as decimals, like `19.99`. A computer can't store most decimals exactly:
`19.99 * 100` gives `1998.9999999999998`, and `0.1 + 0.2` gives `0.30000000000000004`.
So inside the adapter, **money is always an integer number of cents**, which is exact.
[`src/money.ts`](src/money.ts) converts at the edge:

- `toMinor(19.99)` → `1999`. It multiplies by 100 and rounds, but the rounding only removes the
  computer's tiny error. **It never rounds real money**: if rounding changes the value by more than a tiny
  threshold, the amount had more than two decimals (`1.005`), and it is rejected instead of silently losing
  half a cent. The check uses the absolute difference, because rounding up gives a negative one: the first
  version missed that, and a test with `1.006` caught it.
- `fromMinor(1999)` → `19.99`. It accepts only whole, non-negative numbers, which also rules out `NaN` and
  `Infinity`.
- Both reject bad input with a `RangeError`. Each function validates its own input and doesn't trust the
  caller. The cases are in [`test/money.test.ts`](test/money.test.ts).

## Error codes

Every operator has its own error codes. The game never sees them: it gets one set of codes, the contract in
[`src/contract.ts`](src/contract.ts), and each operator's connector translates into it.

| Our code | Meaning | Operator A (`error` field) |
|---|---|---|
| `INSUFFICIENT_FUNDS` | the player can't afford the bet | `1` |
| `PLAYER_NOT_FOUND` | the operator doesn't know this player | `2` |
| `INVALID_SESSION` | the player's token or session is not valid | `3` |
| `BAD_REQUEST` | the request itself is wrong | `4` |
| `TRANSACTION_NOT_FOUND` | e.g. a win or refund for a bet the operator never saw | `5` |
| `TRANSACTION_CANCELLED` | the transaction was already refunded | `6` |
| `UNKNOWN_ERROR` | an answer we don't understand | anything else |

- `0` is not in the table: for operator A it means success, so it never reaches the translation.
- `UNKNOWN_ERROR` is there on purpose. Operators do send codes that aren't in their docs, and the adapter
  should neither crash nor guess: it says plainly that it doesn't know.
- The codes are a TypeScript type, so a typo like `'INVALID_TOKEN'` is caught by the type check before any
  test runs. The mapping is in [`src/connectors/operator-a.ts`](src/connectors/operator-a.ts), the cases in
  [`test/operator-a.test.ts`](test/operator-a.test.ts).

## One answer for every call

Every connector does the same four things: `balance`, `bet`, `win` and `refund` (the `Connector` interface in
[`src/contract.ts`](src/contract.ts)). Whatever the operator sends back, the game gets one of two answers:

```ts
{ ok: true, balance: 1999 }                  // success, balance in cents
{ ok: false, error: 'INSUFFICIENT_FUNDS' }   // failure, our error code
```

How operator A's answers are read:

| Operator A sends | The game gets | Why |
|---|---|---|
| `error: 0, balance: 19.99` | success, `1999` | |
| `error: 2` | `PLAYER_NOT_FOUND` | |
| `error: 1, balance: 3` | `INSUFFICIENT_FUNDS` | a balance in the answer doesn't mean success, only `error: 0` does |
| `error: 0`, no balance | `UNKNOWN_ERROR` | a broken answer: the adapter never invents a balance |

## Run

Needs Node.js 24 or newer (it runs TypeScript directly, no build step).

```bash
npm install
npm test          # unit tests (node:test)
npm run typecheck # TypeScript type check
npm start         # http://127.0.0.1:3000/health
```

## Roadmap

- [x] Money in integer cents
- [x] Error code contract, operator A's codes mapped to it
- [x] Connector interface, reading operator A's answers
- [x] Type check and tests in GitHub Actions on every pull request
- [ ] Operator A over HTTP: signed requests to [igaming-wallet-mock](https://github.com/alex-druz/igaming-wallet-mock)
- [ ] A second operator with another dialect: amounts in cents, its own error codes, OAuth 2.0 access tokens (JWT)
      instead of signed requests
- [ ] API key check on the game's side: the adapter only answers callers it knows
- [ ] Reliability: safe retries, refunds after a timeout, reconciliation
- [ ] Webhook from operator B that confirms a refund: check the signature, ignore duplicates, survive redelivery
- [ ] Docs: OpenAPI spec, sequence diagrams, operator onboarding checklist, incident runbook

## Note

All operators, players and data here are made up. This is a learning project and is not based on any
company's real API.
