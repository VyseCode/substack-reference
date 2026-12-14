import { handleError, ok, readJson } from "@/lib/errors";
import { z } from "zod";
import { markSeriesProgress } from "@/lib/services/creative";
import { requireSession } from "@/lib/auth";

const schema = z.object({ postId: z.string().regex(/^[a-f\d]{24}$/i) }).strict();

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const session = await requireSession();
    const { id } = await context.params;
    const body = schema.parse(await readJson(request));
    const result = await markSeriesProgress(session.userId, id, body.postId);
    return ok(result);
  } catch (error) {
    return handleError(error);
  }
}
