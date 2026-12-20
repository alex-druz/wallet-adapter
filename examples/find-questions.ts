// Reads an operator's API docs and lists what to ask the operator:
// node --env-file=$HOME/.wallet-adapter.env examples/find-questions.ts ../igaming-wallet-mock/docs/api.md
import { readFileSync } from 'node:fs';
import Anthropic from '@anthropic-ai/sdk';
import { askClaude } from '../src/onboarding/ask-claude.ts';
import { FIND_QUESTIONS } from '../src/onboarding/instructions.ts';

const path = process.argv[2] ?? '../igaming-wallet-mock/docs/api.md';
const docs = readFileSync(path, 'utf8');
const answer = await askClaude(new Anthropic(), FIND_QUESTIONS, `<documentation>\n${docs}\n</documentation>`);

// Claude Opus 5.5: $4 per million input tokens, $20 per million output tokens
const dollars = (answer.inputTokens * 4 + answer.outputTokens * 20) / 1_000_000;

console.log(answer.text);
console.log(`\n${answer.inputTokens} tokens in, ${answer.outputTokens} tokens out, about $${dollars.toFixed(4)}`);
