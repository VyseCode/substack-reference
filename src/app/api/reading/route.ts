import { handleError, ok, readJson } from "@/lib/errors";
import { markReadSchema } from "@/lib/schemas";
import { markRead } from "@/lib/services/reading";
import { requireSession } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const session = await requireSession();
    const body = markReadSchema.parse(await readJson(request));
    const result = await markRead(session.userId, body.postId);
    return ok(result);
  } catch (error) {
    return handleError(error);
  }
}
