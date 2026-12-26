import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readDocs } from '../src/onboarding/read-docs.ts';

const newFolder = () => mkdtempSync(join(tmpdir(), 'operator-'));

test('reads all the docs in the folder, each with its file name', () => {
  const folder = newFolder();
  writeFileSync(join(folder, 'errors.txt'), 'code 5');
  writeFileSync(join(folder, 'api.md'), 'POST /bet');
  assert.equal(readDocs(folder), '# File: api.md\n\nPOST /bet\n\n# File: errors.txt\n\ncode 5');
});

test('skips our own reports, so old questions are not read as docs', () => {
  const folder = newFolder();
  writeFileSync(join(folder, 'api.md'), 'POST /bet');
  writeFileSync(join(folder, 'questions-2026-12-26-10-30.csv'), 'old question');
  assert.doesNotMatch(readDocs(folder), /old question/);
});

test('a folder without docs is an error, not an empty request to Claude', () => {
  assert.throws(() => readDocs(newFolder()), /No .md or .txt files/);
});
