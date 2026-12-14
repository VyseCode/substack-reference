import { handleError, ok } from "@/lib/errors";
import { searchPosts } from "@/lib/services/posts";
import { listPublications } from "@/lib/services/publications";
import { getSession } from "@/lib/auth";
import { clampLimit } from "@/lib/pagination";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const q = url.searchParams.get("q") ?? "";
    const limit = clampLimit(url.searchParams.get("limit"), 20);
    const session = await getSession();
    const [posts, publications] = await Promise.all([
      searchPosts(session?.userId ?? null, q, limit),
      q.trim().length >= 2 ? listPublications({ q, limit }) : Promise.resolve([]),
    ]);
    return ok({ posts, publications });
  } catch (error) {
    return handleError(error);
  }
}
