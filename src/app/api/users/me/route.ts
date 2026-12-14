import { handleError, ok, readJson } from "@/lib/errors";
import { patchUserSchema } from "@/lib/schemas";
import { patchUser } from "@/lib/services/users";
import { requireSession } from "@/lib/auth";

export async function PATCH(request: Request) {
  try {
    const session = await requireSession();
    const body = patchUserSchema.parse(await readJson(request));
    const user = await patchUser(session.userId, body);
    return ok({ user });
  } catch (error) {
    return handleError(error);
  }
}
