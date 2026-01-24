#!/usr/bin/env node
/**
 * Validates that command IDs in package.json match those defined in constants.ts
 * This script is run as part of CI to ensure consistency
 */

import { readFileSync } from "fs";
import { dirname, join } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = join(__dirname, "..");

/**
 * Extract command IDs from package.json
 * @returns {string[]} Array of command IDs
 */
function getPackageJsonCommands() {
  const packageJsonPath = join(rootDir, "package.json");
  const packageJson = JSON.parse(readFileSync(packageJsonPath, "utf-8"));

  const commands = packageJson.contributes?.commands ?? [];
  return commands.map((cmd) => cmd.command);
}

/**
 * Extract command IDs from constants.ts
 * @returns {string[]} Array of command IDs
 */
function getConstantsCommands() {
  const constantsPath = join(rootDir, "src", "constants.ts");
  const constantsContent = readFileSync(constantsPath, "utf-8");

  // Match COMMANDS object values (handles Readonly<{...}> = { ... } pattern)
  const commandRegex = /COMMANDS[^=]*=\s*\{([^}]+)\}/s;
  const match = constantsContent.match(commandRegex);

  if (!match) {
    throw new Error("Could not find COMMANDS object in constants.ts");
  }

  const commandsBlock = match[1];
  const valueRegex = /"([^"]+)"/g;
  const commands = [];
  let valueMatch;

  while ((valueMatch = valueRegex.exec(commandsBlock)) !== null) {
    commands.push(valueMatch[1]);
  }

  return commands;
}

/**
 * Main validation function
 */
function validate() {
  console.log("🔍 Validating command ID synchronization...\n");

  const packageCommands = getPackageJsonCommands();
  const constantsCommands = getConstantsCommands();

  console.log(`📦 package.json commands (${packageCommands.length}):`);
  packageCommands.forEach((cmd) => console.log(`   - ${cmd}`));

  console.log(`\n📄 constants.ts commands (${constantsCommands.length}):`);
  constantsCommands.forEach((cmd) => console.log(`   - ${cmd}`));

  // Find mismatches
  const missingInConstants = packageCommands.filter(
    (cmd) => !constantsCommands.includes(cmd),
  );
  const missingInPackage = constantsCommands.filter(
    (cmd) => !packageCommands.includes(cmd),
  );

  let hasErrors = false;

  if (missingInConstants.length > 0) {
    console.log("\n❌ Commands in package.json but NOT in constants.ts:");
    missingInConstants.forEach((cmd) => console.log(`   - ${cmd}`));
    hasErrors = true;
  }

  if (missingInPackage.length > 0) {
    console.log("\n❌ Commands in constants.ts but NOT in package.json:");
    missingInPackage.forEach((cmd) => console.log(`   - ${cmd}`));
    hasErrors = true;
  }

  if (hasErrors) {
    console.log("\n❌ Validation FAILED: Command IDs are out of sync!\n");
    process.exit(1);
  }

  console.log("\n✅ Validation PASSED: All command IDs are synchronized!\n");
  process.exit(0);
}

validate();
