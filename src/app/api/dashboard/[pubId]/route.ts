import { handleError, ok } from "@/lib/errors";
import { getDashboardStats, listMyPublications } from "@/lib/services/dashboard";
import { listOwnerPosts } from "@/lib/services/posts";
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
    const [stats, posts, myPublications] = await Promise.all([
      getDashboardStats(session.userId, pubId),
      listOwnerPosts(session.userId, pubId, clampLimit(url.searchParams.get("limit"), 50)),
      listMyPublications(session.userId),
    ]);
    return ok({ stats, posts, myPublications });
  } catch (error) {
    return handleError(error);
  }
}
