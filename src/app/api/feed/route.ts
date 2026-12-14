import { handleError, ok } from "@/lib/errors";
import { listFeed } from "@/lib/services/posts";
import { requireSession } from "@/lib/auth";
import { clampLimit } from "@/lib/pagination";

export async function GET(request: Request) {
  try {
    const session = await requireSession();
    const url = new URL(request.url);
    const { posts, nextCursor } = await listFeed(session.userId, {
      limit: clampLimit(url.searchParams.get("limit"), 20),
      cursor: url.searchParams.get("cursor"),
      tag: url.searchParams.get("tag") ?? undefined,
    });
    return ok({ posts }, 200, { nextCursor });
  } catch (error) {
    return handleError(error);
  }
}
