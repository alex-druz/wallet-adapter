// Reads the docs in operators/<name> and saves the questions for that operator as a CSV file next to them:
// npm run questions operator-a
import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import Anthropic from '@anthropic-ai/sdk';
import { addChecklist } from './checklist.ts';
import { toCsv } from '../csv.ts';
import { findQuestions } from './find-questions.ts';
import { readDocs } from './read-docs.ts';

const name = process.argv[2];
const folder = join('operators', name ?? '');
if (!name || !existsSync(folder)) {
  console.error('Put the docs into operators/<name> and run: npm run questions <name>');
  process.exit(1);
}

const docs = readDocs(folder);
console.log(`Reading the docs in ${folder}, this takes up to a minute...`);
const answer = await findQuestions(new Anthropic(), docs);
const questions = addChecklist(answer.questions);

// The last two columns are for people: decide before the call, write the answer after it.
const rows = [['#', 'topic', 'question', 'risk', 'ask? (yes/no)', "operator's answer"]];
for (const { topic, question, risk } of questions) {
  rows.push([String(rows.length), topic, question, risk, '', '']);
}

// A new file every time, so the notes in an older one are never overwritten.
const time = new Date().toLocaleString('sv-SE').slice(0, 16).replace(/[ :]/g, '-'); // e.g. 2026-12-26-10-30
const file = join(folder, `questions-${time}.csv`);
writeFileSync(file, toCsv(rows));

// Claude Opus 5.5: $4 per million input tokens, $20 per million output tokens
const dollars = (answer.inputTokens * 4 + answer.outputTokens * 20) / 1_000_000;
console.log(`${answer.questions.length} questions from the docs + ${questions.length - answer.questions.length} from the checklist`);
console.log(`Saved: ${file}, about $${dollars.toFixed(4)}`);
