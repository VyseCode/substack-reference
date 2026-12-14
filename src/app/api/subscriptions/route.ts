import { handleError, ok, readJson } from "@/lib/errors";
import { subscribeSchema } from "@/lib/schemas";
import { subscribe, listMySubscriptions } from "@/lib/services/subscriptions";
import { requireSession } from "@/lib/auth";

export async function GET() {
  try {
    const session = await requireSession();
    const subscriptions = await listMySubscriptions(session.userId);
    return ok({ subscriptions });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireSession();
    const body = subscribeSchema.parse(await readJson(request));
    const subscription = await subscribe(session.userId, body);
    return ok({ subscription }, 201);
  } catch (error) {
    return handleError(error);
  }
}
