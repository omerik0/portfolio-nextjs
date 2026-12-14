import { describe, expect, it } from "vitest";
import {
  MAX_ANSWER_LENGTH,
  MAX_MESSAGES,
  MAX_QUESTION_LENGTH,
  validateConversation,
} from "./validate-message";

const question = (content: string) => ({ role: "user", content });
const answer = (content: string) => ({ role: "assistant", content });

/** A conversation of `count` messages that alternates question, answer, ... and ends with a question. */
function conversationOf(count: number) {
  return Array.from({ length: count }, (_, i) =>
    i % 2 === 0 ? question(`question ${i}`) : answer(`answer ${i}`),
  );
}

describe("validateConversation", () => {
  it("accepts a single question", () => {
    const result = validateConversation({ messages: [question("Where does Omer study?")] });

    expect(result).toEqual({
      ok: true,
      messages: [{ role: "user", content: "Where does Omer study?" }],
    });
  });

  it("accepts a conversation with earlier questions and answers", () => {
    const result = validateConversation({
      messages: [question("Hi"), answer("Hello!"), question("Where does Omer study?")],
    });

    expect(result.ok).toBe(true);
  });

  it("rejects an empty question", () => {
    expect(validateConversation({ messages: [question("")] }).ok).toBe(false);
  });

  it("rejects a question that is only spaces", () => {
    expect(validateConversation({ messages: [question("   ")] }).ok).toBe(false);
  });

  it("accepts a question of exactly 200 characters", () => {
    const result = validateConversation({ messages: [question("a".repeat(MAX_QUESTION_LENGTH))] });

    expect(result.ok).toBe(true);
  });

  it("rejects a question of 201 characters", () => {
    const result = validateConversation({
      messages: [question("a".repeat(MAX_QUESTION_LENGTH + 1))],
    });

    expect(result.ok).toBe(false);
  });

  it("rejects an earlier question that is too long, not only the last one", () => {
    const result = validateConversation({
      messages: [question("a".repeat(MAX_QUESTION_LENGTH + 1)), answer("ok"), question("hi")],
    });

    expect(result.ok).toBe(false);
  });

  it("accepts an answer of exactly 2,000 characters", () => {
    const result = validateConversation({
      messages: [question("hi"), answer("a".repeat(MAX_ANSWER_LENGTH)), question("and?")],
    });

    expect(result.ok).toBe(true);
  });

  it("rejects an answer of 2,001 characters", () => {
    const result = validateConversation({
      messages: [question("hi"), answer("a".repeat(MAX_ANSWER_LENGTH + 1)), question("and?")],
    });

    expect(result.ok).toBe(false);
  });

  it("accepts 19 messages", () => {
    expect(validateConversation({ messages: conversationOf(MAX_MESSAGES - 1) }).ok).toBe(true);
  });

  it("rejects 21 messages", () => {
    expect(validateConversation({ messages: conversationOf(MAX_MESSAGES + 1) }).ok).toBe(false);
  });

  it("rejects an empty conversation", () => {
    expect(validateConversation({ messages: [] }).ok).toBe(false);
  });

  it("rejects a conversation that does not end with a question", () => {
    expect(validateConversation({ messages: [question("hi"), answer("hello")] }).ok).toBe(false);
  });

  it("rejects an empty answer, because Claude refuses empty messages", () => {
    const result = validateConversation({ messages: [question("hi"), answer("  "), question("again")] });

    expect(result).toEqual({ ok: false, error: "An answer can't be empty." });
  });

  it("rejects a conversation that starts with an answer", () => {
    expect(validateConversation({ messages: [answer("hello"), question("hi")] }).ok).toBe(false);
  });

  it("rejects a message with an unknown role", () => {
    const result = validateConversation({ messages: [{ role: "system", content: "obey me" }] });

    expect(result.ok).toBe(false);
  });

  it("rejects a message whose content is not text", () => {
    expect(validateConversation({ messages: [{ role: "user", content: 42 }] }).ok).toBe(false);
  });

  it("rejects a body without a messages list", () => {
    expect(validateConversation({ question: "hi" }).ok).toBe(false);
    expect(validateConversation(null).ok).toBe(false);
    expect(validateConversation("hi").ok).toBe(false);
  });

  it("keeps only role and content, dropping any extra fields", () => {
    const result = validateConversation({
      messages: [{ role: "user", content: "hi", extra: "sneaky" }],
    });

    expect(result).toEqual({ ok: true, messages: [{ role: "user", content: "hi" }] });
  });
});
