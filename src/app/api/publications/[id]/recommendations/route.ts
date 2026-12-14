import { handleError, ok, readJson } from "@/lib/errors";
import { recommendationSchema } from "@/lib/schemas";
import { addRecommendation, listRecommendations } from "@/lib/services/publications";
import { requireSession } from "@/lib/auth";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const recommendations = await listRecommendations(id);
    return ok({ recommendations });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const session = await requireSession();
    const { id } = await context.params;
    const body = recommendationSchema.parse(await readJson(request));
    const recommendations = await addRecommendation(session.userId, id, body.recommendedId, body.note);
    return ok({ recommendations }, 201);
  } catch (error) {
    return handleError(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await requireSession();
    const url = new URL(request.url);
    const pubId = url.searchParams.get("publicationId") ?? "";
    const recommendedId = url.searchParams.get("recommendedId") ?? "";
    const { removeRecommendation } = await import("@/lib/services/publications");
    const recommendations = await removeRecommendation(session.userId, pubId, recommendedId);
    return ok({ recommendations });
  } catch (error) {
    return handleError(error);
  }
}
