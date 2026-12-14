import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";

const SCRIPT = path.resolve(import.meta.dirname, "check-no-secrets.mjs");

// Builds a fake ".next" folder with the given files inside it.
function fakeBuild(files: Record<string, string>) {
  const dir = mkdtempSync(path.join(tmpdir(), "next-build-"));
  for (const [file, content] of Object.entries(files)) {
    const full = path.join(dir, file);
    mkdirSync(path.dirname(full), { recursive: true });
    writeFileSync(full, content);
  }
  return dir;
}

// Runs the script on a folder. Only the env we pass is visible to it.
function check(dir: string, env: Record<string, string> = {}) {
  const result = spawnSync("node", [SCRIPT, dir], {
    encoding: "utf8",
    env: { PATH: process.env.PATH ?? "", NODE_ENV: "test", ...env },
  });
  return { code: result.status, output: result.stdout + result.stderr };
}

describe("check-no-secrets", () => {
  it("passes when the browser files have no secrets", () => {
    const dir = fakeBuild({
      "static/chunks/app.js": "console.log('hello')",
      "server/app/index.html": "<h1>Omer Maimon</h1>",
    });

    expect(check(dir).code).toBe(0);
  });

  it("fails when a key name shows up in a browser file", () => {
    const dir = fakeBuild({
      "static/chunks/app.js": "const k = 'ANTHROPIC_API_KEY'",
    });

    const { code, output } = check(dir);

    expect(code).toBe(1);
    expect(output).toContain("app.js");
  });

  it("fails when something that looks like a Claude key is in a page", () => {
    const dir = fakeBuild({
      "server/app/index.html": "<p>sk-ant-api03-abcdefghijklmnop</p>",
    });

    expect(check(dir).code).toBe(1);
  });

  it("fails when the real value of a key is in a browser file, without printing it", () => {
    const token = "fake-upstash-token-1234567890";
    const dir = fakeBuild({
      "static/chunks/app.js": `fetch(url, { token: "${token}" })`,
    });

    const { code, output } = check(dir, { UPSTASH_REDIS_REST_TOKEN: token });

    expect(code).toBe(1);
    expect(output).not.toContain(token);
  });

  it("ignores server code, which never reaches the browser", () => {
    const dir = fakeBuild({
      "server/app/api/chat/route.js": "process.env.ANTHROPIC_API_KEY",
    });

    expect(check(dir).code).toBe(0);
  });

  it("fails when there is no build to check", () => {
    const dir = path.join(tmpdir(), "no-such-build-folder");

    expect(check(dir).code).toBe(1);
  });
});
