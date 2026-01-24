# TaskExecutor Extension

## Project Overview

A VS Code extension for listing, executing, and grouping tasks.

## Tech Stack

- TypeScript
- VS Code Extension API
- esbuild (bundler)
- pnpm (package manager)

## Project Structure

```
src/
├── extension.ts        # Extension entry point (activate/deactivate)
├── commands.ts         # Command handlers (6 commands)
├── constants.ts        # Constants and interface definitions
├── utils.ts            # Utility functions (log, formatError, etc.)
├── taskTreeProvider.ts # Task tree view data provider
└── test/
    ├── extension.test.ts
    ├── commands.test.ts
    ├── constants.test.ts
    ├── utils.test.ts
    └── taskTreeProvider.test.ts
```

## Key Interfaces

- `ITaskTreeProvider` - Tree provider contract definition
- `IDebouncedRefresh` - Debounced refresh return type
- `TaskScopeResult` - Discriminated union type for task scope validation

## Development Commands

- `pnpm run compile` - Build
- `pnpm run watch` - Watch mode
- `pnpm run lint` - Run ESLint
- `pnpm run test:xvfb` - Run tests (in devcontainer)
- `pnpm run test:coverage:xvfb` - Run tests with coverage

## Debugging

Press F5 to launch Extension Development Host

## Command IDs

All command IDs are centrally managed in the `COMMANDS` object in `src/constants.ts`.

---

## Git Rules (Mandatory for AI Agents)

### Branch Naming Convention

Branch names must follow this format:

```
<type>/<short-description>
```

**Allowed Types:**

| Type       | Purpose                          | Example                     |
| ---------- | -------------------------------- | --------------------------- |
| `feature`  | New feature development          | `feature/add-task-filter`   |
| `fix`      | Bug fixes                        | `fix/tree-refresh-issue`    |
| `hotfix`   | Urgent production bug fixes      | `hotfix/critical-crash`     |
| `refactor` | Code refactoring                 | `refactor/optimize-cache`   |
| `docs`     | Documentation updates            | `docs/update-readme`        |
| `test`     | Adding or modifying tests        | `test/add-utils-tests`      |
| `chore`    | Maintenance (dependency updates) | `chore/update-dependencies` |
| `release`  | Release preparation              | `release/v1.2.0`            |

**Rules:**

- Use only alphanumeric characters and hyphens (`-`)
- All lowercase
- Concise and descriptive names
- Only one slash (after `<type>/`)

### Commit Message Convention (Conventional Commits)

Commit messages must follow this format:

```
<type>(<scope>): <subject>

[optional body]

[optional footer(s)]
```

**Allowed Types:**

| Type       | Purpose                                               |
| ---------- | ----------------------------------------------------- |
| `feat`     | New feature                                           |
| `fix`      | Bug fix                                               |
| `docs`     | Documentation only changes                            |
| `style`    | Changes that don't affect code meaning (formatting)   |
| `refactor` | Code change that neither fixes a bug nor adds feature |
| `perf`     | Performance improvement                               |
| `test`     | Adding or modifying tests                             |
| `build`    | Changes to build system or external dependencies      |
| `ci`       | Changes to CI configuration files and scripts         |
| `chore`    | Other changes (not affecting source or tests)         |
| `revert`   | Revert a previous commit                              |

**Scopes (optional):**

- `commands` - Command related
- `tree` - Tree view related
- `utils` - Utility related
- `config` - Configuration related
- `test` - Test related
- `deps` - Dependency related

**Examples:**

```bash
feat(tree): add task grouping feature
fix(commands): resolve task execution error
docs: update installation instructions
chore(deps): update typescript to 5.9.3
refactor(utils): simplify error handling logic
test(commands): add unit tests for runTask
```

**Rules:**

- `type` is required, lowercase only
- `subject` is required, max 72 characters
- `subject` must not end with a period
- `subject` should be written in imperative mood
- `body` lines max 100 characters each

### Instructions for AI Agents

**When creating branches:**

1. Always follow the naming convention above
2. Create branches using `git checkout -b <type>/<description>` format
3. Follow the same rules when renaming existing branches

**When creating commits:**

1. Always follow Conventional Commits format
2. Choose the appropriate `type` for the changes
3. Include relevant `scope` if applicable
4. Keep `subject` concise and descriptive
5. Split multiple changes into logical commit units

**Prohibited:**

- Creating branch names or commit messages that don't follow the rules
- Vague commit messages like "WIP", "temp", "test"
- Combining multiple unrelated changes in a single commit

### Automatic Validation

The following hooks provide automatic validation:

- **pre-commit**: lint-staged (format, lint) + type check
- **commit-msg**: commitlint (commit message format)
- **pre-push**: type check + lint
