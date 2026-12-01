// Shared test helpers: run a repo script in a child process, with a throwaway tracker folder.
import { spawnSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const root = join(dirname(fileURLToPath(import.meta.url)), "..");
export const tmp = () => mkdtempSync(join(tmpdir(), "hitl-test-"));

export const run = (script, args = [], env = {}) => {
  const r = spawnSync(process.execPath, [join(root, script), ...args], { encoding: "utf8", env: { ...process.env, TRACKER_TZ: "UTC", ...env } });
  return { code: r.status, out: r.stdout.trim(), err: r.stderr.trim() };
};
