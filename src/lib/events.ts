export type DomainEvent = {
  type: string;
  entity: string;
  entityId?: string;
  version: number;
  occurredAt: string;
  clientMutationId?: string;
  payload?: Record<string, unknown>;
};

export function publish(event: Omit<DomainEvent, "occurredAt" | "version"> & { version?: number }): DomainEvent {
  const full: DomainEvent = {
    ...event,
    version: event.version ?? 1,
    occurredAt: new Date().toISOString(),
  };
  // Realtime seam: currently a logged no-op. Later fans out to SSE/WebSocket
  // gateway without touching services or routes.
  if (process.env.NODE_ENV !== "production") {
    console.debug("[event]", full.type, full.entity, full.entityId ?? "");
  }
  return full;
}
