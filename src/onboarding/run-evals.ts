// Reads the test docs in evals/docs again, scores the new questions and saves a report in reports/:
// npm run evals      one run on each document
// npm run evals 3    three runs on each document
// npm run evals 1 noisy.md retries.md    one run on these two only
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import Anthropic from '@anthropic-ai/sdk';
import { toCsv } from '../csv.ts';
import { evalDocs } from './eval-docs.ts';
import type { Expected } from './score-questions.ts';

const runs = Number(process.argv[2] ?? 1);
if (!Number.isInteger(runs) || runs < 1 || runs > 5) {
  console.error('How many runs on each document? A number from 1 to 5: npm run evals 3');
  process.exit(1);
}

const all: (Expected & { docs: string })[] = JSON.parse(readFileSync('evals/expected.json', 'utf8'));
const names = process.argv.slice(3);
const unknown = names.filter((name) => !all.some((item) => item.docs === name));
if (unknown.length > 0) {
  console.error(`No such test docs: ${unknown.join(', ')}. There are: ${all.map((item) => item.docs).join(', ')}`);
  process.exit(1);
}
const expectedList = names.length > 0 ? all.filter((item) => names.includes(item.docs)) : all;

const time = new Date().toLocaleString('sv-SE').slice(0, 16).replace(/[ :]/g, '-'); // e.g. 2026-12-27-10-30
const report = `reports/evals-${time}.csv`;
mkdirSync('reports', { recursive: true });

const client = new Anthropic();
// The last column is for people: score it yourself and compare.
const rows = [['docs', 'run', 'list', 'question', 'score', 'why', 'by hand']];
let dollars = 0;
console.log('Claude reads the test docs again, this takes a few minutes...');

for (const expected of expectedList) {
  const docs = readFileSync(`evals/docs/${expected.docs}`, 'utf8');
  for (let run = 1; run <= runs; run++) {
    const result = await evalDocs(client, docs, expected);
    dollars += result.dollars;
    console.log(
      `${expected.docs}, run ${run}: found ${result.found} of ${expected.mustAsk.length}, not needed: ${result.notNeeded}`,
    );
    for (const row of result.rows) {
      rows.push([expected.docs, String(run), ...row, '']);
    }
    writeFileSync(report, toCsv(rows)); // after every run, so an error later doesn't lose the paid ones
  }
}

console.log(`\nSaved: ${report}, about $${dollars.toFixed(4)}`);
