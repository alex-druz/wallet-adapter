import { test } from 'node:test';
import assert from 'node:assert/strict';
import Anthropic from '@anthropic-ai/sdk';
import { CHECKLIST } from '../src/onboarding/checklist.ts';
import { findQuestions } from '../src/onboarding/find-questions.ts';

// A fake Claude that always gives the same answer: no API key, no cost.
function fakeClaude(text: string, stopReason = 'end_turn') {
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
        content: text === '' ? [] : [{ type: 'text', text }],
        stop_reason: stopReason,
        stop_sequence: null,
        usage: { input_tokens: 12, output_tokens: 34 },
      });
    },
  });
  return { client, requests };
}

const pause = { topic: 'retries', question: 'How long is the pause between retries?', risk: 'We could be blocked.' };
const secret = { topic: 'security', question: 'How do we get the real secret?', risk: 'We cannot go live.' };

test('returns the questions as a list the code can read', async () => {
  const { client } = fakeClaude(JSON.stringify({ questions: [pause, secret] }));
  const answer = await findQuestions(client, 'docs');
  assert.deepEqual(answer, { questions: [pause, secret], inputTokens: 12, outputTokens: 34 });
});

test('sends the documentation and the form to fill in', async () => {
  const { client, requests } = fakeClaude(JSON.stringify({ questions: [] }));
  await findQuestions(client, 'POST /wallet/bet');
  assert.equal(requests[0].messages[0].content[1].text, 'POST /wallet/bet');
  const form = requests[0].output_config.format;
  assert.equal(form.type, 'json_schema');
  assert.deepEqual(form.schema.properties.questions.items.required, ['topic', 'question', 'risk']);
});

test('tells Claude the checklist, so it does not repeat those questions', async () => {
  const { client, requests } = fakeClaude(JSON.stringify({ questions: [] }));
  await findQuestions(client, 'docs');
  for (const item of CHECKLIST) {
    assert.ok(requests[0].system.includes(item.question), item.question);
  }
});

test('an answer cut off in the middle is an error, not half a list', async () => {
  const { client } = fakeClaude('{"questions": [{"topic": "mon', 'max_tokens');
  await assert.rejects(findQuestions(client, 'docs'));
});

test('no answer at all is an error, not an empty list', async () => {
  const { client } = fakeClaude('', 'refusal');
  await assert.rejects(findQuestions(client, 'docs'), /refusal/);
});
