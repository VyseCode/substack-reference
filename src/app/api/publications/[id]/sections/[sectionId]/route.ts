import { handleError, ok, readJson } from "@/lib/errors";
import { patchSectionSchema } from "@/lib/schemas";
import { patchSection, deleteSection } from "@/lib/services/publications";
import { requireSession } from "@/lib/auth";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string; sectionId: string }> },
) {
  try {
    const session = await requireSession();
    const { id, sectionId } = await context.params;
    const body = patchSectionSchema.parse(await readJson(request));
    const publication = await patchSection(session.userId, id, sectionId, body);
    return ok({ publication });
  } catch (error) {
    return handleError(error);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string; sectionId: string }> },
) {
  try {
    const session = await requireSession();
    const { id, sectionId } = await context.params;
    const publication = await deleteSection(session.userId, id, sectionId);
    return ok({ publication });
  } catch (error) {
    return handleError(error);
  }
}
