import { test } from 'node:test';
import assert from 'node:assert/strict';
import Anthropic from '@anthropic-ai/sdk';
import { countAsked, scoreQuestions } from '../src/onboarding/score-questions.ts';

// A fake Claude that always gives the same scores: no API key, no cost.
function fakeClaude(scores: object) {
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
        content: [{ type: 'text', text: JSON.stringify(scores) }],
        stop_reason: 'end_turn',
        stop_sequence: null,
        usage: { input_tokens: 12, output_tokens: 34 },
      });
    },
  });
  return { client, requests };
}

const yes = { why: 'Question 1 asks for it.', result: 'asked' };
const no = { why: 'Nobody asks for it.', result: 'not asked' };

test('sends the lists and returns one score per expected question', async () => {
  const { client, requests } = fakeClaude({ mustAsk: [yes, no], mustNotAsk: [no] });
  const expected = { mustAsk: ['How many retries?', 'What does code 5 mean?'], mustNotAsk: ['Which currency?'] };
  const answer = await scoreQuestions(client, ['How many retries?'], expected);
  assert.deepEqual(answer.mustAsk, [yes, no]);
  assert.deepEqual(answer.mustNotAsk, [no]);
  assert.deepEqual(JSON.parse(requests[0].messages[0].content), { asked: ['How many retries?'], ...expected });
});

test('a missing score is an error: we never guess which question it belongs to', async () => {
  const oneOfTwo = fakeClaude({ mustAsk: [yes], mustNotAsk: [] });
  await assert.rejects(scoreQuestions(oneOfTwo.client, ['a'], { mustAsk: ['b', 'c'], mustNotAsk: [] }), /missing/);
  const noneOfOne = fakeClaude({ mustAsk: [], mustNotAsk: [] });
  await assert.rejects(scoreQuestions(noneOfOne.client, ['a'], { mustAsk: [], mustNotAsk: ['b'] }), /missing/);
});

test('counts only the questions that were clearly asked', () => {
  assert.equal(countAsked(['asked', 'partly', 'not asked', 'asked']), 2);
  assert.equal(countAsked(['partly', 'not asked']), 0);
  assert.equal(countAsked([]), 0);
});
