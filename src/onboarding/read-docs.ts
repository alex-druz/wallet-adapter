import { readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';
import type Anthropic from '@anthropic-ai/sdk';
import { htmlToText } from './html-to-text.ts';

const FORMATS = ['.md', '.txt', '.html', '.htm', '.pdf'];
const MAX_PDF_BYTES = 20_000_000; // the API takes requests up to 32 MB, and a PDF grows by a third on the way

// Reads all the docs in an operator's folder, ready to send to Claude. Every file starts with its name.
export function readDocs(folder: string): Anthropic.ContentBlockParam[] {
  const files = readdirSync(folder)
    .filter((name) => FORMATS.includes(extname(name).toLowerCase()))
    .sort();
  if (files.length === 0) {
    throw new Error(`No docs in ${folder}. Formats: ${FORMATS.join(', ')}`);
  }
  return files.flatMap((name) => readFile(join(folder, name), name));
}

function readFile(path: string, name: string): Anthropic.ContentBlockParam[] {
  const format = extname(name).toLowerCase();

  // Claude reads a PDF itself, with its tables and pictures.
  if (format === '.pdf') {
    if (statSync(path).size > MAX_PDF_BYTES) {
      throw new Error(`${name} is too big, split it into parts under 20 MB`);
    }
    return [
      { type: 'text', text: `# File: ${name}` },
      { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: readFileSync(path, 'base64') } },
    ];
  }

  let text = readFileSync(path, 'utf8');
  if (format === '.html' || format === '.htm') {
    text = htmlToText(text);
  }
  if (text.trim() === '') {
    throw new Error(`There is no text in ${name}. If it is a web page, open it in a browser and save it as PDF`);
  }
  return [{ type: 'text', text: `# File: ${name}\n\n${text}` }];
}
