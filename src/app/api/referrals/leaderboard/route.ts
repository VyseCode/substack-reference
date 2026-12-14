import { handleError, ok } from "@/lib/errors";
import { getReferralLeaderboard } from "@/lib/services/creative";
import { clampLimit } from "@/lib/pagination";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const leaderboard = await getReferralLeaderboard(clampLimit(url.searchParams.get("limit"), 20));
    return ok({ leaderboard });
  } catch (error) {
    return handleError(error);
  }
}
