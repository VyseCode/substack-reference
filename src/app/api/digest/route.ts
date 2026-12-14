import { handleError, ok } from "@/lib/errors";
import { getDigest } from "@/lib/services/creative";
import { requireSession } from "@/lib/auth";

export async function GET() {
  try {
    const session = await requireSession();
    const digest = await getDigest(session.userId);
    return ok(digest);
  } catch (error) {
    return handleError(error);
  }
}
