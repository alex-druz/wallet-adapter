# Results on the test docs

## New runs, scored by Claude

`npm run evals` with the current rules (one question per item, at most 15). Three runs on each document: run 1 on
27 Dec 2026, runs 2 and 3 on 28 Dec 2026. One run on all four documents costs about $0.22.

| Docs | Run 1 | Run 2 | Run 3 |
|---|---|---|---|
| `complete.md` | 2 of 3, 1 partly | 2 of 3, 1 partly | 2 of 3, 1 partly |
| `missing.md` | 3 of 3 | 3 of 3 | 3 of 3 |
| `contradictory.md` | 2 of 2 | 2 of 2 | 2 of 2 |
| `noisy.md` | 2 of 3, 1 partly | 1 of 3, 2 missed | 2 of 3, 1 partly |
| **Total** | **9 of 11** | **8 of 11** | **9 of 11** |

It never asked anything from the "must not ask" list.

7 of the 11 expected questions were asked in every run. The other 4 are the same two topics in two documents:

| Expected question | Docs | Run 1 | Run 2 | Run 3 |
|---|---|---|---|---|
| How many times may we retry? | `complete.md` | partly | asked | partly |
| How long to wait between retries? | `complete.md` | asked | partly | asked |
| How many times may we retry? | `noisy.md` | partly | not asked | asked |
| How long to wait between retries? | `noisy.md` | asked | not asked | partly |

In no run did it ask for both the number and the pause: it asks "how long and how often" or "how many times and for how
long".

### After a rule about retries

On 28 Dec 2026 the instructions got one more rule: always check that the docs say how many times we may retry and how
long to wait, and ask about each one that is missing. Two runs on each document after that:

| Docs | Runs 1 to 3, before | Runs 4 and 5, after |
|---|---|---|
| `complete.md` | 2, 2, 2 of 3 | 3, 3 of 3 |
| `missing.md` | 3, 3, 3 of 3 | 3, 3 of 3 |
| `contradictory.md` | 2, 2, 2 of 2 | 2, 2 of 2 |
| `noisy.md` | 2, 1, 2 of 3 | 3, 3 of 3 |
| **Total** | **9, 8, 9 of 11** | **11, 11 of 11** |

It still asked nothing from the "must not ask" list.

`retries.md`, added on 29 Dec 2026, says both: up to 5 tries, 10 seconds between them. In one run (run 5) it asked for
the secret key, 1 of 1, and didn't ask how many times to retry, how long to wait or whether the `transactionId` stays the
same. It read the rule and went further: what should happen with a bet, and with a win, after 5 tries with no answer?

In run 5 the first scoring of `noisy.md` stopped with an error: the number of scores didn't match the number of
questions. The scores were a plain list then. Now every question has a name, and a score under each name is required.
`noisy.md` and `retries.md` were scored after this change.

All five runs, with every question, are in [`example-report.csv`](example-report.csv).

## First runs, scored by hand

Claude Opus 5.5 with the first version of the rules, scored by hand against
[`expected.json`](expected.json). Each row is one run, and the answers change from run to run.

| Docs | Date | Must ask: found | Must not ask: asked | Cost |
|---|---|---|---|---|
| `missing.md` | 21 Dec 2026 | 3 of 3 | 0 of 1 | $0.04 |
| `contradictory.md` | 21 Dec 2026 | 2 of 2 | 0 of 1 | $0.04 |
| `noisy.md` | 21 Dec 2026 | 1 of 3, 2 partly | 0 of 2 | not noted |

`noisy.md`: it asked for a "retry schedule" in general, which covers the number of retries and the pause only partly.
Nothing about the added marketing, reports or loyalty sections.

First impression, to be checked with more runs: a gap that leaves a trace in the text (an unexplained code, two
different numbers) is found, and a topic the docs never mention is easier to miss.

## Scoring with Claude

[`examples/score-runs.ts`](../examples/score-runs.ts) gives the saved runs in [`runs`](runs) to a second Claude
request, which scores them by the rules in [`instructions.ts`](../src/onboarding/instructions.ts). On 26 Dec 2026 it
agreed with the scores given by hand in **15 of 16**, and in **14 of 16** when it was run again, for about $0.04 each.
All the differences are one judgement call: does a question about the "retry schedule" ask for
the number of retries and the pause between them?

The rules were written with these four runs in view, so scores on new runs still need a person who checks them.
