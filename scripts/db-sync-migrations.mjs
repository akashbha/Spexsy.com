import { mkdirSync, readdirSync, rmSync, copyFileSync } from 'node:fs';
import path from 'node:path';

const sourceDir = path.resolve('db/migrations');
const targetDir = path.resolve('supabase/migrations');

rmSync(targetDir, { recursive: true, force: true });
mkdirSync(targetDir, { recursive: true });

const files = readdirSync(sourceDir)
  .filter((f) => /^\d{3}_.*\.sql$/.test(f))
  .sort();

const HISTORICAL_TIMESTAMPS = {
  '028': '20261231114445',
  '029': '20261231114536',
  '030': '20261231114708',
  '031': '20261231114904',
  '032': '20270101000032',
  '033': '20270101000033',
};

for (const file of files) {
  const seq = file.slice(0, 3);
  const rest = file.slice(4);
  const prefix = HISTORICAL_TIMESTAMPS[seq] ?? (Number(seq) >= 34 ? `20270101000${seq}` : `20260101000${seq}`);
  const stagedName = `${prefix}_${rest}`;
  copyFileSync(path.join(sourceDir, file), path.join(targetDir, stagedName));
}

console.log(`Staged ${files.length} authoritative migrations from db/migrations/ -> supabase/migrations/`);
