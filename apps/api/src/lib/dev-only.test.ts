import { describe, expect, it } from "vitest";
import { accountRefusal, devToolRefusal } from "./dev-only.js";

const url = (host: string) => `postgresql://levelup:levelup_dev_password@${host}:5432/levelup`;

describe("devToolRefusal", () => {
  it("allows a local database in development: this machine or the Compose service", () => {
    for (const host of ["localhost", "127.0.0.1", "db"]) {
      expect(devToolRefusal({ NODE_ENV: "development", DATABASE_URL: url(host) })).toBeNull();
    }
  });

  it("refuses a hosted database even when NODE_ENV says development", () => {
    for (const host of [
      "levelup.abc123.eu-west-1.rds.amazonaws.com",
      "10.0.0.5",
      "db.example.com",
      "localhost.example.com",
    ]) {
      expect(devToolRefusal({ NODE_ENV: "development", DATABASE_URL: url(host) })).toMatch(
        `"${host}", not a local database`,
      );
    }
  });

  it("refuses production, whatever the host", () => {
    expect(devToolRefusal({ NODE_ENV: "production", DATABASE_URL: url("localhost") })).toBe(
      "Refused: NODE_ENV is production.",
    );
  });
});

describe("accountRefusal", () => {
  it("allows Claude's test accounts, whatever the purpose or the letter case", () => {
    for (const email of ["claude-6d@test.com", "claude-grew-check@test.com", "Claude-Hero@Test.com"]) {
      expect(accountRefusal(email, false)).toBeNull();
    }
  });

  it("refuses any other account, and says why and how to go ahead", () => {
    for (const email of [
      "ivan@example.com",
      "check4@test.com", // a test account, but not one of Claude's
      "claude@test.com", // no purpose after "claude-"
      "claude-x@test.com.evil.com",
      "claude-x@test.co",
      "my-claude-x@test.com",
    ]) {
      const refusal = accountRefusal(email, false);
      expect(refusal).toContain(`Refused: ${email} isn't a test account (claude-*@test.com).`);
      expect(refusal).toContain("pass --account-owner-ok");
    }
  });

  it("allows any account when its owner agreed (--account-owner-ok)", () => {
    expect(accountRefusal("ivan@example.com", true)).toBeNull();
  });
});
