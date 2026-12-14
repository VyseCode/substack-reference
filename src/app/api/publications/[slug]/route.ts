import { handleError, ok, readJson } from "@/lib/errors";
import { patchPublicationSchema } from "@/lib/schemas";
import { getPublicationBySlug, patchPublication, listRecommendations } from "@/lib/services/publications";
import { getActiveSubscription } from "@/lib/services/subscriptions";
import { getSession, requireSession } from "@/lib/auth";
import { ApiError } from "@/lib/errors";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await context.params;
    const publication = await getPublicationBySlug(slug);
    if (!publication) throw new ApiError("Publication not found.", 404);
    const session = await getSession();
    const [recommendations, subscription] = await Promise.all([
      listRecommendations(publication.id),
      getActiveSubscription(session?.userId ?? null, publication.id),
    ]);
    return ok({ publication, recommendations, subscription });
  } catch (error) {
    return handleError(error);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  try {
    const session = await requireSession();
    const { slug } = await context.params;
    const publication = await getPublicationBySlug(slug);
    if (!publication) throw new ApiError("Publication not found.", 404);
    const body = patchPublicationSchema.parse(await readJson(request));
    const updated = await patchPublication(session.userId, publication.id, body as unknown as Record<string, unknown>);
    return ok({ publication: updated });
  } catch (error) {
    return handleError(error);
  }
}
