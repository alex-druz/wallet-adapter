import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const TEXT_FILES = /\.(md|txt)$/i;

// Reads all the docs in an operator's folder as one text. Every file starts with its name.
export function readDocs(folder: string): string {
  const files = readdirSync(folder).filter((name) => TEXT_FILES.test(name)).sort();
  if (files.length === 0) {
    throw new Error(`No .md or .txt files in ${folder}`);
  }
  return files.map((name) => `# File: ${name}\n\n${readFileSync(join(folder, name), 'utf8')}`).join('\n\n');
}
