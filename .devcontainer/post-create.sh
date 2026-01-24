#!/bin/bash
set -e

echo "🚀 Setting up TaskExecutor development environment..."

# Ensure pnpm is available
if ! command -v pnpm &> /dev/null; then
    echo "📦 Installing pnpm..."
    npm install -g pnpm@10
fi

# Configure git safe directory
echo "🔧 Configuring git..."
git config --global --add safe.directory /workspaces/TaskExecutor

# Install dependencies (this also runs 'prepare' which sets up husky)
echo "📦 Installing dependencies..."
pnpm install

# Ensure husky hooks are executable
if [ -d ".husky" ]; then
    echo "🪝 Setting up git hooks..."
    chmod +x .husky/pre-commit 2>/dev/null || true
fi

# Build the extension
echo "🔨 Building extension..."
pnpm run compile

# Install additional packages for VS Code extension testing
echo "📦 Installing packages for headless testing..."
sudo apt-get update
sudo apt-get install -y libnss3 libatk1.0-0 libatk-bridge2.0-0 libcups2 libdrm2 libxkbcommon0 libxcomposite1 libxdamage1 libxfixes3 libxrandr2 libgbm1 libasound2 libpango-1.0-0 libcairo2 2>/dev/null || true

echo "✅ Development environment ready!"
echo ""
echo "🪝 Git hooks configured:"
echo "  - pre-commit: Runs format, lint, and type-check"
echo ""
echo "📋 Available commands:"
echo "  pnpm run compile      - Build the extension"
echo "  pnpm run watch        - Watch mode for development"
echo "  pnpm run format       - Format code with Prettier"
echo "  pnpm run lint         - Run ESLint"
echo "  pnpm run quality      - Run all quality checks"
echo "  pnpm run quality:fix  - Fix format and lint issues"
echo "  pnpm run test:xvfb    - Run tests"
echo "  F5                    - Launch Extension Development Host"
