import type Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { z } from 'zod';
import { SCORE_QUESTIONS } from './instructions.ts';

const Score = z.object({
  why: z.string(),
  result: z.enum(['asked', 'partly', 'not asked']),
});

const NotNeededScore = Score.extend({ result: z.enum(['asked', 'not asked']) });

export type Result = z.infer<typeof Score>['result'];

export interface Expected {
  mustAsk: string[];
  mustNotAsk: string[];
}

// Gives every question its own name: ['a', 'b'] -> { q1: 'a', q2: 'b' }
function numbered<T>(items: T[]): Record<string, T> {
  return Object.fromEntries(items.map((item, i) => [`q${i + 1}`, item]));
}

// Asks Claude which of the expected questions are in the list of asked questions.
export async function scoreQuestions(client: Anthropic, asked: string[], { mustAsk, mustNotAsk }: Expected) {
  // The answer must have a score under every name. A plain list once came back with a score missing.
  const ScoreList = z.object({
    mustAsk: z.object(numbered(mustAsk.map(() => Score))),
    mustNotAsk: z.object(numbered(mustNotAsk.map(() => NotNeededScore))),
  });
  const lists = { asked, mustAsk: numbered(mustAsk), mustNotAsk: numbered(mustNotAsk) };

  const response = await client.messages.parse({
    model: 'claude-opus-5-5',
    max_tokens: 16000,
    system: SCORE_QUESTIONS,
    messages: [{ role: 'user', content: JSON.stringify(lists, null, 2) }],
    output_config: { format: zodOutputFormat(ScoreList) },
  });

  const scores = response.parsed_output;
  if (!scores) {
    throw new Error(`No scores in the answer, stop reason: ${response.stop_reason}`);
  }

  return {
    mustAsk: mustAsk.map((_, i) => scores.mustAsk[`q${i + 1}`]!),
    mustNotAsk: mustNotAsk.map((_, i) => scores.mustNotAsk[`q${i + 1}`]!),
    inputTokens: response.usage.input_tokens,
    outputTokens: response.usage.output_tokens,
  };
}

// How many of the expected questions were clearly asked. "partly" doesn't count.
export function countAsked(results: Result[]): number {
  let count = 0;
  for (const result of results) {
    if (result === 'asked') {
      count = count + 1;
    }
  }
  return count;
}
