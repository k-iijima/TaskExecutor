# Development Container

This project includes a [Dev Container](https://containers.dev/) configuration for VS Code.

## Prerequisites

- [Docker](https://www.docker.com/products/docker-desktop/)
- [VS Code](https://code.visualstudio.com/)
- [Dev Containers extension](https://marketplace.visualstudio.com/items?itemName=ms-vscode-remote.remote-containers)

## Getting Started

1. Open this project in VS Code
2. When prompted, click "Reopen in Container" or run the command `Dev Containers: Reopen in Container`
3. Wait for the container to build and start
4. The development environment will be ready with all dependencies installed

## What's Included

- **Node.js 22** with pnpm 10
- **Desktop Lite** (Xvfb) for headless VS Code extension testing
- **VS Code Extensions:**
  - ESLint
  - Prettier
  - TypeScript Next
  - GitLens
  - Error Lens
  - Code Spell Checker

## Running the Extension

Press `F5` to launch the Extension Development Host and test the extension.

## Running Tests

In the Dev Container, use the xvfb wrapper script to run tests:

```bash
# Run tests
pnpm run test:xvfb

# Run tests with coverage
pnpm run test:coverage:xvfb
```

## Troubleshooting

### Display Issues (Linux/WSL)

If you encounter display issues when running tests, ensure Xvfb is available:

```bash
sudo apt-get update && sudo apt-get install -y xvfb
xvfb-run -a pnpm run test
```

### Permission Issues

If you encounter permission issues with node_modules, try:

```bash
sudo chown -R node:node node_modules
```
