import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const backupDir = path.resolve(process.cwd(), 'backups');
fs.mkdirSync(backupDir, { recursive: true });

const dbUrl = process.env.DATABASE_URL;
if (!dbUrl) {
  console.error('ERROR: DATABASE_URL must be set to perform database backup.');
  process.exit(1);
}

const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const outFile = path.join(backupDir, `quickora-backup-${stamp}.dump`);

console.log(`Starting custom PostgreSQL backup to ${outFile} ...`);
try {
  execFileSync('pg_dump', ['--format=custom', '--no-owner', '--file', outFile, dbUrl], {
    stdio: 'inherit',
  });
  console.log(`Backup written successfully: ${outFile}`);
} catch (err) {
  console.error(
    'pg_dump execution failed. Verify pg_dump client tools and DATABASE_URL accessibility.',
    err
  );
  process.exit(1);
}
