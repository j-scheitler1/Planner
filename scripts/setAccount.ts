import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import { parseArgs } from 'node:util';
import { hashPassword } from '../worker/passwords.ts';

const MIN_PASSWORD_LENGTH = 10;
const LOCAL_SECRETS_FILE = '.dev.vars';
const USAGE = `Usage: npm run account -- <1|2> <email> [--local]

Sets the sign-in for Josh (1) or Amelia (2), replacing the previous one.
New tiles are tagged with whoever is signed in.
--local sets it for this computer only, instead of the live site.`;

async function askForPassword(): Promise<string> {
  process.stderr.write(`Password (${MIN_PASSWORD_LENGTH} characters or more): `);
  // Readline echoes what is typed to its output, so give it one that shows nothing.
  const silent = new Writable({ write: (_chunk, _encoding, done) => done() });
  const terminal = process.stdin.isTTY;
  const prompt = createInterface({ input: process.stdin, output: silent, terminal });
  const password = await prompt.question('');
  prompt.close();
  process.stderr.write('\n');
  return password;
}

function saveLocally(secretName: string, value: string): void {
  const current = existsSync(LOCAL_SECRETS_FILE) ? readFileSync(LOCAL_SECRETS_FILE, 'utf8') : '';
  const others = current.split('\n').filter((line) => line && !line.startsWith(`${secretName}=`));
  const lines = [...others, `${secretName}="${value}"`, ''];
  writeFileSync(LOCAL_SECRETS_FILE, lines.join('\n'), { mode: 0o600 });
}

function saveToCloudflare(secretName: string, value: string): void {
  const { status } = spawnSync('npx', ['wrangler', 'secret', 'put', secretName], {
    input: value,
    stdio: ['pipe', 'inherit', 'inherit'],
  });
  if (status !== 0) throw new Error('Cloudflare didn’t save the account.');
}

async function main(): Promise<void> {
  const { values, positionals } = parseArgs({
    options: { local: { type: 'boolean', default: false } },
    allowPositionals: true,
  });
  const [slot = '', email = ''] = positionals;
  if (!['1', '2'].includes(slot) || !/^[^\s@]+@[^\s@]+$/.test(email)) throw new Error(USAGE);

  const password = await askForPassword();
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`The password needs at least ${MIN_PASSWORD_LENGTH} characters.`);
  }
  const account = `${email.toLowerCase()} ${await hashPassword(password)}`;
  const save = values.local ? saveLocally : saveToCloudflare;
  save(`ACCOUNT_${slot}`, account);
  console.log(`${email} can now sign in with account ${slot}.`);
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
