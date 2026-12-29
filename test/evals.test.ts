import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

// Checks the broken docs themselves: if a gap is not really there, the evals measure nothing.
const evals = new URL('../evals/', import.meta.url);
const read = (name: string) => readFileSync(new URL(`docs/${name}`, evals), 'utf8');
const expected: { docs: string; mustAsk: string[]; mustNotAsk: string[] }[] = JSON.parse(
  readFileSync(new URL('expected.json', evals), 'utf8'),
);

test('every docs file has its expected answers', () => {
  assert.deepEqual(expected.map((item) => item.docs).sort(), readdirSync(new URL('docs/', evals)).sort());
  for (const item of expected) {
    assert.ok(item.mustAsk.length > 0 && item.mustNotAsk.length > 0, item.docs);
  }
});

test('missing.md really misses the three facts, complete.md has them', () => {
  for (const fact of [/5 minutes/, /Transaction not found/, /Refund twice/]) {
    assert.match(read('complete.md'), fact);
    assert.doesNotMatch(read('missing.md'), fact);
  }
});

test('contradictory.md gives two amounts and two timeouts', () => {
  for (const fact of [/`2\.50`/, /"amount": 250 /, /\*\*5 seconds\*\*/, /\*\*10 seconds\*\*/]) {
    assert.match(read('contradictory.md'), fact);
  }
});

test('noisy.md keeps every line of complete.md', () => {
  const noisy = read('noisy.md').split('\n');
  for (const line of read('complete.md').split('\n')) {
    assert.ok(noisy.includes(line), line);
  }
});

test('retries.md says how many times to retry and how long to wait, complete.md does not', () => {
  for (const fact of [/up to 5 times/, /10 seconds between/]) {
    assert.match(read('retries.md'), fact);
    assert.doesNotMatch(read('complete.md'), fact);
  }
});

test('every saved run has a score by hand for each expected question', () => {
  for (const file of readdirSync(new URL('runs/', evals))) {
    const run = JSON.parse(readFileSync(new URL(`runs/${file}`, evals), 'utf8'));
    const item = expected.find((candidate) => candidate.docs === run.docs);
    assert.equal(run.byHand.mustAsk.length, item?.mustAsk.length, file);
    assert.equal(run.byHand.mustNotAsk.length, item?.mustNotAsk.length, file);
  }
});
