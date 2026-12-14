import { handleError, ok } from "@/lib/errors";
import { listPublicationSubscribers } from "@/lib/services/subscriptions";
import { requireSession } from "@/lib/auth";
import { clampLimit } from "@/lib/pagination";

export async function GET(
  request: Request,
  context: { params: Promise<{ pubId: string }> },
) {
  try {
    const session = await requireSession();
    const { pubId } = await context.params;
    const url = new URL(request.url);
    const subscribers = await listPublicationSubscribers(session.userId, pubId, clampLimit(url.searchParams.get("limit"), 100));
    return ok({ subscribers });
  } catch (error) {
    return handleError(error);
  }
}
