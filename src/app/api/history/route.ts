import { handleError, ok } from "@/lib/errors";
import { listHistory } from "@/lib/services/reading";
import { requireSession } from "@/lib/auth";
import { clampLimit } from "@/lib/pagination";

export async function GET(request: Request) {
  try {
    const session = await requireSession();
    const url = new URL(request.url);
    const posts = await listHistory(session.userId, clampLimit(url.searchParams.get("limit"), 50));
    return ok({ posts });
  } catch (error) {
    return handleError(error);
  }
}
