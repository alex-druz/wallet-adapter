# wallet-adapter

[![tests](https://github.com/alex-druz/wallet-adapter/actions/workflows/tests.yml/badge.svg)](https://github.com/alex-druz/wallet-adapter/actions/workflows/tests.yml)

An integration adapter in TypeScript. A game provider talks to **one** wallet API, and the adapter
translates each call to the wallet of the operator the player belongs to. Each operator speaks its own
dialect: different amount formats, error codes and request signing.

The repo also has an [assistant](#questions-for-an-operator-with-claude) for the first step of every integration: it
reads an operator's API docs with Claude and prepares the questions for the kick-off call.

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
| `TRANSACTION_NOT_FOUND` | e.g. a win for a round the operator never saw | `5` |
| `TRANSACTION_CANCELLED` | the transaction was already refunded | `6` |
| `NO_ANSWER` | the operator can't be reached, failed with HTTP 5xx or sent no JSON: we don't know if the money moved | no code |
| `BET_REFUNDED` | no answer to the bet, so the adapter cancelled it: the money is safe | no code |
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
| nothing, HTTP 5xx, or not JSON | `NO_ANSWER` | see [below](#when-the-operator-doesnt-answer) |

## Signing requests

Operator A accepts a request only if it is signed. The adapter takes the text `<timestamp>.<body>`, computes
its HMAC-SHA256 with a secret that only the two sides know, and sends two headers: `X-Timestamp` and
`X-Signature`.

- **The signature covers the exact text that is sent.** One extra space gives another signature, so the body
  is turned into text once, and that same text is both signed and sent.
- **The timestamp is signed too.** The operator rejects requests that are too old (more than 5 minutes in
  igaming-wallet-mock), and nobody can put a fresh time on an old request without the secret.

The code is in [`src/signing.ts`](src/signing.ts) and
[`src/connectors/operator-a.ts`](src/connectors/operator-a.ts).

## When the operator doesn't answer

The operator can be down, the connection can break, or the answer can take too long. The adapter stops waiting
after a limit set for each operator (`timeoutMs`, 5 seconds in the examples), and the game gets `NO_ANSWER`
instead of a crash or a frozen screen.

**`NO_ANSWER` doesn't mean the bet failed.** The operator may have taken the money, and only the answer was lost.
The same goes for HTTP 500: the operator can fail after it has already taken the money.
A timeout doesn't cancel anything, it only means that we stopped waiting. So there are two safe ways out:

- **Send the same bet again with the same `transactionId`.** An operator that already processed it returns the
  same answer and doesn't charge twice. A new id would be a new bet, and the player would pay twice.
- **Refund the bet.** A refund can be repeated too: the money comes back once.

The adapter does both itself. If a bet gets no answer, it waits a second and sends the same bet once more
([`src/retry.ts`](src/retry.ts)):

- **Only `NO_ANSWER` is repeated.** "Not enough money" is an answer, so asking again makes no sense.
- **A bet gets two tries, not more**, because the player is waiting: with a 5 second limit that is already up to
  11 seconds, and up to 16 with the refund below.
- **Each pause is twice as long as the one before** (1, 2, 4 seconds), for calls that may take more tries. An
  overloaded operator needs time, not more requests.

If the second try gets no answer either, the adapter refunds the bet, because the round can't start:

- **The refund is confirmed:** the game gets `BET_REFUNDED`. The player has the money, and a new bet is safe.
- **No answer to the refund either, or the operator refuses it:** the game gets `NO_ANSWER`, because we still don't
  know where the money is. Later such refunds will wait in a queue until they are delivered.

A win gets up to three tries and is never refunded: the money already belongs to the player. If all three get no answer,
the game gets `NO_ANSWER`, and the win is saved in a queue ([`src/win-queue.ts`](src/win-queue.ts)). The queue is a SQLite
file, so the win is still there after a restart, and the same `transactionId` can't be in it twice.

`npm run deliver-wins` goes through the queue once and sends every win again, with the same `transactionId`:

- **The operator confirms the win:** it leaves the queue. If it was already paid and only the answer was lost, the
  operator doesn't pay twice.
- **Still no clear answer:** the win stays in the queue until the next run.
- **The operator refuses it**, for example because it never saw a bet in that round: the win is not sent again. It stays
  in the table for a person.

For now somebody has to start the delivery; running it on a schedule is still to do.

The support team doesn't work with a database, so `npm run export-wins` writes the queue to a CSV file in `reports/`. It
looks like this: [`examples/undelivered-wins.csv`](examples/undelivered-wins.csv).

The bet may also reach the operator late, after the refund. A good wallet remembers the refund and takes no money for
that bet, and igaming-wallet-mock does this.

## Questions for an operator, with Claude

Every new operator starts with its API docs, and the most expensive mistakes hide in what the docs don't say.
The assistant reads the docs before the kick-off call and prepares a list of questions:

1. Put the docs into a folder with the operator's name: PDF, a saved web page, `.md` or `.txt`, also several files.
2. Run one command:

   ```bash
   npm run questions operator-b
   ```

3. Open the CSV file that appears in the same folder. Each row has a question, the risk of not knowing the answer,
   and two empty columns: whether to ask it, and the operator's answer.

There are two examples with made-up docs:

| Operator | Docs | Questions |
|---|---|---|
| A | [one text file](operators/operator-a) | [example](operators/operator-a/example-questions.csv) |
| B | [a web page and a PDF](operators/operator-b) | [example](operators/operator-b/example-questions.csv) |

For operator B, the first question is about an error code that the web page uses and the PDF doesn't list, so it
takes both files to notice it.

It needs an API key in the file `~/.wallet-adapter.env`, outside the repo (`ANTHROPIC_API_KEY=...`). One run on an
example costs about $0.05. Folders of other operators are ignored by Git, so their docs never get into the repo.

How it works: it is one request to the Claude API, not an agent, and a person decides which questions to ask.

- **The docs are the only source.** Without them the model answers how wallets usually work, and an integration
  needs to know how this one works. The rules are in
  [`src/onboarding/instructions.ts`](src/onboarding/instructions.ts): don't guess, don't ask what the docs
  already answer.
- **What is always the same comes from code.** Things like the brand name, the jurisdiction or the maximum bet are
  not in the wallet docs, so [`src/onboarding/checklist.ts`](src/onboarding/checklist.ts) adds them after Claude's
  questions. Plain code is free and forgets nothing.
- **The expected answers are written before the run**, including a question that must *not* be asked. Otherwise
  a model that asks about everything would get a perfect score.
- **The unit tests talk to a fake Claude**, so they are free and need no API key.

### Can it be trusted?

To see where the model can be trusted, it reads docs that are broken on purpose ([`evals/docs`](evals/docs)). One
command asks for new questions and gives them to a second Claude request, which scores them against the expected
ones:

```bash
npm run evals                 # one run on each document, or up to five: npm run evals 3
npm run evals 1 retries.md    # only the documents you name
```

Three runs on each of four documents, 27 and 28 Dec 2026. One run on all four costs about $0.22:

| Docs | Expected questions it asked, run by run | Asked something it should not |
|---|---|---|
| Unchanged wallet mock docs | 2, 2, 2 of 3 | no |
| Three facts removed | 3, 3, 3 of 3 | no |
| Two facts that contradict each other | 2, 2, 2 of 2 | no |
| Marketing and other noise added | 2, 1, 2 of 3 | no |

It asked 7 of the 11 expected questions in every run: all the gaps that leave a trace in the text, like an unexplained
error code or two different timeouts, and how to get the real secret key. The other 4 are about retries, how many times
and how long to wait, and there the answer changes from run to run: asked, asked only partly, or missed.

So the instructions got one more rule: always check that the docs say both, and ask if they don't. In the next two runs
it asked 11 of 11, still with nothing it should not ask. The rule names these two questions, so this shows that the
model follows the rule, not that it got better at finding gaps in general.

The other side was checked too, with a fifth document that does say how many times to retry and how long to wait. There
it didn't ask about either (one run). Instead it asked what to do when a win still has no answer after the last retry.

The command saves a CSV report with every score, the reason for it and all the questions Claude asked, so a person can
check the scores. Example: [`evals/example-report.csv`](evals/example-report.csv). On four older runs that were also
scored by hand, Claude agreed with the person in 15 of 16 scores the first time and 14 of 16 the second. Details:
[`evals/results.md`](evals/results.md) and [`evals/api-questions.md`](evals/api-questions.md).

## Run

Needs Node.js 24 or newer (it runs TypeScript directly, no build step).

```bash
npm install
npm test          # unit tests (node:test)
npm run typecheck # TypeScript type check
npm start         # http://127.0.0.1:3000/health
```

To see a real call, start [igaming-wallet-mock](https://github.com/alex-druz/igaming-wallet-mock) (it plays
operator A) with `python3 wallet_mock.py`, then run these from this folder:

```bash
node examples/balance.ts player-1001   # player-1001 { ok: true, balance: 10000 }
node examples/balance.ts nobody        # nobody { ok: false, error: 'PLAYER_NOT_FOUND' }
node examples/bet.ts player-1001 500   # bets 5.00, then retries the same bet: it is charged only once
node examples/round.ts player-1001     # a full round, then a bet that is refunded
node examples/undelivered-win.ts player-1001 5000 # stop the wallet first: the win is saved in queue.db
node examples/win-after-outage.ts      # a win is saved while the wallet is down, then delivered
npm run deliver-wins                   # sends the wins from queue.db again
npm run export-wins                    # the queue as a CSV file for support
```

`round.ts` on a freshly started wallet, where the player has 100.00:

```
bet 5.00     { ok: true, balance: 9500 }
win 12.50    { ok: true, balance: 10750 }
bet 20.00    { ok: true, balance: 8750 }
refund       { ok: true, balance: 10750 }
refund again { ok: true, balance: 10750 }
```

## Roadmap

**Adapter**

- [x] Money in integer cents
- [x] Error code contract, operator A's codes mapped to it
- [x] Connector interface, reading operator A's answers
- [x] Type check and tests in GitHub Actions on every pull request
- [x] Operator A over HTTP: a signed balance request to [igaming-wallet-mock](https://github.com/alex-druz/igaming-wallet-mock)
- [x] Operator A over HTTP: bet, win and refund
- [x] When operator A doesn't answer: timeout, lost connection, broken response
- [x] Safe retries for bets: only after `NO_ANSWER`, with the same `transactionId` and a growing pause (exponential backoff)
- [x] A bet that still has no answer is refunded
- [x] A win is repeated too, up to three tries, and never cancelled
- [x] A win that wasn't delivered is saved in a queue (SQLite)
- [x] The queue as a CSV file for the support team
- [x] Wins from the queue are sent again; a win the operator refuses is left for a person
- [ ] Delivery on a schedule, with growing pauses
- [ ] Undelivered refunds wait in a queue too
- [ ] A second operator with another dialect: amounts in cents, its own error codes, OAuth 2.0 access tokens (JWT)
      instead of signed requests
- [ ] HTTP API for the game, with an API key check: the adapter only answers callers it knows
- [ ] Reconciliation: compare our transactions with the operator's
- [ ] Webhook from operator B that confirms a refund: check the signature, ignore duplicates, survive redelivery
- [ ] Docs: OpenAPI spec, sequence diagrams, operator onboarding checklist, incident runbook

**Assistant**

- [x] Claude reads an operator's API docs and lists the questions to ask the operator
- [x] The list as JSON, plus a fixed checklist; test docs with missing, extra and contradictory parts
- [x] Automatic scoring of the list, compared with the scores given by hand, with a CSV report
- [x] One command: a folder with an operator's docs in, a CSV file with the questions out
- [x] Read PDF and HTML docs
- [x] One command for new runs: read the test docs, score every list, save the report
- [x] Several runs on each document, to see how much the answers change
- [ ] AI onboarding agent: also drafts the connector config and test cases, and runs them against the mock; a person
      reviews the result

## Note

All operators, players and data here are made up. This is a personal learning project. The design is
my own, built on widely known patterns (signed requests, idempotency, retries). It does not show how any employer's
or operator's system works, and contains no code, documentation or data from one.
