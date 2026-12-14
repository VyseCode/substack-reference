"use client";

type Envelope<T> = { ok: boolean; data: T; meta?: Record<string, unknown> };

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    credentials: "same-origin",
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    ...init,
  });
  const body = (await res.json().catch(() => null)) as Envelope<T> | { ok: false; error: { code: string; message: string } } | null;
  if (!res.ok || !body || body.ok === false) {
    const message = body && "error" in body ? body.error.message : `Request failed (${res.status})`;
    throw new Error(message);
  }
  return (body as Envelope<T>).data;
}

export function apiGet<T>(path: string): Promise<T> {
  return apiFetch<T>(path, { method: "GET" });
}

export function apiPost<T>(path: string, payload?: unknown): Promise<T> {
  return apiFetch<T>(path, { method: "POST", body: JSON.stringify(payload ?? {}) });
}

export function apiPatch<T>(path: string, payload: unknown): Promise<T> {
  return apiFetch<T>(path, { method: "PATCH", body: JSON.stringify(payload) });
}

export function apiDelete<T>(path: string): Promise<T> {
  return apiFetch<T>(path, { method: "DELETE" });
}
