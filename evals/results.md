# Results on the test docs

Claude Opus 5.5, scored by hand against [`expected.json`](expected.json). Each row is one run, and the answers
change from run to run.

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
The second run is saved in [`example-report.csv`](example-report.csv). All the differences are one judgement call: does
a question about the "retry schedule" ask for the number of retries and the pause between them?

The rules were written with these four runs in view, so the real check is on new ones.
