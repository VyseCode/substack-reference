import { handleError, ok, readJson } from "@/lib/errors";
import { createAbTestSchema } from "@/lib/schemas";
import { createAbTest, listAbTests } from "@/lib/services/creative";
import { requireSession } from "@/lib/auth";
import { ApiError } from "@/lib/errors";

export async function GET(request: Request) {
  try {
    const session = await requireSession();
    const url = new URL(request.url);
    const pubId = url.searchParams.get("publicationId");
    if (!pubId) throw new ApiError("publicationId is required.", 400);
    const tests = await listAbTests(session.userId, pubId);
    return ok({ tests });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireSession();
    const body = createAbTestSchema.parse(await readJson(request));
    const test = await createAbTest(session.userId, body);
    return ok({ test }, 201);
  } catch (error) {
    return handleError(error);
  }
}
