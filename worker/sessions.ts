import { createHash, randomBytes } from 'node:crypto';
import type { Person } from '../shared/planner.ts';
import type { Database } from './database.ts';
import type { Environment } from './environment.ts';
import { hashPassword, passwordMatches } from './passwords.ts';
import { RequestError } from './requestError.ts';

export const SESSION_LENGTH_MS = 90 * 24 * 60 * 60 * 1000;

const MAX_LOGIN_FAILURES = 10;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;

type AccountSecrets = Pick<Environment, 'ACCOUNT_1' | 'ACCOUNT_2'>;

interface Account {
  person: Person;
  /** The stored `email passwordHash`. */
  secret: string;
}

export interface Session {
  hash: string;
  person: Person;
}

interface LoginAttempt {
  email: string;
  password: string;
  /** Where the attempt came from, used to limit password guessing. */
  address: string;
}

/** Checks a sign-in and returns the new session's token. */
export async function signIn(
  db: Database,
  secrets: AccountSecrets,
  { email, password, address }: LoginAttempt,
  now: number,
): Promise<string> {
  db.sql.exec('DELETE FROM loginFailures WHERE windowEndsAt <= ?', now);
  // Counted before the slow password check, so attempts made in parallel can't slip past.
  const { count } = db.sql
    .exec<{ count: number }>(
      `INSERT INTO loginFailures VALUES (?, 1, ?)
       ON CONFLICT (address) DO UPDATE SET count = count + 1 RETURNING count`,
      address,
      now + LOGIN_WINDOW_MS,
    )
    .one();
  if (count > MAX_LOGIN_FAILURES) {
    throw new RequestError(429, 'Too many attempts. Try again in 15 minutes.');
  }

  const account = await findAccount(secrets, email, password);
  if (!account) {
    throw new RequestError(403, 'That email and password don’t match an account.');
  }
  db.sql.exec('DELETE FROM loginFailures WHERE address = ?', address);
  db.sql.exec('DELETE FROM sessions WHERE expiresAt <= ?', now);

  const token = randomBytes(32).toString('base64url');
  db.sql.exec(
    'INSERT INTO sessions VALUES (?, ?, ?)',
    hash(token),
    hash(account.secret),
    now + SESSION_LENGTH_MS,
  );
  return token;
}

/**
 * Returns the session, or null if it isn't valid. Sessions are tied to the exact
 * account secret, so replacing an account or its password signs out its old sessions.
 */
export function findSession(
  db: Database,
  secrets: AccountSecrets,
  token: string,
  now: number,
): Session | null {
  const tokenHash = hash(token);
  const [session] = db.sql
    .exec<{ accountHash: string }>(
      'SELECT accountHash FROM sessions WHERE tokenHash = ? AND expiresAt > ?',
      tokenHash,
      now,
    )
    .toArray();
  const account = listAccounts(secrets).find(({ secret }) => hash(secret) === session?.accountHash);
  return account ? { hash: tokenHash, person: account.person } : null;
}

export function endSession(db: Database, sessionHash: string): void {
  db.sql.exec('DELETE FROM sessions WHERE tokenHash = ?', sessionHash);
}

function listAccounts({ ACCOUNT_1, ACCOUNT_2 }: AccountSecrets): Account[] {
  const accounts: Account[] = [
    { person: 'josh', secret: ACCOUNT_1 ?? '' },
    { person: 'amelia', secret: ACCOUNT_2 ?? '' },
  ];
  return accounts.filter(({ secret }) => secret !== '');
}

async function findAccount(
  secrets: AccountSecrets,
  email: string,
  password: string,
): Promise<Account | null> {
  const normalizedEmail = email.trim().toLowerCase();
  const account = listAccounts(secrets).find(
    ({ secret }) => secret.split(' ')[0] === normalizedEmail,
  );
  if (!account) {
    // Take as long as a real check, so timing doesn't reveal which emails have accounts.
    await hashPassword(password);
    return null;
  }
  const passwordHash = account.secret.split(' ')[1] ?? '';
  return (await passwordMatches(password, passwordHash)) ? account : null;
}

function hash(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}
