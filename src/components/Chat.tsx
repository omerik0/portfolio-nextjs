"use client";

import { useState, type FormEvent } from "react";
import type { ChatMessage } from "@/lib/claude";
import { MAX_QUESTION_LENGTH } from "@/lib/validate-message";

const GENERIC_ERROR = "Something went wrong, try again";

export function Chat() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [question, setQuestion] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const canSend = question.trim() !== "" && !isTyping;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSend) return;
    const conversation: ChatMessage[] = [...messages, { role: "user", content: question }];
    setMessages(conversation);
    setQuestion("");
    setError(null);
    setIsTyping(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ messages: conversation }),
      });
      const data = (await response.json()) as { reply?: string; error?: string };

      if (!response.ok || !data.reply) {
        setError(data.error ?? GENERIC_ERROR);
        return;
      }
      setMessages([...conversation, { role: "assistant", content: data.reply }]);
    } catch {
      setError(GENERIC_ERROR);
    } finally {
      setIsTyping(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <ul className="flex flex-col gap-3">
        {messages.map((message, index) => (
          <li
            key={index}
            dir="auto"
            className={
              message.role === "user"
                ? "self-end rounded-lg bg-zinc-700 px-4 py-2 text-white"
                : "self-start whitespace-pre-line rounded-lg bg-zinc-100 px-4 py-2 text-zinc-900"
            }
          >
            {message.content}
          </li>
        ))}
        {isTyping && <li className="self-start text-zinc-500">Typing...</li>}
      </ul>

      {error && (
        <p role="alert" className="text-red-600">
          {error}
        </p>
      )}

      <form onSubmit={handleSubmit} className="flex gap-2">
        <label htmlFor="question" className="sr-only">
          Your question
        </label>
        <input
          id="question"
          dir="auto"
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          maxLength={MAX_QUESTION_LENGTH}
          aria-describedby="question-counter"
          placeholder="What did Omer study?"
          className="flex-1 rounded-md border border-zinc-300 px-3 py-2"
        />
        <button
          type="submit"
          disabled={!canSend}
          className="rounded-md bg-zinc-900 px-4 py-2 text-white disabled:opacity-50"
        >
          Send
        </button>
      </form>
      <p id="question-counter" className="text-right text-sm text-zinc-500">
        {question.length}/{MAX_QUESTION_LENGTH}
      </p>
    </div>
  );
}
