import { handleError, ok, readJson } from "@/lib/errors";
import { createSeriesSchema } from "@/lib/schemas";
import { createSeries, listSeriesForPublication } from "@/lib/services/creative";
import { getSession, requireSession } from "@/lib/auth";
import { ApiError } from "@/lib/errors";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const pubId = url.searchParams.get("publicationId");
    if (!pubId) throw new ApiError("publicationId is required.", 400);
    const session = await getSession();
    const series = await listSeriesForPublication(session?.userId ?? null, pubId);
    return ok({ series });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireSession();
    const body = createSeriesSchema.parse(await readJson(request));
    const created = await createSeries(session.userId, body);
    return ok({ series: created }, 201);
  } catch (error) {
    return handleError(error);
  }
}
