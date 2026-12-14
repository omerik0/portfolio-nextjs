// Checks that no secret reached the files a visitor's browser downloads.
// Run after `npm run build`. Exit code 0 = clean, 1 = a secret was found.
//
// What the browser gets from the build:
//   .next/static/**            JavaScript and CSS
//   .next/server/app/**.html   ready-made pages
//   .next/server/app/**.rsc    page data
// The rest of .next/server is code that runs only on the server.

import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const KEY_NAMES = [
  "ANTHROPIC_API_KEY",
  "UPSTASH_REDIS_REST_URL",
  "UPSTASH_REDIS_REST_TOKEN",
];
const CLAUDE_KEY_PATTERN = /sk-ant-[A-Za-z0-9_-]{8,}/;

const buildDir = process.argv[2] ?? ".next";

if (!existsSync(buildDir)) {
  console.error(`No build found at ${buildDir}. Run "npm run build" first.`);
  process.exit(1);
}

// Every file under a folder, at any depth.
function allFiles(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.join(entry.parentPath, entry.name));
}

const browserFiles = [
  ...allFiles(path.join(buildDir, "static")),
  ...allFiles(path.join(buildDir, "server", "app")).filter(
    (file) => file.endsWith(".html") || file.endsWith(".rsc"),
  ),
];

// The real values, when they are set on this machine (never printed).
// Only on your own computer, from .env.local: GitHub has no keys, so there
// the check relies on the key names and the Claude key pattern above.
const realValues = KEY_NAMES.map((name) => process.env[name]).filter(
  (value) => value && value.length >= 8,
);

const problems = [];
for (const file of browserFiles) {
  const text = readFileSync(file, "utf8");
  for (const name of KEY_NAMES) {
    if (text.includes(name)) problems.push(`${file}: contains ${name}`);
  }
  if (CLAUDE_KEY_PATTERN.test(text)) {
    problems.push(`${file}: contains something that looks like a Claude key`);
  }
  if (realValues.some((value) => text.includes(value))) {
    problems.push(`${file}: contains the value of a secret key`);
  }
}

if (problems.length > 0) {
  console.error("Secrets found in files sent to the browser:");
  for (const problem of problems) console.error(`  ${problem}`);
  process.exit(1);
}

console.log(`No secrets in ${browserFiles.length} browser files.`);
