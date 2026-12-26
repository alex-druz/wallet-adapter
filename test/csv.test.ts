import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toCsv } from '../src/onboarding/csv.ts';

test('one line per row, every cell in quotes', () => {
  assert.equal(toCsv([['docs', 'result'], ['noisy.md', 'asked']]), '"docs","result"\n"noisy.md","asked"\n');
});

test('commas and quotes inside a cell stay inside the cell', () => {
  assert.equal(toCsv([['5 seconds, or 10?', 'error "declined"']]), '"5 seconds, or 10?","error ""declined"""\n');
});
