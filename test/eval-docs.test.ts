import { test } from 'node:test';
import assert from 'node:assert/strict';
import Anthropic from '@anthropic-ai/sdk';
import { evalDocs } from '../src/onboarding/eval-docs.ts';

test('scores the new questions and puts them into the report', async () => {
  const expected = { mustAsk: ['How many retries?', 'What does code 5 mean?'], mustNotAsk: ['Which currency?'] };
  // A fake Claude: the first answer is the list of questions, the second one is the scores.
  const answers = [
    { questions: [{ topic: 'errors', question: 'What is code 5?', risk: 'We could retry a final error.' }] },
    {
      mustAsk: {
        q1: { why: 'Nobody asks for it.', result: 'not asked' },
        q2: { why: 'Question 1.', result: 'asked' },
      },
      mustNotAsk: { q1: { why: 'Nobody asks for it.', result: 'not asked' } },
    },
  ];
  const requests: any[] = [];
  const client = new Anthropic({
    apiKey: 'test-key',
    maxRetries: 0,
    fetch: async (_url, init) => {
      requests.push(JSON.parse(String(init?.body)));
      return Response.json({
        id: 'msg_test',
        type: 'message',
        role: 'assistant',
        model: 'claude-opus-5-5',
        content: [{ type: 'text', text: JSON.stringify(answers[requests.length - 1]) }],
        stop_reason: 'end_turn',
        stop_sequence: null,
        usage: { input_tokens: 1000, output_tokens: 100 },
      });
    },
  });

  const result = await evalDocs(client, 'The docs', expected);

  // The second request gets the questions from the first answer, not old ones.
  assert.deepEqual(JSON.parse(requests[1].messages[0].content).asked, ['What is code 5?']);
  assert.equal(result.found, 1);
  assert.equal(result.notNeeded, 0);
  assert.equal(result.dollars, 0.012); // 2000 tokens in, 200 out
  assert.deepEqual(result.rows, [
    ['must ask', 'How many retries?', 'not asked', 'Nobody asks for it.'],
    ['must ask', 'What does code 5 mean?', 'asked', 'Question 1.'],
    ['must not ask', 'Which currency?', 'not asked', 'Nobody asks for it.'],
    ['Claude asked', 'What is code 5?', 'not scored', ''],
  ]);
});
