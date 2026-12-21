import type Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { z } from 'zod';
import { FIND_QUESTIONS } from './instructions.ts';

const OperatorQuestion = z.object({
  topic: z.enum(['money', 'retries', 'security', 'errors', 'rounds', 'other']),
  question: z.string(),
  risk: z.string(),
});

const QuestionList = z.object({
  questions: z.array(OperatorQuestion),
});

export async function findQuestions(client: Anthropic, docs: string) {
  const response = await client.messages.parse({
    model: 'claude-opus-5-5',
    max_tokens: 16000,
    system: FIND_QUESTIONS,
    messages: [{ role: 'user', content: `<documentation>\n${docs}\n</documentation>` }],
    output_config: { format: zodOutputFormat(QuestionList) },
  });

  if (!response.parsed_output) {
    throw new Error(`Claude did not fill in the form, stop reason: ${response.stop_reason}`);
  }

  return {
    questions: response.parsed_output.questions,
    inputTokens: response.usage.input_tokens,
    outputTokens: response.usage.output_tokens,
  };
}
