import type Anthropic from "@anthropic-ai/sdk";
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  askClaude,
  buildSystemPrompt,
  CLAUDE_TIMEOUT_MS,
  type ClaudeClient,
} from "./claude";
import { MAX_ANSWER_LENGTH } from "./validate-message";

// A fake Claude client: records what it was sent and returns a fixed answer.
function fakeClient(reply: Partial<Anthropic.Message>) {
  const calls: Anthropic.MessageCreateParamsNonStreaming[] = [];
  const requestOptions: unknown[] = [];
  const client: ClaudeClient = {
    messages: {
      create: async (params, options) => {
        calls.push(params);
        requestOptions.push(options);
        return {
          content: [{ type: "text", text: "Omer studies at HIT.", citations: null }],
          stop_reason: "end_turn",
          ...reply,
        } as Anthropic.Message;
      },
    },
  };
  return { client, calls, requestOptions };
}

describe("buildSystemPrompt", () => {
  it("includes the text about Omer", () => {
    const prompt = buildSystemPrompt("Omer loves football.");

    expect(prompt).toContain("Omer loves football.");
  });

  it("tells Claude to answer only from the text about Omer", () => {
    expect(buildSystemPrompt("x")).toMatch(/only.*information below/i);
  });

  it("tells Claude to politely refuse questions that are not about Omer", () => {
    expect(buildSystemPrompt("x")).toMatch(/not about Omer.*politely/i);
  });

  it("tells Claude to say it does not know when the answer is missing", () => {
    expect(buildSystemPrompt("x")).toMatch(/don't know/i);
  });

  it("tells Claude to answer in the language of the question", () => {
    expect(buildSystemPrompt("x")).toMatch(/same language/i);
  });
});

describe("askClaude", () => {
  it("returns Claude's answer", async () => {
    const { client } = fakeClient({});

    const reply = await askClaude([{ role: "user", content: "Where does Omer study?" }], {
      client,
      aboutMe: "Omer studies at HIT.",
    });

    expect(reply).toBe("Omer studies at HIT.");
  });

  it("sends the system prompt and the question to the Haiku model", async () => {
    const { client, calls } = fakeClient({});

    await askClaude([{ role: "user", content: "Where does Omer study?" }], {
      client,
      aboutMe: "Omer studies at HIT.",
    });

    expect(calls[0].model).toBe("claude-haiku-5-5");
    expect(calls[0].system).toContain("Omer studies at HIT.");
    expect(calls[0].messages).toEqual([{ role: "user", content: "Where does Omer study?" }]);
  });

  it("cuts an answer longer than 2,000 characters and adds ...", async () => {
    const longText = "a".repeat(2500);
    const { client } = fakeClient({
      content: [{ type: "text", text: longText, citations: null }],
    });

    const reply = await askClaude([{ role: "user", content: "Tell me everything" }], {
      client,
      aboutMe: "x",
    });

    expect(reply).toHaveLength(MAX_ANSWER_LENGTH);
    expect(reply.endsWith("...")).toBe(true);
  });

  it("throws when Claude refuses to answer", async () => {
    const { client } = fakeClient({ stop_reason: "refusal", content: [] });

    await expect(
      askClaude([{ role: "user", content: "hi" }], { client, aboutMe: "x" }),
    ).rejects.toThrow(/refused/);
  });

  it("uses content/about-me.md when no text about Omer is given", async () => {
    const { client, calls } = fakeClient({});
    const aboutMeFile = fs.readFileSync(path.join(process.cwd(), "content", "about-me.md"), "utf8");

    await askClaude([{ role: "user", content: "Where does Omer study?" }], { client });

    expect(calls[0].system).toContain(aboutMeFile);
  });

  it("gives Claude a time limit, so an answer that never comes becomes an error", async () => {
    const { client, requestOptions } = fakeClient({});

    await askClaude([{ role: "user", content: "hi" }], { client, aboutMe: "x" });

    expect(requestOptions[0]).toMatchObject({ timeout: CLAUDE_TIMEOUT_MS });
    expect(CLAUDE_TIMEOUT_MS).toBeLessThanOrEqual(30_000);
  });

  it("tries again at most once, so one question can't cost three long answers", async () => {
    const { client, requestOptions } = fakeClient({});

    await askClaude([{ role: "user", content: "hi" }], { client, aboutMe: "x" });

    expect(requestOptions[0]).toMatchObject({ maxRetries: 1 });
  });

  it("lets Claude write only a little more than the 2,000 characters we show", async () => {
    const { client, calls } = fakeClient({});

    await askClaude([{ role: "user", content: "hi" }], { client, aboutMe: "x" });

    expect(calls[0].max_tokens).toBeLessThanOrEqual(1500);
  });
});
