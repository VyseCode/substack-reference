import { cookies } from "next/headers";
import { ApiError, handleError, ok, readJson } from "@/lib/errors";
import { loginSchema } from "@/lib/schemas";
import { findUserByEmail, verifyPassword } from "@/lib/services/users";
import { publicUser } from "@/lib/serialize";
import { signSession, sessionCookieOptions, SESSION_COOKIE } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const body = loginSchema.parse(await readJson(request));
    const found = await findUserByEmail(body.email);
    if (!found) throw new ApiError("Invalid email or password.", 401);
    const valid = await verifyPassword(body.password, String(found.passwordHash ?? ""));
    if (!valid) throw new ApiError("Invalid email or password.", 401);
    const user = publicUser(found as unknown as Record<string, unknown>);
    const token = await signSession({ userId: user.id, email: user.email });
    const cookieStore = await cookies();
    cookieStore.set(SESSION_COOKIE, token, sessionCookieOptions());
    return ok({ user });
  } catch (error) {
    return handleError(error);
  }
}
