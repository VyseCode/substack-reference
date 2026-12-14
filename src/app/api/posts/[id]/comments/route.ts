import { handleError, ok, readJson } from "@/lib/errors";
import { commentSchema } from "@/lib/schemas";
import { addComment, listComments } from "@/lib/services/comments";
import { requireSession } from "@/lib/auth";
import { clampLimit } from "@/lib/pagination";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const url = new URL(request.url);
    const comments = await listComments(id, clampLimit(url.searchParams.get("limit"), 100));
    return ok({ comments });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const session = await requireSession();
    const { id } = await context.params;
    const body = commentSchema.parse(await readJson(request));
    const comment = await addComment(session.userId, id, body.body);
    return ok({ comment }, 201);
  } catch (error) {
    return handleError(error);
  }
}
