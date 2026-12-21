// Reads an operator's API docs and lists what to ask the operator:
// node --env-file=$HOME/.wallet-adapter.env examples/find-questions.ts ../igaming-wallet-mock/docs/api.md
import { readFileSync } from 'node:fs';
import Anthropic from '@anthropic-ai/sdk';
import { findQuestions } from '../src/onboarding/find-questions.ts';

const path = process.argv[2] ?? '../igaming-wallet-mock/docs/api.md';
const answer = await findQuestions(new Anthropic(), readFileSync(path, 'utf8'));

// Claude Opus 5.5: $4 per million input tokens, $20 per million output tokens
const dollars = (answer.inputTokens * 4 + answer.outputTokens * 20) / 1_000_000;

console.log(JSON.stringify(answer.questions, null, 2));
console.log(`\n${answer.questions.length} questions`);
console.log(`${answer.inputTokens} tokens in, ${answer.outputTokens} tokens out, about $${dollars.toFixed(4)}`);
