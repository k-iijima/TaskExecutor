#!/usr/bin/env node
/**
 * Prepares package.json for vsix packaging by removing "type": "module"
 * VS Code extensions must use CommonJS format
 */

import { readFileSync, writeFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const packageJsonPath = join(__dirname, "..", "package.json");

// Read package.json
const packageJson = JSON.parse(readFileSync(packageJsonPath, "utf8"));

// Remove type field (VS Code extensions must be CommonJS)
if (packageJson.type) {
  delete packageJson.type;
  console.log('Removed "type" field from package.json for vsix packaging');
}

// Write back
writeFileSync(packageJsonPath, JSON.stringify(packageJson, null, 2) + "\n");
console.log("package.json prepared for packaging");
