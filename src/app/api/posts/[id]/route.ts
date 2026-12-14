import { handleError, ok, readJson } from "@/lib/errors";
import { patchPostSchema } from "@/lib/schemas";
import { getPostForEdit, getPublicPost, patchPost, deletePost } from "@/lib/services/posts";
import { getSession, requireSession } from "@/lib/auth";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const url = new URL(request.url);
    const session = await getSession();
    if (url.searchParams.get("edit") === "1") {
      const s = await requireSession();
      const post = await getPostForEdit(s.userId, id);
      return ok({ post });
    }
    const post = await getPublicPost(session?.userId ?? null, id);
    return ok({ post });
  } catch (error) {
    return handleError(error);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const session = await requireSession();
    const { id } = await context.params;
    const body = patchPostSchema.parse(await readJson(request));
    const post = await patchPost(session.userId, id, body as unknown as Record<string, unknown>);
    return ok({ post });
  } catch (error) {
    return handleError(error);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const session = await requireSession();
    const { id } = await context.params;
    await deletePost(session.userId, id);
    return ok({ deleted: true });
  } catch (error) {
    return handleError(error);
  }
}
