/**
 * Simulated email adapter: writes to an in-memory outbox surfaced in the
 * Digest view. No real mail is ever sent.
 */
export type OutboxMessage = {
  to: string;
  subject: string;
  bodyPreview: string;
  at: string;
  simulated: true;
};

const outbox: OutboxMessage[] = [];

export interface EmailAdapter {
  send(msg: Omit<OutboxMessage, "at" | "simulated">): Promise<OutboxMessage>;
  list(): OutboxMessage[];
}

class SimulatedEmailAdapter implements EmailAdapter {
  async send(msg: Omit<OutboxMessage, "at" | "simulated">): Promise<OutboxMessage> {
    const full: OutboxMessage = { ...msg, at: new Date().toISOString(), simulated: true };
    outbox.unshift(full);
    return full;
  }
  list(): OutboxMessage[] {
    return [...outbox];
  }
}

export const email: EmailAdapter = new SimulatedEmailAdapter();
