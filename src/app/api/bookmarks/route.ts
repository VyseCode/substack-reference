import { handleError, ok } from "@/lib/errors";
import { listBookmarks } from "@/lib/services/posts";
import { requireSession } from "@/lib/auth";
import { clampLimit } from "@/lib/pagination";

export async function GET(request: Request) {
  try {
    const session = await requireSession();
    const url = new URL(request.url);
    const posts = await listBookmarks(session.userId, clampLimit(url.searchParams.get("limit"), 50));
    return ok({ posts });
  } catch (error) {
    return handleError(error);
  }
}
