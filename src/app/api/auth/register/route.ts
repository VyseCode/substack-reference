import { cookies } from "next/headers";
import { handleError, ok, readJson } from "@/lib/errors";
import { registerSchema } from "@/lib/schemas";
import { createUser } from "@/lib/services/users";
import { signSession, sessionCookieOptions, SESSION_COOKIE } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const body = registerSchema.parse(await readJson(request));
    const user = await createUser(body);
    const token = await signSession({ userId: user.id, email: user.email });
    const cookieStore = await cookies();
    cookieStore.set(SESSION_COOKIE, token, sessionCookieOptions());
    return ok({ user }, 201);
  } catch (error) {
    return handleError(error);
  }
}
