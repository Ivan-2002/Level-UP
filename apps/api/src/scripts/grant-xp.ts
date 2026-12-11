import { parseArgs } from "node:util";
import { z } from "zod";
import { bodyPartSchema, levelFromXp, localDate } from "@levelup/shared";
import { env } from "../config/env.js";
import { ACCOUNT_OWNER_OK_FLAG, accountRefusal, devToolRefusal } from "../lib/dev-only.js";
import { now } from "../lib/clock.js";
import { prisma } from "../lib/prisma.js";
import * as developmentService from "../modules/progression/development.service.js";
import * as progressionService from "../modules/progression/progression.service.js";
import * as usersService from "../modules/users/users.service.js";
import { developmentLine, startingShapeLine } from "./development-line.js";

// DEVELOPMENT ONLY. Two ways to stage a test account without weeks of workouts:
//
//   pnpm --filter api dev:grant-xp <email> <amount>
//     Adds XP through the ledger (source dev_grant), to test level-ups and stages.
//
//   pnpm --filter api dev:grant-xp <email> --part <part> [--sets 12] [--weeks 26] [--until YYYY-MM-DD]
//     Adds backdated TRAINING for one body part (chest, back, shoulders, arms, core, legs):
//     one dev_grant row a week for --weeks weeks, the last on --until (default: the player's
//     local today), each worth --sets hard sets. No XP: development only, to see a part grow
//     (recent weeks) or shrink (--until months ago).
//
// It only changes Claude's own test accounts (claude-*@test.com) unless --account-owner-ok
// is passed, after the account's owner agreed (accountRefusal, CLAUDE.md "Test data").
//
// It writes to the database in DATABASE_URL (the repo-root .env), and refuses to run when
// NODE_ENV is production or DATABASE_URL isn't local (localhost, 127.0.0.1 or the Compose
// service "db"). The app shows the change the next time it loads the profile or the avatar.
// After either grant it prints every body part's development as of the player's today, and
// each part's starting shape (its start, and whether its 14-day window is open): the values
// GET /v1/avatar returns (the same service call), for phone checks without curl.

const refusal = devToolRefusal(env);
if (refusal) {
  console.error(`dev:grant-xp: ${refusal}`);
  process.exit(1);
}

const USAGE = [
  "Usage:",
  "  pnpm --filter api dev:grant-xp <email> <amount>   (amount: a whole number from 1 to 10,000,000)",
  "  pnpm --filter api dev:grant-xp <email> --part <chest|back|shoulders|arms|core|legs> [--sets 12] [--weeks 26] [--until YYYY-MM-DD]",
  `  Either form: <email> must be claude-*@test.com, or add ${ACCOUNT_OWNER_OK_FLAG} once the account's owner agreed.`,
].join("\n");

const parsed = parseArgs({
  args: process.argv.slice(2),
  allowPositionals: true,
  options: {
    part: { type: "string" },
    sets: { type: "string" },
    weeks: { type: "string" },
    until: { type: "string" },
    "account-owner-ok": { type: "boolean", default: false },
  },
});

const xpArgs = z.tuple([z.string().email(), z.coerce.number().int().positive().max(10_000_000)]);
const trainingArgs = z.object({
  email: z.string().email(),
  part: bodyPartSchema,
  sets: z.coerce.number().positive().max(100).default(12),
  weeks: z.coerce.number().int().min(1).max(260).default(26),
  until: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
});

try {
  if (parsed.values.part === undefined) {
    const args = xpArgs.safeParse(parsed.positionals);
    if (!args.success) throw new Error(USAGE);
    const [email, amount] = args.data;
    const userId = await userIdOf(email);
    const levelBefore = (await usersService.getProfile(userId)).level.level; // throws if no character yet
    const total = await progressionService.grantDevXp(userId, amount);
    console.log(
      `Granted ${amount} XP to ${email}: ${total} XP in total, level ${levelBefore} -> ${levelFromXp(total)}.`,
    );
    await printAvatar(userId); // XP alone grows nothing
  } else {
    const args = trainingArgs.safeParse({ email: parsed.positionals[0], ...parsed.values }); // drops unknown keys
    if (!args.success || parsed.positionals.length !== 1) throw new Error(USAGE);
    const { email, part, sets, weeks } = args.data;
    const userId = await userIdOf(email);
    await usersService.getProfile(userId); // throws if no character yet
    const until = args.data.until ?? localDate(now(), await usersService.timeZoneOf(userId));
    const days = await progressionService.grantDevTraining(userId, { bodyPart: part, setsPerWeek: sets, weeks, until });
    console.log(
      `Granted ${part} training to ${email}: ${sets} hard sets a week for ${weeks} weeks, ${days[0]} to ${days.at(-1)}.`,
    );
    await printAvatar(userId);
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}

/** What GET /v1/avatar returns for the player now: development and each part's starting shape. */
async function printAvatar(userId: string): Promise<void> {
  const avatar = await developmentService.avatarOf(userId);
  console.log(developmentLine(avatar.development));
  console.log(startingShapeLine(avatar.startingShape, localDate(now(), await usersService.timeZoneOf(userId))));
}

async function userIdOf(email: string): Promise<string> {
  const refusal = accountRefusal(email, parsed.values["account-owner-ok"]);
  if (refusal) throw new Error(refusal);
  const userId = await usersService.userIdByEmail(email);
  if (!userId) throw new Error(`No account signed up with ${email}.`);
  return userId;
}
