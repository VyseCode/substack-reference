import { handleError, ok } from "@/lib/errors";
import { deleteComment } from "@/lib/services/comments";
import { requireSession } from "@/lib/auth";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string; commentId: string }> },
) {
  try {
    const session = await requireSession();
    const { commentId } = await context.params;
    await deleteComment(session.userId, commentId);
    return ok({ deleted: true });
  } catch (error) {
    return handleError(error);
  }
}
