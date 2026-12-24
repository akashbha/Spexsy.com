import { mkdirSync, readdirSync, rmSync, copyFileSync } from 'node:fs';
import path from 'node:path';

const sourceDir = path.resolve('db/migrations');
const targetDir = path.resolve('supabase/migrations');

rmSync(targetDir, { recursive: true, force: true });
mkdirSync(targetDir, { recursive: true });

const files = readdirSync(sourceDir)
  .filter((f) => /^\d{3}_.*\.sql$/.test(f))
  .sort();

for (const file of files) {
  const seq = file.slice(0, 3);
  const rest = file.slice(4);
  const stagedName = `20260101000${seq}_${rest}`;
  copyFileSync(path.join(sourceDir, file), path.join(targetDir, stagedName));
}

console.log(`Staged ${files.length} authoritative migrations from db/migrations/ -> supabase/migrations/`);
