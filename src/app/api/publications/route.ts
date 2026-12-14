import { handleError, ok, readJson } from "@/lib/errors";
import { createPublicationSchema } from "@/lib/schemas";
import { createPublication, listPublications, listTopics } from "@/lib/services/publications";
import { requireSession } from "@/lib/auth";
import { clampLimit } from "@/lib/pagination";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const limit = clampLimit(url.searchParams.get("limit"), 50);
    const q = url.searchParams.get("q") ?? undefined;
    const topic = url.searchParams.get("topic") ?? undefined;
    const [publications, topics] = await Promise.all([
      listPublications({ q, topic, limit }),
      listTopics(),
    ]);
    return ok({ publications, topics });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireSession();
    const body = createPublicationSchema.parse(await readJson(request));
    const publication = await createPublication(session.userId, body);
    return ok({ publication }, 201);
  } catch (error) {
    return handleError(error);
  }
}
