import { RuleTester } from "eslint";
import { describe, it } from "vitest";
import rule from "./issue-linked-comments.js";

// RuleTester runs each case as a test through these hooks.
RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

const missing = (word) => ({ messageId: "missingIssueLink", data: { word } });

new RuleTester().run("issue-linked-comments", rule, {
  valid: [
    "// Why a daily factor and not a subtraction: adding a set must never lower development.",
    "// TODO(#42): move the cap to the server",
    "/* FIXME: see https://github.com/Ivan-2002/Level-UP/issues/7 */",
    "// A workaround for the keyboard covering the field, until #88 lands.",
    'const label = "TODO"; // a string is not a comment',
    "// Hackathon results are out of scope.", // a longer word that only starts the same
  ],
  invalid: [
    { code: "// TODO move the cap to the server", errors: [missing("TODO")] },
    { code: "/* fixme */", errors: [missing("fixme")] },
    { code: "// A hack until the API returns it", errors: [missing("hack")] },
    { code: "// Temporary: draw lines only", errors: [missing("Temporary")] },
    { code: "// workarounds for Android", errors: [missing("workarounds")] },
    { code: "// TODO: see issue 42", errors: [missing("TODO")] }, // "issue 42" isn't a link
  ],
});
