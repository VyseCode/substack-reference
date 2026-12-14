import { handleError, ok } from "@/lib/errors";
import { toggleBookmark } from "@/lib/services/posts";
import { requireSession } from "@/lib/auth";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const session = await requireSession();
    const { id } = await context.params;
    const result = await toggleBookmark(session.userId, id);
    return ok(result);
  } catch (error) {
    return handleError(error);
  }
}
