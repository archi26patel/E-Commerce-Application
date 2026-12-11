import EmbeddedPostgres from 'embedded-postgres';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync, spawn } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { Client } from 'pg';

const mode = process.argv[2] ?? 'serve';
const port = Number(process.env.PG_LOCAL_PORT ?? 5432);
const user = process.env.PG_LOCAL_USER ?? 'postgres';
const password = process.env.PG_LOCAL_PASSWORD ?? 'postgres';
const dbName = process.env.PG_LOCAL_DB ?? 'quickora_dev';
const dataDir = process.env.PG_LOCAL_DATA_DIR ?? path.join(os.tmpdir(), 'quickora-pgdata');

const pgCtlPath = path.join(
  process.cwd(),
  'node_modules',
  '@embedded-postgres',
  'windows-x64',
  'native',
  'bin',
  'pg_ctl.exe'
);

async function isPortAccepting() {
  const client = new Client({
    host: '127.0.0.1',
    port,
    user,
    password,
    database: 'postgres',
    connectionTimeoutMillis: 1000,
  });
  try {
    await client.connect();
    await client.end();
    return true;
  } catch {
    return false;
  }
}

export async function stopClusterGracefully(pg) {
  if (fs.existsSync(pgCtlPath) && fs.existsSync(path.join(dataDir, 'postmaster.pid'))) {
    try {
      execFileSync(pgCtlPath, ['stop', '-D', dataDir, '-m', 'fast', '-w', '-t', '10'], {
        stdio: 'ignore',
      });
      return;
    } catch {
      // Fallback to EmbeddedPostgres stop
    }
  }
  await Promise.race([pg.stop(), new Promise((resolve) => setTimeout(resolve, 3000))]);
}

export async function startLocalPostgres() {
  const alreadyRunning = await isPortAccepting();
  if (alreadyRunning) {
    return { startedByUs: false, pg: null };
  }

  // Clear stale PID file if prior ungraceful exit left one while port is closed
  const pidFile = path.join(dataDir, 'postmaster.pid');
  if (fs.existsSync(pidFile)) {
    fs.unlinkSync(pidFile);
  }

  const pg = new EmbeddedPostgres({
    databaseDir: dataDir,
    user,
    password,
    port,
    persistent: true,
    initdbFlags: ['--encoding=UTF8', '--locale=C'],
    onLog: (msg) => {
      if (process.env.PG_DEBUG === 'true') {
        console.log(`[pg-local] ${msg}`);
      }
    },
    onError: (err) => {
      if (process.env.PG_DEBUG === 'true') {
        console.error('[pg-local error]', err);
      }
    },
  });

  if (!fs.existsSync(path.join(dataDir, 'PG_VERSION'))) {
    await pg.initialise();
  }
  for (const sub of [
    'pg_commit_ts',
    'pg_dynshmem',
    'pg_notify',
    'pg_replslot',
    'pg_serial',
    'pg_snapshots',
    'pg_stat',
    'pg_stat_tmp',
    'pg_tblspc',
    'pg_twophase',
    'pg_logical/snapshots',
    'pg_logical/mappings',
    'pg_wal/archive_status',
  ]) {
    fs.mkdirSync(path.join(dataDir, sub), { recursive: true });
  }
  await pg.start();

  const adminClient = new Client({
    host: '127.0.0.1',
    port,
    user,
    password,
    database: 'postgres',
  });
  await adminClient.connect();
  const existsRes = await adminClient.query('SELECT 1 FROM pg_database WHERE datname = $1', [
    dbName,
  ]);
  if (existsRes.rowCount === 0) {
    await adminClient.query(`CREATE DATABASE "${dbName}" WITH ENCODING 'UTF8' TEMPLATE template0`);
  }
  await adminClient.end();

  return { startedByUs: true, pg };
}

const isCliEntry =
  Boolean(process.argv[1]) && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isCliEntry) {
  if (mode === '--check') {
    const { startedByUs, pg } = await startLocalPostgres();
    try {
      const client = new Client({
        host: '127.0.0.1',
        port,
        user,
        password,
        database: dbName,
      });
      await client.connect();
      const res = await client.query('SELECT version(), current_database()');
      console.log('Connected to PostgreSQL:', res.rows[0]);
      await client.end();
    } finally {
      if (startedByUs && pg) {
        await stopClusterGracefully(pg);
      }
    }
    process.exit(0);
  } else if (mode === '--exec') {
    const cmdArgs = process.argv.slice(3);
    if (cmdArgs.length === 0) {
      console.error('Usage: node scripts/pg-local.mjs --exec <command...>');
      process.exit(1);
    }
    const { startedByUs, pg } = await startLocalPostgres();
    let exitCode = 1;
    try {
      exitCode = await new Promise((resolve) => {
        const child = spawn(cmdArgs.join(' '), {
          stdio: 'inherit',
          shell: true,
          env: {
            ...process.env,
            DATABASE_URL:
              process.env.DATABASE_URL ??
              `postgresql://${user}:${password}@127.0.0.1:${port}/${dbName}?schema=public`,
          },
        });
        child.on('exit', (code) => resolve(code ?? 1));
      });
    } finally {
      if (startedByUs && pg) {
        await stopClusterGracefully(pg);
      }
    }
    process.exit(exitCode);
  } else {
    const { pg } = await startLocalPostgres();
    console.log(
      `QUICKORA local PostgreSQL running at postgresql://${user}:****@127.0.0.1:${port}/${dbName}`
    );
    console.log(`Data directory: ${dataDir}`);
    const shutdown = async () => {
      if (pg) await stopClusterGracefully(pg);
      process.exit(0);
    };
    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
  }
}
