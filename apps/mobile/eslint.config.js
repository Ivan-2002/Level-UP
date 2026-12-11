// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require("eslint/config");
const expoConfig = require("eslint-config-expo/flat");
const levelup = require("@levelup/eslint-plugin");

// Design rules as checks (CLAUDE.md): each message names the fix.
const COLOUR_MESSAGE = "Use a token from theme/tokens.ts (no colour literals outside it).";
const HEX = "#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})";
const CSS_COLOUR_FUNCTION = "\\b(?:rgba?|hsla?)\\(";

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ["dist/*"],
  },
  {
    plugins: { levelup },
    rules: {
      "levelup/issue-linked-comments": "error",
      // Colours come from the theme, so both themes and the contrast tests cover every one.
      "no-restricted-syntax": [
        "error",
        { selector: `Literal[value=/^${HEX}$/]`, message: COLOUR_MESSAGE },
        { selector: `Literal[value=/${CSS_COLOUR_FUNCTION}/]`, message: COLOUR_MESSAGE },
        { selector: `TemplateElement[value.raw=/${HEX}\\b|${CSS_COLOUR_FUNCTION}/]`, message: COLOUR_MESSAGE },
      ],
      // React Native has no default font: our Text applies the design's fonts and colours.
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "react-native",
              importNames: ["Text"],
              message: "Use @/components/Text (it applies the design's fonts and colours).",
            },
          ],
        },
      ],
    },
  },
  // Where colour literals belong: the tokens, and the contrast maths' test data.
  { files: ["src/theme/tokens.ts", "src/theme/contrast.test.ts"], rules: { "no-restricted-syntax": "off" } },
  // The one place that wraps React Native's Text.
  { files: ["src/components/Text.tsx"], rules: { "no-restricted-imports": "off" } },
]);
