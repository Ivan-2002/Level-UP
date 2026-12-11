// Guards for development-only tools (pnpm --filter api dev:grant-xp). Plain functions, so
// the rules are unit-tested without touching a database.

/**
 * Database hosts a dev tool may write to: this machine, or the Docker Compose service
 * name ("db" in docker-compose.yml, the host name inside the Compose network).
 */
export const LOCAL_DATABASE_HOSTS = ["localhost", "127.0.0.1", "db"] as const;

/**
 * Why a dev tool must not run here, or null when it may. Two independent checks, because
 * NODE_ENV alone trusts the shell: a local .env pointed at a hosted database (staging, a
 * cloud Postgres) still says "development". The host check catches that.
 */
export function devToolRefusal(env: { NODE_ENV: string; DATABASE_URL: string }): string | null {
  if (env.NODE_ENV === "production") return "Refused: NODE_ENV is production.";
  const host = new URL(env.DATABASE_URL).hostname;
  if (!(LOCAL_DATABASE_HOSTS as readonly string[]).includes(host)) {
    return `Refused: DATABASE_URL points at "${host}", not a local database (${LOCAL_DATABASE_HOSTS.join(", ")}).`;
  }
  return null;
}

/** Accounts Claude Code creates for its own checks and screenshots (CLAUDE.md, "Test data"). */
export const TEST_ACCOUNT_EMAIL = /^claude-[^@\s]+@test\.com$/i;

/** The flag a dev tool needs to change any other account: its owner has agreed. */
export const ACCOUNT_OWNER_OK_FLAG = "--account-owner-ok";

/**
 * Why a dev tool must not change this account, or null when it may. A dev tool writes
 * straight to an account's data (XP, ledger rows, training), so it only touches the
 * claude-*@test.com accounts made for checks, unless the account's owner said yes and the
 * caller passes --account-owner-ok. A rule in prose was not enough: this makes it a check.
 */
export function accountRefusal(email: string, ownerOk: boolean): string | null {
  if (ownerOk || TEST_ACCOUNT_EMAIL.test(email)) return null;
  return (
    `Refused: ${email} isn't a test account (claude-*@test.com). Dev tools change an account's data, ` +
    `so a real account needs its owner's OK first; once they've agreed, pass ${ACCOUNT_OWNER_OK_FLAG}.`
  );
}
