export const MAX_QUESTION_LENGTH = 200;
export const MAX_ANSWER_LENGTH = 2000;
export const MAX_MESSAGES = 20;

/** One message in the chat, as the browser sends it. */
export type ChatMessage = { role: "user" | "assistant"; content: string };

export type ValidationResult =
  | { ok: true; messages: ChatMessage[] }
  | { ok: false; error: string };

function fail(error: string): ValidationResult {
  return { ok: false, error };
}

/**
 * Checks the whole conversation the browser sent, not only the last question,
 * because anyone can skip the browser and send a fake conversation.
 */
export function validateConversation(body: unknown): ValidationResult {
  if (typeof body !== "object" || body === null || !("messages" in body)) {
    return fail("The request must contain a list of messages.");
  }
  const { messages } = body;
  if (!Array.isArray(messages) || messages.length === 0) {
    return fail("The request must contain a list of messages.");
  }
  if (messages.length > MAX_MESSAGES) {
    return fail(`A conversation can have at most ${MAX_MESSAGES} messages.`);
  }

  const clean: ChatMessage[] = [];
  for (const message of messages) {
    const role: unknown = message?.role;
    const content: unknown = message?.content;
    if (typeof content !== "string") {
      return fail("Every message must be text.");
    }
    if (role === "user") {
      if (content.trim() === "") return fail("A question can't be empty.");
      if (content.length > MAX_QUESTION_LENGTH) {
        return fail(`A question can be at most ${MAX_QUESTION_LENGTH} characters.`);
      }
    } else if (role === "assistant") {
      if (content.trim() === "") return fail("An answer can't be empty.");
      if (content.length > MAX_ANSWER_LENGTH) {
        return fail(`An answer can be at most ${MAX_ANSWER_LENGTH} characters.`);
      }
    } else {
      return fail("Every message must come from the visitor or the assistant.");
    }
    clean.push({ role, content });
  }

  if (clean[0].role !== "user" || clean[clean.length - 1].role !== "user") {
    return fail("A conversation must start and end with a question.");
  }
  return { ok: true, messages: clean };
}

/**
 * The end of the conversation that fits in MAX_MESSAGES, starting with a question.
 * The browser sends only this, so a long chat still passes the check above,
 * and Claude remembers the last questions and answers.
 */
export function recentMessages(messages: ChatMessage[]): ChatMessage[] {
  const recent = messages.slice(-MAX_MESSAGES);
  const firstQuestion = recent.findIndex((message) => message.role === "user");
  return recent.slice(firstQuestion);
}
