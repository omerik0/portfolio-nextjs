import { beforeEach, describe, expect, it, vi } from "vitest";

// Replace the real Claude call with a fake we control in each test.
vi.mock("@/lib/claude", () => ({ askClaude: vi.fn() }));
// Replace the real message counter (Upstash) with a fake too.
vi.mock("@/lib/rate-limit", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/rate-limit")>()),
  checkRateLimit: vi.fn(),
}));

import { askClaude } from "@/lib/claude";
import { checkRateLimit } from "@/lib/rate-limit";
import { POST } from "./route";

const askClaudeMock = vi.mocked(askClaude);
const checkRateLimitMock = vi.mocked(checkRateLimit);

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
    checkRateLimitMock.mockReset();
    checkRateLimitMock.mockResolvedValue(true);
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

  it("returns 429 when the visitor sent 10 messages this hour, without calling Claude", async () => {
    checkRateLimitMock.mockResolvedValue(false);

    const response = await POST(
      chatRequest({ messages: [{ role: "user", content: "Where does Omer study?" }] }),
    );

    expect(response.status).toBe(429);
    expect(await response.json()).toEqual({
      error: "You've reached the limit of 10 messages per hour. Please try again later.",
    });
    expect(askClaudeMock).not.toHaveBeenCalled();
  });

  it("returns 503 when the message counter is down, without calling Claude", async () => {
    checkRateLimitMock.mockRejectedValue(new Error("Upstash is down"));

    const response = await POST(
      chatRequest({ messages: [{ role: "user", content: "Where does Omer study?" }] }),
    );

    expect(response.status).toBe(503);
    expect(askClaudeMock).not.toHaveBeenCalled();
  });

  it("does not count invalid requests against the limit", async () => {
    await POST(chatRequest({ messages: [{ role: "user", content: "" }] }));

    expect(checkRateLimitMock).not.toHaveBeenCalled();
  });
});
