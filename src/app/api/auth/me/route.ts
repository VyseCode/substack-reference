import { handleError, ok } from "@/lib/errors";
import { getSession } from "@/lib/auth";
import { getUserById } from "@/lib/services/users";

export async function GET() {
  try {
    const session = await getSession();
    if (!session) return ok({ user: null });
    const user = await getUserById(session.userId);
    return ok({ user });
  } catch (error) {
    return handleError(error);
  }
}
