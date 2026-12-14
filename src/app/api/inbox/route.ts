import { handleError, ok } from "@/lib/errors";
import { listInbox } from "@/lib/services/reading";
import { requireSession } from "@/lib/auth";
import { clampLimit } from "@/lib/pagination";

export async function GET(request: Request) {
  try {
    const session = await requireSession();
    const url = new URL(request.url);
    const result = await listInbox(session.userId, clampLimit(url.searchParams.get("limit"), 50));
    return ok(result);
  } catch (error) {
    return handleError(error);
  }
}
