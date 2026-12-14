import { execSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = path.resolve(import.meta.dirname, "..");
const SECRET_KEYS = ["ANTHROPIC_API_KEY", "UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN"];

describe("env files", () => {
  it("git keeps no .env file except .env.example", () => {
    const tracked = execSync("git ls-files", { cwd: ROOT, encoding: "utf8" }).split("\n");

    const envFiles = tracked.filter((file) => path.basename(file).startsWith(".env"));

    expect(envFiles).toEqual([".env.example"]);
  });

  it(".env.example lists every secret key, with no value", () => {
    const example = readFileSync(path.join(ROOT, ".env.example"), "utf8");

    for (const key of SECRET_KEYS) {
      expect(example).toMatch(new RegExp(`^${key}=$`, "m"));
    }
  });

  it("no variable starts with NEXT_PUBLIC_, so nothing secret is sent to the browser", () => {
    const example = readFileSync(path.join(ROOT, ".env.example"), "utf8");
    const sourceFiles = readdirSync(path.join(ROOT, "src"), { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => path.join(entry.parentPath, entry.name));

    expect(example).not.toContain("NEXT_PUBLIC_");
    for (const file of sourceFiles) {
      expect(readFileSync(file, "utf8"), file).not.toContain("NEXT_PUBLIC_");
    }
  });
});
