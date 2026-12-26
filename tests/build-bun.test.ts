import { execFile } from "node:child_process";
import { mkdtemp, readFile, realpath, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { expect, it } from "vitest";

const root = join(import.meta.dirname, "..");

it("builds with Bun alone, which has no process.sourceMapsEnabled", async () => {
  const dir = await mkdtemp(join(await realpath(tmpdir()), "compose-typescript-bun-"));
  try {
    const script = `
      import { build } from "vite";
      import composeTs from ${JSON.stringify(join(root, "plugin/index.js"))};
      await build({ root: ${JSON.stringify(join(root, "tests/fixture/no-look"))}, configFile: false, logLevel: "error", plugins: [composeTs()], build: { outDir: ${JSON.stringify(join(dir, "dist"))}, emptyOutDir: true } });`;
    await promisify(execFile)("bun", ["-e", script], { cwd: root, env: { ...process.env, NODE_ENV: "production" } });
    expect(await readFile(join(dir, "dist/index.html"), "utf8")).toContain("<!doctype html>");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}, 60_000);
