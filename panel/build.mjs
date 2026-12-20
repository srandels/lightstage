// Builds the panel into the integration, as the one file Home Assistant serves.
// The built file is committed, so that an install from the repository needs no
// build. CI builds it again and fails if the committed file differs.
import { build, context } from "esbuild";

const options = {
  entryPoints: ["src/lightstage-panel.ts"],
  outfile: "../custom_components/lightstage/frontend/lightstage-panel.js",
  bundle: true,
  format: "esm",
  target: "es2021",
  minify: true,
  legalComments: "none",
  logLevel: "info",
};

if (process.argv.includes("--test")) {
  // The tests are plain node:test files. They are bundled to a scratch
  // folder and run there, so the only tools needed are esbuild and Node.
  const { mkdtempSync, readdirSync, rmSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { spawnSync } = await import("node:child_process");
  const out = mkdtempSync(join(tmpdir(), "lightstage-panel-tests-"));
  await build({
    entryPoints: readdirSync("test")
      .filter((name) => name.endsWith(".test.ts"))
      .map((name) => join("test", name)),
    outdir: out,
    outExtension: { ".js": ".mjs" },
    bundle: true,
    format: "esm",
    platform: "node",
    logLevel: "warning",
  });
  const files = readdirSync(out).map((name) => join(out, name));
  const run = spawnSync(process.execPath, ["--test", ...files], { stdio: "inherit" });
  rmSync(out, { recursive: true, force: true });
  process.exit(run.status ?? 1);
} else if (process.argv.includes("--watch")) {
  const ctx = await context(options);
  await ctx.watch();
} else {
  await build(options);
}
