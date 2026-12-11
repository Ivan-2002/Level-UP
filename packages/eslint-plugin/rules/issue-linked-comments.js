// A comment that marks work to come back to must point at an issue (#123 or a URL), so the
// work is tracked somewhere people look and not only in the code. Comments that explain why
// the code is the way it is are welcome and need nothing: the rule only reacts to the words
// below.
const FLAG_WORDS = /\b(todo|fixme|hacks?|hacky|temporary|temporarily|workarounds?)\b/i;
const ISSUE_LINK = /#\d+\b|https?:\/\/\S+/;

/** @type {import("eslint").Rule.RuleModule} */
module.exports = {
  meta: {
    type: "suggestion",
    docs: { description: "Require an issue link in comments that mark work to come back to." },
    schema: [],
    messages: {
      missingIssueLink:
        'Add an issue link (#123 or a URL) to this "{{word}}" comment, or reword it if it only explains why.',
    },
  },
  create(context) {
    return {
      Program() {
        for (const comment of context.sourceCode.getAllComments()) {
          const flagged = FLAG_WORDS.exec(comment.value);
          if (flagged && !ISSUE_LINK.test(comment.value)) {
            context.report({ loc: comment.loc, messageId: "missingIssueLink", data: { word: flagged[0] } });
          }
        }
      },
    };
  },
};
