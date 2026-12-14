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
});
