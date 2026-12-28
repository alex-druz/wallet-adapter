import type Anthropic from '@anthropic-ai/sdk';
import { findQuestions } from './find-questions.ts';
import { countAsked, scoreQuestions } from './score-questions.ts';
import type { Expected } from './score-questions.ts';

// One new run on one test document: Claude asks its questions, then a second request scores them.
export async function evalDocs(client: Anthropic, docs: string, expected: Expected) {
  const asked = await findQuestions(client, docs);
  const questions = asked.questions.map((item) => item.question);
  const scores = await scoreQuestions(client, questions, expected);

  // Rows for the report: first the scores, then everything Claude asked, so a person can check the scores.
  const rows: string[][] = [];
  expected.mustAsk.forEach((question, i) => {
    rows.push(['must ask', question, scores.mustAsk[i]!.result, scores.mustAsk[i]!.why]);
  });
  expected.mustNotAsk.forEach((question, i) => {
    rows.push(['must not ask', question, scores.mustNotAsk[i]!.result, scores.mustNotAsk[i]!.why]);
  });
  for (const question of questions) {
    rows.push(['Claude asked', question, 'not scored', '']);
  }

  const inputTokens = asked.inputTokens + scores.inputTokens;
  const outputTokens = asked.outputTokens + scores.outputTokens;
  return {
    rows,
    found: countAsked(scores.mustAsk.map((score) => score.result)),
    notNeeded: countAsked(scores.mustNotAsk.map((score) => score.result)),
    // Claude Opus 5.5: $4 per million input tokens, $20 per million output tokens
    dollars: (inputTokens * 4 + outputTokens * 20) / 1_000_000,
  };
}
