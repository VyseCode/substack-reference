import { handleError, ok } from "@/lib/errors";
import { cancelSubscription } from "@/lib/services/subscriptions";
import { requireSession } from "@/lib/auth";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const session = await requireSession();
    const { id } = await context.params;
    const subscription = await cancelSubscription(session.userId, id);
    return ok({ subscription });
  } catch (error) {
    return handleError(error);
  }
}
