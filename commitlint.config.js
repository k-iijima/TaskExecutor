/**
 * Commitlint configuration
 * @see https://commitlint.js.org/
 *
 * Conventional Commits format:
 * <type>(<scope>): <subject>
 *
 * Types:
 * - feat:     New feature
 * - fix:      Bug fix
 * - docs:     Documentation only changes
 * - style:    Changes that don't affect code meaning (formatting, whitespace)
 * - refactor: Code change that neither fixes a bug nor adds a feature
 * - perf:     Performance improvement
 * - test:     Adding or modifying tests
 * - build:    Changes to build system or external dependencies
 * - ci:       Changes to CI configuration files and scripts
 * - chore:    Other changes (not affecting source or tests)
 * - revert:   Revert a previous commit
 */
export default {
  extends: ["@commitlint/config-conventional"],
  rules: {
    // Type must be one of the allowed values
    "type-enum": [
      2,
      "always",
      [
        "feat",
        "fix",
        "docs",
        "style",
        "refactor",
        "perf",
        "test",
        "build",
        "ci",
        "chore",
        "revert",
      ],
    ],
    // Type is required and must be lowercase
    "type-case": [2, "always", "lower-case"],
    "type-empty": [2, "never"],
    // Subject is required
    "subject-empty": [2, "never"],
    // Subject should not end with a period
    "subject-full-stop": [2, "never", "."],
    // Header max length
    "header-max-length": [2, "always", 72],
    // Body max line length
    "body-max-line-length": [2, "always", 100],
  },
};
