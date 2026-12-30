// Writes the undelivered wins from queue.db to a CSV file for the support team: npm run export-wins
import { mkdirSync, writeFileSync } from 'node:fs';
import { listWins, openWinQueue, winsToCsv } from './win-queue.ts';

const db = openWinQueue('queue.db');
const count = listWins(db).length;

if (count === 0) {
  console.log('The queue is empty, nothing to export');
} else {
  const time = new Date().toISOString().slice(0, 19).replaceAll(/[T:]/g, '-');
  const file = `reports/undelivered-wins-${time}.csv`;
  mkdirSync('reports', { recursive: true });
  writeFileSync(file, winsToCsv(db));
  console.log(`Wins in the queue: ${count}`);
  console.log(`Saved: ${file}`);
}
db.close();
