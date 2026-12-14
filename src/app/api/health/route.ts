import { ok } from "@/lib/errors";

export async function GET() {
  return ok({ status: "ok", brand: "Stackpost", port: 4004 });
}
