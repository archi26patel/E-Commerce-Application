import path from 'node:path';
import { spawn } from 'node:child_process';
import { startLocalPostgres, stopClusterGracefully } from './pg-local.mjs';

const port = Number(process.env.E2E_PORT ?? 3100);
const baseUrl = `http://127.0.0.1:${port}`;
const browsersPath = path.resolve(process.cwd(), '.playwright');
const nextBin = path.resolve(process.cwd(), 'node_modules', 'next', 'dist', 'bin', 'next');
const playwrightCli = path.resolve(process.cwd(), 'node_modules', '@playwright', 'test', 'cli.js');

async function waitForServer(url, timeoutMs = 60000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try {
      const res = await fetch(`${url}/api/health`);
      if (res.ok) return;
    } catch {
      // Retry until ready
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`Timed out waiting for ${url}/api/health`);
}

const { startedByUs, pg } = await startLocalPostgres();
let nextServer = null;
let exitCode = 1;

try {
  const env = {
    ...process.env,
    PORT: String(port),
    APP_URL: baseUrl,
    PLAYWRIGHT_BROWSERS_PATH: browsersPath,
    DATABASE_URL:
      process.env.DATABASE_URL ??
      'postgresql://postgres:postgres@127.0.0.1:5432/quickora_dev?schema=public',
    SESSION_SECRET:
      process.env.SESSION_SECRET && !process.env.SESSION_SECRET.startsWith('dev-')
        ? process.env.SESSION_SECRET
        : 'e2e-test-session-secret-key-min-32-characters-long',
    ENCRYPTION_KEY:
      process.env.ENCRYPTION_KEY && !process.env.ENCRYPTION_KEY.startsWith('dev-')
        ? process.env.ENCRYPTION_KEY
        : 'e2e-test-encryption-key-min-32-characters-long',
    OTP_PEPPER:
      process.env.OTP_PEPPER && !process.env.OTP_PEPPER.startsWith('dev-')
        ? process.env.OTP_PEPPER
        : 'e2e-test-otp-pepper-min-16-chars',
    OTP_DEV_ECHO: 'false',
  };

  nextServer = spawn(process.execPath, [nextBin, 'start', '-p', String(port), '-H', '127.0.0.1'], {
    stdio: ['ignore', 'pipe', 'pipe'],
    env,
  });

  const serverLogs = [];
  nextServer.stdout.on('data', (chunk) => {
    const text = chunk.toString('utf-8');
    serverLogs.push(text);
    if (process.env.E2E_DEBUG === 'true') process.stdout.write(text);
  });
  nextServer.stderr.on('data', (chunk) => {
    const text = chunk.toString('utf-8');
    serverLogs.push(text);
    if (process.env.E2E_DEBUG === 'true') process.stderr.write(text);
  });

  try {
    await waitForServer(baseUrl);
  } catch (err) {
    console.error('Next server output:\n', serverLogs.join(''));
    throw err;
  }

  const extraArgs = process.argv.slice(2);
  exitCode = await new Promise((resolve) => {
    const pw = spawn(process.execPath, [playwrightCli, 'test', ...extraArgs], {
      stdio: 'inherit',
      env,
    });
    pw.on('exit', (code) => resolve(code ?? 1));
  });
} finally {
  if (nextServer && !nextServer.killed) {
    nextServer.kill('SIGKILL');
  }
  if (startedByUs && pg) {
    await stopClusterGracefully(pg);
  }
}

process.exit(exitCode);
