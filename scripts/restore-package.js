#!/usr/bin/env node
/**
 * Restores package.json after vsix packaging by adding "type": "module" back
 */

import { readFileSync, writeFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const packageJsonPath = join(__dirname, "..", "package.json");

// Read package.json
const packageJson = JSON.parse(readFileSync(packageJsonPath, "utf8"));

// Insert type field after packageManager field
const entries = Object.entries(packageJson);
const newEntries = [];
for (const [key, value] of entries) {
  newEntries.push([key, value]);
  if (key === "packageManager") {
    newEntries.push(["type", "module"]);
  }
}

// Write back
const restored = Object.fromEntries(newEntries);
writeFileSync(packageJsonPath, JSON.stringify(restored, null, 2) + "\n");
console.log('Restored "type": "module" to package.json');
