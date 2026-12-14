import { handleError, ok } from "@/lib/errors";
import { getAnalyticsSeries } from "@/lib/services/dashboard";
import { requireSession } from "@/lib/auth";

export async function GET(
  request: Request,
  context: { params: Promise<{ pubId: string }> },
) {
  try {
    const session = await requireSession();
    const { pubId } = await context.params;
    const url = new URL(request.url);
    const days = Number.parseInt(url.searchParams.get("days") ?? "30", 10);
    const series = await getAnalyticsSeries(session.userId, pubId, Number.isNaN(days) ? 30 : days);
    return ok({ series });
  } catch (error) {
    return handleError(error);
  }
}
