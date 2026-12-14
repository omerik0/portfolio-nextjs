import { askClaude } from "@/lib/claude";
import { checkRateLimit, MESSAGES_PER_HOUR } from "@/lib/rate-limit";
import { validateConversation } from "@/lib/validate-message";

const GENERIC_ERROR = "Something went wrong, try again";
const LIMIT_ERROR = `You've reached the limit of ${MESSAGES_PER_HOUR} messages per hour. Please try again later.`;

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

  let allowed: boolean;
  try {
    allowed = await checkRateLimit(request);
  } catch (error) {
    // Without the counter there is no protection on spending, so don't call Claude.
    console.error("Message counter failed:", error);
    return Response.json({ error: GENERIC_ERROR }, { status: 503 });
  }
  if (!allowed) {
    return Response.json({ error: LIMIT_ERROR }, { status: 429 });
  }

  try {
    const reply = await askClaude(result.messages);
    return Response.json({ reply });
  } catch (error) {
    console.error("Claude request failed:", error);
    return Response.json({ error: GENERIC_ERROR }, { status: 502 });
  }
}
