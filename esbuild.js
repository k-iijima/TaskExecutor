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

async function main() {
  const ctx = await esbuild.context({
    entryPoints: ["src/extension.ts"],
    bundle: true,
    format: "cjs",
    minify: production,
    sourcemap: !production,
    sourcesContent: false,
    platform: "node",
    outfile: "dist/extension.js",
    external: ["vscode", "jsonc-parser"],
    // Use ESM version of jsonc-parser to avoid UMD dynamic require issues
    mainFields: ["module", "main"],
    logLevel: "silent",
    plugins: [
      /* add to the end of plugins array */
      esbuildProblemMatcherPlugin,
    ],
  });
  if (watch) {
    await ctx.watch();
  } else {
    await ctx.rebuild();
    await ctx.dispose();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

// Ensure CommonJS package.json is created for dist/
ensureDistPackageJson();
