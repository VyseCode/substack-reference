/**
 * Simulated payment adapter. Real product would call Stripe etc.
 * Test cards (labeled in UI): 4242… succeeds, 4000…0002 declines.
 * Amounts are integer cents — never floats.
 */
export interface PaymentAdapter {
  charge(input: { amountCents: number; testCard?: string }): Promise<
    | { ok: true; last4: string; simulated: true }
    | { ok: false; reason: string }
  >;
}

export const TEST_CARDS = {
  success: "4242 4242 4242 4242",
  decline: "4000 0000 0000 0002",
} as const;

export class SimulatedPaymentAdapter implements PaymentAdapter {
  async charge(input: { amountCents: number; testCard?: string }) {
    const digits = (input.testCard ?? TEST_CARDS.success).replace(/\D/g, "");
    if (digits.endsWith("0002")) {
      return { ok: false as const, reason: "Your test card was declined (simulated)." };
    }
    if (digits.length < 12) {
      return { ok: false as const, reason: "Enter a valid test card number." };
    }
    return { ok: true as const, last4: digits.slice(-4), simulated: true as const };
  }
}

export const payments: PaymentAdapter = new SimulatedPaymentAdapter();
