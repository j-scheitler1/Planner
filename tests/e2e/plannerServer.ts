import { spawn } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createServer, type AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { hashPassword } from '../../worker/passwords.ts';

export const PASSWORD = 'correct horse battery';
export const EMAILS = ['one@example.com', 'two@example.com'] as const;

const START_TIMEOUT_MS = 30_000;

export interface PlannerServer {
  url: string;
  stop(): Promise<void>;
}

export function createDataFolder(): Promise<string> {
  return mkdtemp(path.join(tmpdir(), 'planner-test-'));
}

export function removeDataFolder(folder: string): Promise<void> {
  return rm(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}

/** Runs the built site in Cloudflare's local runtime, with its data in the given folder. */
export async function startPlanner(
  dataFolder: string,
  extraSecrets: Record<string, string> = {},
): Promise<PlannerServer> {
  const secrets = {
    ACCOUNT_1: `${EMAILS[0]} ${await hashPassword(PASSWORD)}`,
    ACCOUNT_2: `${EMAILS[1]} ${await hashPassword(PASSWORD)}`,
    ...extraSecrets,
  };
  const secretsFile = path.join(dataFolder, 'secrets.env');
  const lines = Object.entries(secrets).map(([name, value]) => `${name}="${value}"`);
  await writeFile(secretsFile, lines.join('\n'));

  const [port, inspectorPort] = [await findFreePort(), await findFreePort()];
  const server = spawn(
    'node_modules/.bin/wrangler',
    [
      'dev',
      ...['--port', String(port), '--inspector-port', String(inspectorPort)],
      ...['--persist-to', dataFolder, '--env-file', secretsFile, '--test-scheduled'],
    ],
    // Its own process group, so that stopping it also stops the runtime it starts.
    { detached: true, stdio: ['ignore', 'pipe', 'pipe'] },
  );
  let output = '';
  server.stdout.on('data', (chunk) => (output += chunk));
  server.stderr.on('data', (chunk) => (output += chunk));
  const exited = new Promise<void>((resolve) => server.once('exit', () => resolve()));
  const stop = async () => {
    if (server.exitCode === null) process.kill(-server.pid!, 'SIGTERM');
    await exited;
  };

  const url = `http://localhost:${port}`;
  const deadline = Date.now() + START_TIMEOUT_MS;
  while (!(await isAnswering(url))) {
    if (Date.now() > deadline || server.exitCode !== null) {
      await stop();
      throw new Error(`The planner didn’t start:\n${output}`);
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  return { url, stop };
}

async function isAnswering(url: string): Promise<boolean> {
  try {
    return (await fetch(`${url}/api/planner`)).status === 401;
  } catch {
    return false;
  }
}

function findFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const { port } = probe.address() as AddressInfo;
      probe.close(() => resolve(port));
    });
  });
}
