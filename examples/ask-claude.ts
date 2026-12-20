// Asks Claude one question. The API key lives outside the repo:
// node --env-file=$HOME/.wallet-adapter.env examples/ask-claude.ts "What is a seamless wallet?"
import Anthropic from '@anthropic-ai/sdk';
import { askClaude } from '../src/onboarding/ask-claude.ts';

const question = process.argv[2] ?? 'What is a seamless wallet in iGaming?';
const answer = await askClaude(new Anthropic(), 'Answer in two sentences.', question);

// Claude Opus 5.5: $4 per million input tokens, $20 per million output tokens
const dollars = (answer.inputTokens * 4 + answer.outputTokens * 20) / 1_000_000;

console.log(answer.text);
console.log(`\n${answer.inputTokens} tokens in, ${answer.outputTokens} tokens out, about $${dollars.toFixed(4)}`);
