import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { htmlToText } from '../src/onboarding/html-to-text.ts';
import { readDocs } from '../src/onboarding/read-docs.ts';

const newFolder = () => mkdtempSync(join(tmpdir(), 'operator-'));

test('reads all the docs in the folder, each with its file name', () => {
  const folder = newFolder();
  writeFileSync(join(folder, 'errors.txt'), 'code 5');
  writeFileSync(join(folder, 'api.md'), 'POST /bet');
  assert.deepEqual(readDocs(folder), [
    { type: 'text', text: '# File: api.md\n\nPOST /bet' },
    { type: 'text', text: '# File: errors.txt\n\ncode 5' },
  ]);
});

test('a PDF goes to Claude as it is', () => {
  const folder = newFolder();
  writeFileSync(join(folder, 'API.PDF'), 'pdf bytes');
  assert.deepEqual(readDocs(folder), [
    { type: 'text', text: '# File: API.PDF' },
    { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: Buffer.from('pdf bytes').toString('base64') } },
  ]);
});

test('a web page loses its menu, styles and scripts, but keeps the table', () => {
  const page = `<html><head><title>Docs</title><style>td { color: red }</style></head><body>
    <nav><a href="/">Home</a></nav><h1>Errors</h1><script>track("visit")</script>
    <table><tr><th>Code</th><th>Meaning</th></tr><tr><td>7</td><td>balance &lt; bet</td></tr></table></body></html>`;
  assert.equal(htmlToText(page), 'Errors\n\nCode | Meaning |\n7 | balance < bet |');
});

test('a web page without text is an error: some pages load their text later', () => {
  const folder = newFolder();
  writeFileSync(join(folder, 'docs.html'), '<html><body><div id="root"></div><script>load()</script></body></html>');
  assert.throws(() => readDocs(folder), /save it as PDF/);
});

test('skips our own reports, so old questions are not read as docs', () => {
  const folder = newFolder();
  writeFileSync(join(folder, 'api.md'), 'POST /bet');
  writeFileSync(join(folder, 'questions-2026-12-26-10-30.csv'), 'old question');
  assert.equal(readDocs(folder).length, 1);
});

test('a folder without docs is an error, not an empty request to Claude', () => {
  assert.throws(() => readDocs(newFolder()), /No docs in/);
});

test('the example of operator B is read from both its files', () => {
  const docs = readDocs('operators/operator-b');
  assert.deepEqual(docs.map((block) => block.type), ['text', 'document', 'text']);
  assert.match(readFileSync('operators/operator-b/error-codes.pdf', 'latin1'), /^%PDF/);
});
