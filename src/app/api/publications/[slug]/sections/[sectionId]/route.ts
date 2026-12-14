import { handleError, ok, readJson } from "@/lib/errors";
import { patchSectionSchema } from "@/lib/schemas";
import { patchSection, deleteSection, getPublicationBySlug } from "@/lib/services/publications";
import { requireSession } from "@/lib/auth";
import { ApiError } from "@/lib/errors";

async function resolvePub(slug: string) {
  const publication = await getPublicationBySlug(slug);
  if (!publication) throw new ApiError("Publication not found.", 404);
  return publication;
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ slug: string; sectionId: string }> },
) {
  try {
    const session = await requireSession();
    const { slug, sectionId } = await context.params;
    const publication = await resolvePub(slug);
    const body = patchSectionSchema.parse(await readJson(request));
    const updated = await patchSection(session.userId, publication.id, sectionId, body);
    return ok({ publication: updated });
  } catch (error) {
    return handleError(error);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ slug: string; sectionId: string }> },
) {
  try {
    const session = await requireSession();
    const { slug, sectionId } = await context.params;
    const publication = await resolvePub(slug);
    const updated = await deleteSection(session.userId, publication.id, sectionId);
    return ok({ publication: updated });
  } catch (error) {
    return handleError(error);
  }
}
