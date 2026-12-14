import { handleError, ok, readJson } from "@/lib/errors";
import { recommendationSchema } from "@/lib/schemas";
import { addRecommendation, listRecommendations, removeRecommendation, getPublicationBySlug } from "@/lib/services/publications";
import { requireSession } from "@/lib/auth";
import { ApiError } from "@/lib/errors";

async function resolvePub(slug: string) {
  const publication = await getPublicationBySlug(slug);
  if (!publication) throw new ApiError("Publication not found.", 404);
  return publication;
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await context.params;
    const publication = await resolvePub(slug);
    const recommendations = await listRecommendations(publication.id);
    return ok({ recommendations });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  try {
    const session = await requireSession();
    const { slug } = await context.params;
    const publication = await resolvePub(slug);
    const body = recommendationSchema.parse(await readJson(request));
    const recommendations = await addRecommendation(session.userId, publication.id, body.recommendedId, body.note);
    return ok({ recommendations }, 201);
  } catch (error) {
    return handleError(error);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  try {
    const session = await requireSession();
    const { slug } = await context.params;
    const publication = await resolvePub(slug);
    const url = new URL(request.url);
    const recommendedId = url.searchParams.get("recommendedId") ?? "";
    const recommendations = await removeRecommendation(session.userId, publication.id, recommendedId);
    return ok({ recommendations });
  } catch (error) {
    return handleError(error);
  }
}
