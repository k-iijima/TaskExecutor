import { defineConfig } from "@vscode/test-cli";

export default defineConfig({
  files: "out/test/**/*.test.js",
  mocha: {
    timeout: 120000,
    slow: 30000,
  },
  launchArgs: ["--disable-extensions", "--disable-gpu", "--no-sandbox"],
  coverage: {
    reporter: ["text", "html", "lcov", "json"],
    output: "./coverage",
    include: ["out/**/*.js"],
    exclude: ["out/test/**/*.js", "**/node_modules/**"],
  },
});
