import { handleError, ok } from "@/lib/errors";
import { getStreak } from "@/lib/services/reading";
import { requireSession } from "@/lib/auth";

export async function GET() {
  try {
    const session = await requireSession();
    const streak = await getStreak(session.userId);
    return ok(streak);
  } catch (error) {
    return handleError(error);
  }
}
