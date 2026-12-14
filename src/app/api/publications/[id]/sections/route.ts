import { handleError, ok, readJson } from "@/lib/errors";
import { sectionSchema } from "@/lib/schemas";
import { addSection } from "@/lib/services/publications";
import { requireSession } from "@/lib/auth";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const session = await requireSession();
    const { id } = await context.params;
    const body = sectionSchema.parse(await readJson(request));
    const publication = await addSection(session.userId, id, body.name);
    return ok({ publication }, 201);
  } catch (error) {
    return handleError(error);
  }
}
