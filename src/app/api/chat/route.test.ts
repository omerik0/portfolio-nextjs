import { beforeEach, describe, expect, it, vi } from "vitest";

// Replace the real Claude call with a fake we control in each test.
vi.mock("@/lib/claude", () => ({ askClaude: vi.fn() }));

import { askClaude } from "@/lib/claude";
import { POST } from "./route";

const askClaudeMock = vi.mocked(askClaude);

function chatRequest(body: unknown) {
  return new Request("http://localhost/api/chat", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/chat", () => {
  beforeEach(() => {
    askClaudeMock.mockReset();
  });

  it("returns Claude's answer to a valid question", async () => {
    askClaudeMock.mockResolvedValue("Omer studies at HIT.");

    const response = await POST(
      chatRequest({ messages: [{ role: "user", content: "Where does Omer study?" }] }),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ reply: "Omer studies at HIT." });
  });

  it("returns 502 when Claude fails", async () => {
    askClaudeMock.mockRejectedValue(new Error("Claude is down"));

    const response = await POST(
      chatRequest({ messages: [{ role: "user", content: "Where does Omer study?" }] }),
    );

    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ error: "Something went wrong, try again" });
  });

  it("passes the whole conversation to Claude, not only the last question", async () => {
    askClaudeMock.mockResolvedValue("About 3 years.");
    const conversation = [
      { role: "user", content: "Where does Omer study?" },
      { role: "assistant", content: "At HIT." },
      { role: "user", content: "For how long?" },
    ];

    await POST(chatRequest({ messages: conversation }));

    expect(askClaudeMock).toHaveBeenCalledWith(conversation);
  });

  it("returns 400 for a question longer than 200 characters, without calling Claude", async () => {
    const response = await POST(
      chatRequest({ messages: [{ role: "user", content: "a".repeat(201) }] }),
    );

    expect(response.status).toBe(400);
    expect(askClaudeMock).not.toHaveBeenCalled();
  });

  it("returns 400 for an empty question, without calling Claude", async () => {
    const response = await POST(chatRequest({ messages: [{ role: "user", content: "  " }] }));

    expect(response.status).toBe(400);
    expect(askClaudeMock).not.toHaveBeenCalled();
  });

  it("returns 400 for a body that is not valid JSON, without calling Claude", async () => {
    const response = await POST(
      new Request("http://localhost/api/chat", { method: "POST", body: "not json" }),
    );

    expect(response.status).toBe(400);
    expect(askClaudeMock).not.toHaveBeenCalled();
  });
});
