// LevelUp's own lint rules: conventions we kept writing in prose (CLAUDE.md) turned into
// checks. CommonJS, so both the API's ESLint config (ESM) and the Expo app's (CommonJS)
// can load it without a build step.
const issueLinkedComments = require("./rules/issue-linked-comments");

module.exports = {
  meta: { name: "@levelup/eslint-plugin" },
  rules: { "issue-linked-comments": issueLinkedComments },
};
