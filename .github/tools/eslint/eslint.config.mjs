// SPDX-License-Identifier: MIT
// ESLint (MIT, CI job lint, locked in this directory): recommended rules on the dashboard scripts,
// the inline scripts of its pages and the browser test tools. Run from the repository root:
//   .github/tools/eslint/node_modules/.bin/eslint --config .github/tools/eslint/eslint.config.mjs .
import js from "@eslint/js";
import globals from "globals";
import html from "eslint-plugin-html";

const shared = {
  ...js.configs.recommended.rules,
  // Empty catch blocks deliberately skip browser storage and history APIs that a private window
  // or a file:// page may refuse.
  "no-empty": ["error", { allowEmptyCatch: true }],
  "no-unused-vars": ["error", { caughtErrors: "none" }],
};

export default [
  {
    ignores: ["**/node_modules/**", "dashboard/**/vendor/**", "dashboard/assets/assets.js", "integrations/**"],
  },
  {
    // Classic browser scripts loaded with <script defer>; some also export to Node tests.
    files: ["dashboard/**/*.js"],
    languageOptions: { sourceType: "script", globals: { ...globals.browser, module: "readonly" } },
    rules: shared,
  },
  {
    files: ["dashboard/**/*.html"],
    plugins: { html },
    languageOptions: { sourceType: "module", globals: { ...globals.browser } },
    rules: shared,
  },
  {
    // Playwright tools: Node code with page.evaluate() callbacks that run in the browser.
    files: ["tests/e2e/**/*.mjs"],
    languageOptions: { sourceType: "module", globals: { ...globals.node, ...globals.browser } },
    rules: shared,
  },
  {
    files: ["tests/e2e/**/*.cjs"],
    languageOptions: { sourceType: "commonjs", globals: { ...globals.node } },
    rules: shared,
  },
];
