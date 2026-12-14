"use client";

import { useState } from "react";
import type { Publication, Subscription } from "@/components/types";
import { Button, Field, Modal, TextInput, Badge } from "@/components/ui/primitives";
import { LockIcon, CheckIcon } from "@/components/icons";
import { apiPost } from "@/components/api";
import { money } from "@/lib/serialize";
import { TEST_CARDS } from "@/lib/adapters/payments";

export function SubscribeBox({
  publication,
  subscription,
  isOwner,
  onSubscribed,
  notify,
}: {
  publication: Publication;
  subscription: Subscription | null;
  isOwner: boolean;
  onSubscribed: (sub: Subscription) => void;
  notify: (msg: string, tone?: "success" | "error" | "info") => void;
}) {
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [billing, setBilling] = useState<"monthly" | "yearly">("monthly");
  const [card, setCard] = useState<string>(TEST_CARDS.success);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (isOwner) {
    return (
      <div className="rounded-lg border border-border-subtle bg-bg-hover px-4 py-3 text-sm text-text-secondary">
        This is your publication. Paid posts are fully visible to you.
      </div>
    );
  }

  if (subscription?.status === "active") {
    return (
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-success/30 bg-success-soft px-4 py-3 text-sm text-success">
        <CheckIcon size={16} />
        <span>
          Subscribed ({subscription.tier}
          {subscription.tier === "paid" ? ` · ${subscription.billing} · ${money(subscription.amountCents)}` : ""})
          {subscription.testCardLast4 ? ` · test card ••${subscription.testCardLast4}` : ""}
        </span>
        <Badge tone="success">Simulated billing</Badge>
      </div>
    );
  }

  async function subscribeFree() {
    setBusy(true);
    setError("");
    try {
      const data = await apiPost<{ subscription: Subscription }>("/api/subscriptions", {
        publicationId: publication.id,
        tier: "free",
      });
      onSubscribed(data.subscription);
      notify(`Subscribed to ${publication.name}`);
    } catch (e) {
      notify(e instanceof Error ? e.message : "Could not subscribe.", "error");
    } finally {
      setBusy(false);
    }
  }

  async function subscribePaid() {
    setBusy(true);
    setError("");
    try {
      const data = await apiPost<{ subscription: Subscription }>("/api/subscriptions", {
        publicationId: publication.id,
        tier: "paid",
        billing,
        testCard: card,
      });
      setCheckoutOpen(false);
      onSubscribed(data.subscription);
      notify(`Paid subscription active (simulated) — welcome to ${publication.name}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Checkout failed.");
    } finally {
      setBusy(false);
    }
  }

  const monthly = publication.tiers.monthlyCents;
  const yearly = publication.tiers.yearlyCents;

  return (
    <div className="rounded-xl border border-border-subtle bg-bg-panel p-5 shadow-sm">
      <p className="font-serif text-lg font-bold">Subscribe to {publication.name}</p>
      <p className="mt-1 text-sm text-text-secondary">
        Get every new post by email. Paid tiers unlock paid-only posts.
      </p>
      <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
        {publication.tiers.freeEnabled ? (
          <Button variant="secondary" className="flex-1" loading={busy} onClick={subscribeFree}>
            Subscribe free
          </Button>
        ) : null}
        {publication.tiers.paidEnabled ? (
          <Button className="flex-1" onClick={() => setCheckoutOpen(true)}>
            <LockIcon size={16} /> Go paid · {money(monthly)}/mo
          </Button>
        ) : null}
      </div>
      <p className="mt-3 text-[12px] text-text-muted">
        Payments are simulated — no real charge. Test cards are labeled at checkout.
      </p>

      <Modal open={checkoutOpen} onClose={() => setCheckoutOpen(false)} title={`Subscribe to ${publication.name}`}>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Billing period">
            <button
              type="button"
              role="radio"
              aria-checked={billing === "monthly"}
              onClick={() => setBilling("monthly")}
              className={`rounded-lg border px-3 py-3 text-left ${billing === "monthly" ? "border-accent bg-accent-soft" : "border-border-strong"}`}
            >
              <span className="block text-sm font-semibold">Monthly</span>
              <span className="text-sm text-text-secondary">{money(monthly)}/month</span>
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={billing === "yearly"}
              onClick={() => setBilling("yearly")}
              className={`rounded-lg border px-3 py-3 text-left ${billing === "yearly" ? "border-accent bg-accent-soft" : "border-border-strong"}`}
            >
              <span className="block text-sm font-semibold">Yearly</span>
              <span className="text-sm text-text-secondary">{money(yearly)}/year</span>
            </button>
          </div>
          <Field label="Test card number (simulated)" htmlFor="test-card" hint={`Use ${TEST_CARDS.success} to succeed, or ${TEST_CARDS.decline} to see a decline.`} error={error || undefined}>
            <TextInput id="test-card" value={card} onChange={(e) => setCard(e.target.value)} inputMode="numeric" autoComplete="off" />
          </Field>
          <div className="flex items-center gap-2 text-[13px] text-text-muted">
            <Badge tone="warning">Simulated checkout</Badge>
            <span>No real payment is processed. Amount: {money(billing === "yearly" ? yearly : monthly)}.</span>
          </div>
          <Button className="w-full" loading={busy} onClick={subscribePaid}>
            Pay {money(billing === "yearly" ? yearly : monthly)} (simulated)
          </Button>
        </div>
      </Modal>
    </div>
  );
}
