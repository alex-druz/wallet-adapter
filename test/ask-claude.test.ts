import { after, before, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import Anthropic from '@anthropic-ai/sdk';
import { askClaude } from '../src/onboarding/ask-claude.ts';

// A fake Claude on localhost: the tests need no API key and cost nothing.
let received: any;
let content: object[];

const server = createServer(async (request, response) => {
  let body = '';
  for await (const chunk of request) body += chunk;
  received = JSON.parse(body);
  response.setHeader('Content-Type', 'application/json');
  response.end(JSON.stringify({
    id: 'msg_test',
    type: 'message',
    role: 'assistant',
    model: received.model,
    content,
    stop_reason: 'end_turn',
    stop_sequence: null,
    usage: { input_tokens: 12, output_tokens: 34 },
  }));
});

let client: Anthropic;

before(async () => {
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  client = new Anthropic({ apiKey: 'test-key', baseURL: `http://127.0.0.1:${port}`, maxRetries: 0 });
});

after(() => {
  server.closeAllConnections();
  server.close();
});

beforeEach(() => {
  content = [{ type: 'text', text: 'Hello' }];
});

test('sends the question to Claude', async () => {
  await askClaude(client, 'Be brief','What is a wallet?');
  assert.deepEqual(received.messages, [{ role: 'user', content: 'What is a wallet?' }]);
});

test('sends the instructions separately from the question', async () => {
  await askClaude(client, 'Be brief', 'What is a wallet?');
  assert.equal(received.system, 'Be brief');
});

test('returns the text and the number of tokens', async () => {
  const answer = await askClaude(client, 'Be brief','Hi');
  assert.deepEqual(answer, { text: 'Hello', inputTokens: 12, outputTokens: 34 });
});

test('joins the text blocks and skips the others', async () => {
  content = [
    { type: 'thinking', thinking: '', signature: 'test' },
    { type: 'text', text: 'One, ' },
    { type: 'text', text: 'two' },
  ];
  const answer = await askClaude(client, 'Be brief','Count');
  assert.equal(answer.text, 'One, two');
});
