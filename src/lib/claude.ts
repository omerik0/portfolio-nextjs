import fs from "node:fs";
import path from "node:path";
import Anthropic from "@anthropic-ai/sdk";
import { MAX_ANSWER_LENGTH } from "./validate-message";

export const MODEL = "claude-haiku-5-5";
/** How long to wait for Claude before giving up. Without it a stuck answer waits minutes. */
export const CLAUDE_TIMEOUT_MS = 30_000;

/** One message in the chat, as the browser sends it. */
export type ChatMessage = { role: "user" | "assistant"; content: string };

/** The part of the Claude client we use. Tests pass a fake one. */
export type ClaudeClient = {
  messages: {
    create: (
      params: Anthropic.MessageCreateParamsNonStreaming,
      options?: { timeout?: number; maxRetries?: number },
    ) => Promise<Anthropic.Message>;
  };
};

/** The instructions Claude gets before the conversation. */
export function buildSystemPrompt(aboutMe: string): string {
  return `You are the chat assistant on Omer Maimon's portfolio website. Visitors ask you questions about Omer.

Rules:
- Answer using only the information below about Omer. Do not invent anything.
- If the answer is not in the information below, say you don't know, and suggest contacting Omer by email.
- If a question is not about Omer (for example general knowledge, coding help or writing tasks), politely refuse in one sentence and suggest asking something about Omer instead.
- Answer in the same language the visitor used.
- Keep answers short: up to three short paragraphs, plain text, no markdown.

Information about Omer:
${aboutMe}`;
}

function readAboutMe(): string {
  return fs.readFileSync(path.join(process.cwd(), "content", "about-me.md"), "utf8");
}

function shorten(text: string): string {
  // Same limit the backend checks, so our own answers always pass on the next question.
  if (text.length <= MAX_ANSWER_LENGTH) return text;
  return text.slice(0, MAX_ANSWER_LENGTH - 3) + "...";
}

/** Sends the conversation to Claude and returns its answer as plain text. */
export async function askClaude(
  messages: ChatMessage[],
  options: { client?: ClaudeClient; aboutMe?: string } = {},
): Promise<string> {
  const client = options.client ?? new Anthropic();
  const aboutMe = options.aboutMe ?? readAboutMe();

  const response = await client.messages.create(
    {
      model: MODEL,
      // 2,000 characters are about 600 tokens in English and more in Hebrew,
      // plus a little thinking. Anything beyond that would be cut and still paid for.
      max_tokens: 1500,
      output_config: { effort: "low" },
      system: buildSystemPrompt(aboutMe),
      messages,
    },
    // One retry covers a short hiccup at Anthropic. More would multiply the cost and the wait.
    { timeout: CLAUDE_TIMEOUT_MS, maxRetries: 1 },
  );

  if (response.stop_reason === "refusal") {
    throw new Error("Claude refused to answer");
  }

  const text = response.content
    .filter((block): block is Anthropic.TextBlock => block.type === "text")
    .map((block) => block.text)
    .join("")
    .trim();

  return shorten(text);
}
