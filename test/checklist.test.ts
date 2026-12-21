import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addChecklist, CHECKLIST } from '../src/onboarding/checklist.ts';

const fromClaude = { topic: 'retries', question: 'How long is the pause between retries?', risk: 'We could be blocked.' };

test('the questions from Claude come first, then the whole checklist', () => {
  assert.deepEqual(addChecklist([fromClaude]), [fromClaude, ...CHECKLIST]);
});

test('the checklist is there even if Claude found nothing', () => {
  assert.deepEqual(addChecklist([]), CHECKLIST);
});

test('every checklist item has a question and a risk', () => {
  for (const item of CHECKLIST) {
    assert.ok(item.question.endsWith('?'), item.question);
    assert.ok(item.risk.length > 10, `no risk for: ${item.question}`);
  }
});
