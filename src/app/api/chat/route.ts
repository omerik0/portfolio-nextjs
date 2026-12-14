import { askClaude, type ChatMessage } from "@/lib/claude";

const GENERIC_ERROR = "Something went wrong, try again";

export async function POST(request: Request) {
  const body = (await request.json()) as { messages: ChatMessage[] };

  try {
    const reply = await askClaude(body.messages);
    return Response.json({ reply });
  } catch (error) {
    console.error("Claude request failed:", error);
    return Response.json({ error: GENERIC_ERROR }, { status: 502 });
  }
}
