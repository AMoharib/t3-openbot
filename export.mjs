#!/usr/bin/env node
// Copies the committed OpenBot frontend from a T3 Code checkout into this repo:
// new files go to overlay/, edits to T3 Code's own files to t3code.patch.
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

const here = import.meta.dirname;
const source = resolve(process.argv[2] ?? join(here, "t3code"));
const base = JSON.parse(readFileSync(join(here, "versions.json"), "utf8")).t3code.commit;
// Written by the build.
const generated = [
  ":!apps/web/src/routeTree.gen.ts",
  ":!apps/web/src/openbot/vendor/openbot-embed-host.css",
];
const git = (...args) =>
  execFileSync("git", args, { cwd: source, maxBuffer: 256 * 1024 * 1024 });

const added = git("diff", "--name-only", "-z", "--no-renames", "--diff-filter=A", base, "HEAD", "--", ".", ...generated)
  .toString()
  .split("\0")
  .filter(Boolean);
rmSync(join(here, "overlay"), { recursive: true, force: true });
for (const file of added) {
  const to = join(here, "overlay", file);
  mkdirSync(dirname(to), { recursive: true });
  writeFileSync(to, git("show", `HEAD:${file}`));
}
writeFileSync(
  join(here, "t3code.patch"),
  git("diff", "--no-renames", "--diff-filter=MD", base, "HEAD", "--", ".", ...generated),
);
console.log(`Exported ${added.length} files and t3code.patch from ${source}`);
