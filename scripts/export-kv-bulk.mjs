import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const dataDir = path.resolve(process.cwd(), 'data');
const outFile = path.resolve(process.cwd(), 'kv-bulk.json');

const entries = readdirSync(dataDir, { withFileTypes: true })
  .filter((entry) => entry.isFile() && entry.name.endsWith('.json'))
  .map((entry) => {
    const raw = readFileSync(path.join(dataDir, entry.name), 'utf8');
    const parsed = JSON.parse(raw);
    const id = parsed.id || entry.name.replace(/\.json$/, '');
    return {
      key: `lesson:${id}`,
      value: JSON.stringify(parsed),
    };
  });

writeFileSync(outFile, JSON.stringify(entries, null, 2), 'utf8');
console.log(`Exported ${entries.length} lessons to ${outFile}`);
