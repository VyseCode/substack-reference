import { handleError, ok } from "@/lib/errors";
import { playEpisode } from "@/lib/services/creative";
import { requireSession } from "@/lib/auth";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await requireSession();
    const { id } = await context.params;
    const episode = await playEpisode(id);
    return ok({ episode });
  } catch (error) {
    return handleError(error);
  }
}
