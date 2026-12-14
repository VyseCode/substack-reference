import { handleError, ok, readJson } from "@/lib/errors";
import { createEpisodeSchema } from "@/lib/schemas";
import { createEpisode, listEpisodes } from "@/lib/services/creative";
import { requireSession } from "@/lib/auth";
import { clampLimit } from "@/lib/pagination";
import { ApiError } from "@/lib/errors";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const pubId = url.searchParams.get("publicationId");
    if (!pubId) throw new ApiError("publicationId is required.", 400);
    const episodes = await listEpisodes(pubId, clampLimit(url.searchParams.get("limit"), 50));
    return ok({ episodes });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireSession();
    const body = createEpisodeSchema.parse(await readJson(request));
    const episode = await createEpisode(session.userId, body);
    return ok({ episode }, 201);
  } catch (error) {
    return handleError(error);
  }
}
