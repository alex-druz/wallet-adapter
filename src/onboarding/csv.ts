// Turns rows into CSV text that Excel, Numbers and Google Sheets can open.
export function toCsv(rows: string[][]): string {
  return rows.map((row) => row.map(quote).join(',') + '\n').join('');
}

// Every cell goes in quotes, so commas and line breaks inside a question don't break the table.
function quote(cell: string): string {
  return `"${cell.replaceAll('"', '""')}"`;
}
