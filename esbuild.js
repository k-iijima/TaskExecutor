import esbuild from "esbuild";
import { writeFileSync, mkdirSync } from "fs";

const production = process.argv.includes("--production");
const watch = process.argv.includes("--watch");

// Ensure dist directory has CommonJS package.json
// This is needed because the root package.json has "type": "module"
function ensureDistPackageJson() {
  mkdirSync("dist", { recursive: true });
  writeFileSync("dist/package.json", '{"type":"commonjs"}');
}

/**
 * @type {import('esbuild').Plugin}
 */
const esbuildProblemMatcherPlugin = {
  name: "esbuild-problem-matcher",

  setup(build) {
    build.onStart(() => {
      console.log("[watch] build started");
    });
    build.onEnd((result) => {
      result.errors.forEach(({ text, location }) => {
        console.error(`✘ [ERROR] ${text}`);
        if (location) {
          console.error(
            `    ${location.file}:${location.line}:${location.column}:`,
          );
        }
      });
      console.log("[watch] build finished");
    });
  },
};

/** @type {import('esbuild').BuildOptions} */
const buildOptions = {
  entryPoints: ["src/extension.ts"],
  bundle: true,
  format: "cjs",
  minify: production,
  sourcemap: !production,
  sourcesContent: false,
  platform: "node",
  outfile: "dist/extension.js",
  external: ["vscode"],
  logLevel: "silent",
  plugins: [esbuildProblemMatcherPlugin],
  // Use ESM version of jsonc-parser to avoid UMD's relative require issues
  mainFields: ["module", "main"],
};

async function main() {
  if (watch) {
    // Use context for watch mode
    const ctx = await esbuild.context(buildOptions);
    await ctx.watch();
  } else {
    // Use build directly for one-time builds (more reliable bundling)
    await esbuild.build(buildOptions);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

// Ensure CommonJS package.json is created for dist/
ensureDistPackageJson();
