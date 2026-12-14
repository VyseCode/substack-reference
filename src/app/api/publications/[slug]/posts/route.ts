import { handleError, ok } from "@/lib/errors";
import { getPublicationBySlug } from "@/lib/services/publications";
import { listPostsForPublication } from "@/lib/services/posts";
import { getSession } from "@/lib/auth";
import { clampLimit } from "@/lib/pagination";
import { ApiError } from "@/lib/errors";

export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await context.params;
    const publication = await getPublicationBySlug(slug);
    if (!publication) throw new ApiError("Publication not found.", 404);
    const url = new URL(request.url);
    const session = await getSession();
    const { posts, nextCursor } = await listPostsForPublication(session?.userId ?? null, publication.id, {
      section: url.searchParams.get("section") ?? undefined,
      tag: url.searchParams.get("tag") ?? undefined,
      limit: clampLimit(url.searchParams.get("limit"), 20),
      cursor: url.searchParams.get("cursor"),
    });
    return ok({ posts }, 200, { nextCursor });
  } catch (error) {
    return handleError(error);
  }
}
