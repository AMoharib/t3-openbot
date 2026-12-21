#!/usr/bin/env node
import * as NodeChildProcess from "node:child_process";
import * as NodeFS from "node:fs";
import * as NodeOS from "node:os";
import * as NodePath from "node:path";
import * as NodeURL from "node:url";

const repoRoot = NodePath.join(NodePath.dirname(NodeURL.fileURLToPath(import.meta.url)), "..");
const proxyScript = NodePath.join(repoRoot, "scripts/openbot-proxy.mjs");
const label = "local.t3-openbot.proxy";
const plistPath = NodePath.join(NodeOS.homedir(), "Library/LaunchAgents", `${label}.plist`);
const logPath = NodePath.join(NodeOS.homedir(), "Library/Logs/t3-openbot-proxy.log");

const uninstall = process.argv.includes("--uninstall");
const domain = `gui/${process.getuid()}`;

// Fails when the agent is not loaded, which is fine for both install and uninstall.
const unload = () =>
  NodeChildProcess.spawnSync("launchctl", ["bootout", `${domain}/${label}`], { stdio: "ignore" });

// A versioned Homebrew Cellar path disappears on the next node upgrade; its bin link does not.
const nodePath =
  ["/opt/homebrew/bin/node", "/usr/local/bin/node"].find(
    (path) => NodeFS.existsSync(path) && NodeFS.realpathSync(path) === process.execPath,
  ) ?? process.execPath;

if (uninstall) {
  unload();
  NodeFS.rmSync(plistPath, { force: true });
  console.log(`Removed ${plistPath}`);
  process.exit(0);
}

const plist = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>${label}</string>
  <key>ProgramArguments</key>
  <array>
    <string>${nodePath}</string>
    <string>${proxyScript}</string>
  </array>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>StandardOutPath</key><string>${logPath}</string>
  <key>StandardErrorPath</key><string>${logPath}</string>
</dict>
</plist>
`;

NodeFS.mkdirSync(NodePath.dirname(plistPath), { recursive: true });
NodeFS.writeFileSync(plistPath, plist);
console.log(`Wrote ${plistPath}`);
unload();
let loaded = NodeChildProcess.spawnSync("launchctl", ["bootstrap", domain, plistPath], {
  encoding: "utf8",
});
// bootout returns before the old job is gone, so the first bootstrap can lose that race.
for (let attempt = 0; loaded.status !== 0 && attempt < 5; attempt += 1) {
  await new Promise((resolve) => setTimeout(resolve, 500));
  loaded = NodeChildProcess.spawnSync("launchctl", ["bootstrap", domain, plistPath], {
    encoding: "utf8",
  });
}
if (loaded.status !== 0) {
  console.error(`launchctl could not start ${label}: ${loaded.stderr.trim()}`);
  process.exit(1);
}
console.log(`Started ${label}; it starts again at every login.`);
console.log(`Logs: ${logPath}`);
