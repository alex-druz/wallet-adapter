import type Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { z } from 'zod';
import { SCORE_QUESTIONS } from './instructions.ts';

const Score = z.object({
  why: z.string(),
  result: z.enum(['asked', 'partly', 'not asked']),
});

const ScoreList = z.object({
  mustAsk: z.array(Score),
  mustNotAsk: z.array(Score.extend({ result: z.enum(['asked', 'not asked']) })),
});

export type Result = z.infer<typeof Score>['result'];

export interface Expected {
  mustAsk: string[];
  mustNotAsk: string[];
}

// Asks Claude which of the expected questions are in the list of asked questions.
export async function scoreQuestions(client: Anthropic, asked: string[], { mustAsk, mustNotAsk }: Expected) {
  const response = await client.messages.parse({
    model: 'claude-opus-5-5',
    max_tokens: 16000,
    system: SCORE_QUESTIONS,
    messages: [{ role: 'user', content: JSON.stringify({ asked, mustAsk, mustNotAsk }, null, 2) }],
    output_config: { format: zodOutputFormat(ScoreList) },
  });

  const scores = response.parsed_output;
  if (scores?.mustAsk.length !== mustAsk.length || scores.mustNotAsk.length !== mustNotAsk.length) {
    throw new Error(`Some scores are missing, stop reason: ${response.stop_reason}`);
  }

  return {
    mustAsk: scores.mustAsk,
    mustNotAsk: scores.mustNotAsk,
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
