// `pnpm avatar:render` (scripts/avatar-render): draws the REAL Avatar component, through
// react-native-web and react-native-svg's web renderer, to SVG markup, which the script
// lays out and turns into docs/images/avatar-standard.png. Jest is the tool that already
// loads the app's modules (the @/ alias, Expo's mocks, TypeScript), so the render runs
// as a Jest file under the web preset; the unit tests keep the native preset (package.json).
const app = require("./package.json").jest;

module.exports = {
  preset: "jest-expo/web",
  transformIgnorePatterns: app.transformIgnorePatterns,
  moduleNameMapper: {
    ...app.moduleNameMapper,
    "^@react-native/assets-registry/registry$": "<rootDir>/scripts/avatar-render/asset-registry-stub.js",
  },
  testMatch: ["<rootDir>/scripts/avatar-render/*.render.tsx"],
};
