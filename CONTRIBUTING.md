# Contributing to TaskExecutor

Thank you for your interest in contributing to TaskExecutor! This document provides guidelines and instructions for contributing.

## Development Setup

### Prerequisites

- [Visual Studio Code](https://code.visualstudio.com/) 1.96.0 or later
- [Docker](https://www.docker.com/) (for Dev Container)

### Getting Started (Recommended: Dev Container)

The easiest way to set up the development environment is using VS Code Dev Containers.

1. **Clone the repository**

   ```bash
   git clone https://github.com/k-iijima/TaskExecutor.git
   ```

2. **Open in VS Code**

   ```bash
   code TaskExecutor
   ```

3. **Reopen in Container**
   - Press `F1` and select "Dev Containers: Reopen in Container"
   - Wait for the container to build and initialize
   - All dependencies will be installed automatically

4. **Debug the extension**
   - Press `F5` to launch the Extension Development Host
   - The extension will be loaded in a new VS Code window

### Manual Setup (Without Dev Container)

If you prefer not to use Dev Containers:

1. Install [Node.js](https://nodejs.org/) 22.x or later
2. Install [pnpm](https://pnpm.io/) 10.x or later
3. Install dependencies: `pnpm install`
4. Build: `pnpm run compile`

## Build Commands

| Command                       | Description                                      |
| ----------------------------- | ------------------------------------------------ |
| `pnpm run compile`            | Build the extension (type check + lint + bundle) |
| `pnpm run watch`              | Watch mode for development                       |
| `pnpm run package`            | Production build (minified)                      |
| `pnpm run check-types`        | TypeScript type checking only                    |
| `pnpm run lint`               | Run ESLint                                       |
| `pnpm run lint:fix`           | Run ESLint with auto-fix                         |
| `pnpm run format`             | Format code with Prettier                        |
| `pnpm run format:check`       | Check code formatting                            |
| `pnpm run quality`            | Run all quality checks (format + lint + types)   |
| `pnpm run quality:fix`        | Fix formatting and lint issues                   |
| `pnpm run test:xvfb`          | Run tests (in Dev Container)                     |
| `pnpm run test:coverage:xvfb` | Run tests with coverage (in Dev Container)       |

## Project Structure

```
TaskExecutor/
├── .devcontainer/       # Dev Container configuration
│   ├── devcontainer.json
│   ├── Dockerfile
│   └── post-create.sh
├── .github/
│   ├── copilot-instructions.md  # AI agent guidelines
│   └── workflows/               # GitHub Actions CI/CD
├── .husky/              # Git hooks
│   ├── pre-commit       # Format, lint, type-check
│   ├── commit-msg       # Commit message validation
│   └── pre-push         # Pre-push checks
├── .vscode/
│   └── tasks.json       # VS Code tasks
├── dist/                # Compiled output (generated)
├── images/
│   └── icon.png         # Extension icon
├── src/
│   ├── extension.ts        # Extension entry point
│   ├── commands.ts         # Command handlers
│   ├── constants.ts        # Constants and interfaces
│   ├── utils.ts            # Utility functions
│   ├── taskTreeProvider.ts # Tree view provider
│   └── test/               # Test files
├── package.json         # Extension manifest
├── package.nls.json     # English localization
├── package.nls.ja.json  # Japanese localization
├── tsconfig.json        # TypeScript configuration
├── eslint.config.mjs    # ESLint configuration
├── commitlint.config.js # Commit message rules
├── .prettierrc.json     # Prettier configuration
└── esbuild.js           # Build script
```

## Code Style

- Use TypeScript for all source files
- Follow the ESLint and Prettier configurations
- Use English for code comments
- Keep functions small and focused
- Add JSDoc comments for public APIs

## Git Workflow

### Branch Naming Convention

```
<type>/<short-description>
```

| Type       | Purpose                   | Example                     |
| ---------- | ------------------------- | --------------------------- |
| `feature`  | New feature development   | `feature/add-task-filter`   |
| `fix`      | Bug fixes                 | `fix/tree-refresh-issue`    |
| `hotfix`   | Urgent production fixes   | `hotfix/critical-crash`     |
| `refactor` | Code refactoring          | `refactor/optimize-cache`   |
| `docs`     | Documentation updates     | `docs/update-readme`        |
| `test`     | Adding or modifying tests | `test/add-utils-tests`      |
| `chore`    | Maintenance tasks         | `chore/update-dependencies` |
| `release`  | Release preparation       | `release/v1.2.0`            |

### Commit Message Convention (Conventional Commits)

```
<type>(<scope>): <subject>

[optional body]

[optional footer(s)]
```

**Types:** `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`

**Scopes:** `commands`, `tree`, `utils`, `config`, `test`, `deps`

**Examples:**

```bash
feat(tree): add task grouping feature
fix(commands): resolve task execution error
docs: update installation instructions
chore(deps): update typescript to 5.9.3
```

### Automated Quality Gates

Git hooks automatically validate your code:

- **pre-commit**: Runs Prettier, ESLint, and type checking on staged files
- **commit-msg**: Validates commit message format using commitlint
- **pre-push**: Runs type check and lint before pushing

## Testing

Run tests in Dev Container:

```bash
pnpm run test:xvfb
```

Run tests with coverage:

```bash
pnpm run test:coverage:xvfb
```

Tests are located in `src/test/` and use the VS Code testing framework.

## Pull Request Process

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Make your changes
4. Ensure all quality checks pass (`pnpm run quality`)
5. Commit your changes following Conventional Commits format
6. Push to your branch (`git push origin feature/amazing-feature`)
7. Open a Pull Request

## Releasing

Releases are automated via GitHub Actions:

1. Update version in `package.json`
2. Update `CHANGELOG.md`
3. Commit changes: `git commit -m "chore(release): prepare v1.0.0"`
4. Create a tag: `git tag v1.0.0`
5. Push the tag: `git push origin v1.0.0`

The CI will automatically:

- Build and test the extension
- Create a GitHub Release with the VSIX file
- (Optional) Publish to VS Code Marketplace

## License

By contributing, you agree that your contributions will be licensed under the MIT License.
