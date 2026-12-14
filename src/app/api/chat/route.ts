import { askClaude } from "@/lib/claude";
import { validateConversation } from "@/lib/validate-message";

const GENERIC_ERROR = "Something went wrong, try again";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "The request is not valid JSON." }, { status: 400 });
  }

  const result = validateConversation(body);
  if (!result.ok) {
    return Response.json({ error: result.error }, { status: 400 });
  }

  try {
    const reply = await askClaude(result.messages);
    return Response.json({ reply });
  } catch (error) {
    console.error("Claude request failed:", error);
    return Response.json({ error: GENERIC_ERROR }, { status: 502 });
  }
}
