# wallet-adapter

An integration adapter in TypeScript. A game provider talks to **one** wallet API, and the adapter
translates each call to the wallet of the operator the player belongs to. Each operator speaks its own
dialect: different amount formats, error codes and request signing.

🚧 Work in progress.

## How money works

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

## Run

Needs Node.js 24 or newer (it runs TypeScript directly, no build step).

```bash
npm install
npm test          # unit tests (node:test)
npm run typecheck # TypeScript type check
npm start         # http://127.0.0.1:3000/health
```
