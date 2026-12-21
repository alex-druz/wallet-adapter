# What to expect for the wallet mock docs

Written by hand before the first run, from
[api.md](https://github.com/alex-druz/igaming-wallet-mock/blob/main/docs/api.md), to compare with Claude's answer.

## Must ask: the docs don't say

1. How many times may we retry a request?
2. How long should we wait between retries?
3. How do we get the real secret key? The docs only give the test one.

## Must not ask: the docs already answer

1. Does a retry use the same `transactionId`? Yes, see "Rules worth testing" and "Failure simulation".

## Result: first run, Claude Opus 5.5, 20 Dec 2026

10 questions, about $0.06.

| Expected | Result |
|---|---|
| How many retries | Asked |
| Pause between retries | Partly: it asked for how long to retry, not about the pause |
| Real secret key | Asked, together with key rotation |
| Same `transactionId` in a retry | Not asked, correct |

It also found a gap the list above missed: what happens when the same `transactionId` comes with another amount.
This is one run. The answers change from run to run, so one run is not a proof.

## Result: second run, the answer as JSON, 21 Dec 2026

10 questions, about $0.04. Same docs, same rules, but a different list:

| Expected | Result |
|---|---|
| How many retries | Not asked |
| Pause between retries | Not asked: it asked how long a retry stays valid |
| Real secret key | Asked |
| Same `transactionId` in a retry | Not asked, correct |

1 of 3 this time, so one good run says little. The next step is to run the check several times.
