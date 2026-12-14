import { NextResponse } from "next/server";
import { ZodError } from "zod";

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status = 400,
    public readonly code?: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export function ok<T>(data: T, status = 200, meta?: Record<string, unknown>) {
  return NextResponse.json(
    meta ? { ok: true, data, meta } : { ok: true, data },
    { status },
  );
}

export function fail(message: string, status = 400, code?: string) {
  return NextResponse.json(
    { ok: false, error: { code: code ?? defaultCode(status), message } },
    { status },
  );
}

function defaultCode(status: number): string {
  switch (status) {
    case 400: return "bad_request";
    case 401: return "unauthorized";
    case 403: return "forbidden";
    case 404: return "not_found";
    case 409: return "conflict";
    case 410: return "gone";
    case 429: return "rate_limited";
    case 503: return "unavailable";
    default: return "error";
  }
}

export function handleError(error: unknown) {
  if (error instanceof ApiError) {
    return fail(error.message, error.status, error.code);
  }
  if (error instanceof ZodError) {
    const first = error.issues[0];
    return fail(first?.message ?? "Invalid input", 400, "validation");
  }
  if (error && typeof error === "object" && "code" in error && (error as { code?: unknown }).code === 11000) {
    return fail("That value is already in use.", 409, "conflict");
  }
  if (error && typeof error === "object" && "name" in error && (error as { name?: unknown }).name === "ValidationError") {
    return fail("The record did not pass validation.", 400, "validation");
  }
  if (error && typeof error === "object" && "name" in error && (error as { name?: unknown }).name === "CastError") {
    return fail("Invalid identifier.", 400, "bad_request");
  }
  if (error && typeof error === "object" && "name" in error && (error as { name?: unknown }).name === "MongoServerSelectionError") {
    return fail("Database is unavailable. Check that MongoDB is running.", 503, "unavailable");
  }
  console.error("[api] unexpected error:", error);
  return fail("Something went wrong. Please try again.", 500, "error");
}

export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new ApiError("Request body must be valid JSON.", 400);
  }
}
