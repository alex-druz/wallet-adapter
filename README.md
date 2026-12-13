# wallet-adapter

An integration adapter in TypeScript. A game provider talks to **one** wallet API, and the adapter
translates each call to the wallet of the operator the player belongs to. Each operator speaks its own
dialect: different amount formats, error codes and request signing.

🚧 Work in progress.

## Run

Needs Node.js 24 or newer (it runs TypeScript directly, no build step).

```bash
npm install
npm test          # unit tests (node:test)
npm run typecheck # TypeScript type check
npm start         # http://127.0.0.1:3000/health
```
