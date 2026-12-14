import { handleError, ok, readJson } from "@/lib/errors";
import { sectionSchema } from "@/lib/schemas";
import { addSection, getPublicationBySlug } from "@/lib/services/publications";
import { requireSession } from "@/lib/auth";
import { ApiError } from "@/lib/errors";

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  try {
    const session = await requireSession();
    const { slug } = await context.params;
    const publication = await getPublicationBySlug(slug);
    if (!publication) throw new ApiError("Publication not found.", 404);
    const body = sectionSchema.parse(await readJson(request));
    const updated = await addSection(session.userId, publication.id, body.name);
    return ok({ publication: updated }, 201);
  } catch (error) {
    return handleError(error);
  }
}
