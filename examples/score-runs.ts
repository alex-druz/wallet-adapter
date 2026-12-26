// Scores the saved runs in evals/runs with Claude and compares the scores with the ones given by hand.
// Prints a summary and saves the full table as a CSV file in reports/:
// node --env-file=$HOME/.wallet-adapter.env examples/score-runs.ts
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import Anthropic from '@anthropic-ai/sdk';
import { toCsv } from '../src/onboarding/csv.ts';
import { countAsked, scoreQuestions } from '../src/onboarding/score-questions.ts';
import type { Result } from '../src/onboarding/score-questions.ts';

const evals = new URL('../evals/', import.meta.url);
const expectedList = JSON.parse(readFileSync(new URL('expected.json', evals), 'utf8'));
const client = new Anthropic();
const rows = [['docs', 'list', 'expected question', 'by hand', 'Claude', 'same', 'why']];
let same = 0;
let total = 0;
let dollars = 0;

for (const file of readdirSync(new URL('runs/', evals))) {
  const run = JSON.parse(readFileSync(new URL(`runs/${file}`, evals), 'utf8'));
  const expected = expectedList.find((item: { docs: string }) => item.docs === run.docs);
  const questions: string[] = [...expected.mustAsk, ...expected.mustNotAsk];
  const byHand: Result[] = [...run.byHand.mustAsk, ...run.byHand.mustNotAsk];

  const answer = await scoreQuestions(client, run.questions, expected);
  const byClaude = [...answer.mustAsk, ...answer.mustNotAsk];
  // Claude Opus 5.5: $4 per million input tokens, $20 per million output tokens
  dollars += (answer.inputTokens * 4 + answer.outputTokens * 20) / 1_000_000;

  const found = countAsked(answer.mustAsk.map((score) => score.result));
  const extra = countAsked(answer.mustNotAsk.map((score) => score.result));
  console.log(`${run.docs}: found ${found} of ${expected.mustAsk.length}, not needed: ${extra}`);

  questions.forEach((question, i) => {
    const score = byClaude[i]!;
    const agree = byHand[i] === score.result;
    total += 1;
    if (agree) same += 1;
    const list = i < expected.mustAsk.length ? 'must ask' : 'must not ask';
    rows.push([run.docs, list, question, byHand[i]!, score.result, agree ? 'yes' : 'NO', score.why]);
  });
}

console.log(`\nClaude agrees with the scores given by hand in ${same} of ${total}, about $${dollars.toFixed(4)}`);

const reports = new URL('../reports/', import.meta.url);
const time = new Date().toLocaleString('sv-SE').slice(0, 16).replace(/[ :]/g, '-'); // e.g. 2026-12-26-10-30
const report = new URL(`scores-${time}.csv`, reports);
mkdirSync(reports, { recursive: true });
writeFileSync(report, toCsv(rows));
console.log(`Full table: reports/scores-${time}.csv`);
