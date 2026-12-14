import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { Publication, Subscription, User } from "@/lib/models";
import { ApiError } from "@/lib/errors";
import { idOf, iso } from "@/lib/serialize";
import { payments } from "@/lib/adapters/payments";
import { publish } from "@/lib/events";
import { bumpSubscriberCounts, dropSubscriberCounts } from "@/lib/services/publications";
import { creditReferral } from "@/lib/services/users";

export type SubscriptionDTO = {
  id: string;
  userId: string;
  publicationId: string;
  publicationName: string;
  publicationSlug: string;
  tier: string;
  billing: string;
  amountCents: number;
  status: string;
  testCardLast4: string;
  createdAt: string | null;
};

export async function subscribe(
  userId: string,
  input: { publicationId: string; tier: "free" | "paid"; billing: "monthly" | "yearly"; testCard?: string; referralCode?: string },
): Promise<SubscriptionDTO> {
  await connectDB();
  const pub = await Publication.findById(input.publicationId).lean();
  if (!pub) throw new ApiError("Publication not found.", 404);
  const pubRec = pub as unknown as Record<string, unknown>;
  if (idOf(pubRec.ownerId) === userId) throw new ApiError("You cannot subscribe to your own publication.", 400);
  const tiers = (pubRec.tiers ?? {}) as Record<string, unknown>;
  if (input.tier === "paid" && !Boolean(tiers.paidEnabled ?? true)) {
    throw new ApiError("Paid subscriptions are not enabled for this publication.", 400);
  }
  if (input.tier === "free" && !Boolean(tiers.freeEnabled ?? true)) {
    throw new ApiError("Free subscriptions are not enabled for this publication.", 400);
  }
  const existing = await Subscription.findOne({ userId, publicationId: input.publicationId, status: "active" }).lean();
  if (existing) throw new ApiError("You are already subscribed to this publication.", 409);

  let amountCents = 0;
  let last4 = "";
  if (input.tier === "paid") {
    amountCents = input.billing === "yearly"
      ? Number(tiers.yearlyCents ?? 8000)
      : Number(tiers.monthlyCents ?? 800);
    const result = await payments.charge({ amountCents, testCard: input.testCard });
    if (!result.ok) throw new ApiError(result.reason, 400, "payment_declined");
    last4 = result.last4;
  }

  const doc = await Subscription.create({
    userId: new mongoose.Types.ObjectId(userId),
    publicationId: new mongoose.Types.ObjectId(input.publicationId),
    tier: input.tier,
    billing: input.billing,
    amountCents,
    status: "active",
    testCardLast4: last4,
  });
  await bumpSubscriberCounts(input.publicationId, input.tier === "paid" ? 1 : 0);
  if (input.referralCode) await creditReferral(input.referralCode);
  publish({ type: "subscription.created", entity: "subscription", entityId: String(doc._id) });
  return {
    id: String(doc._id),
    userId,
    publicationId: input.publicationId,
    publicationName: String(pubRec.name ?? ""),
    publicationSlug: String(pubRec.slug ?? ""),
    tier: input.tier,
    billing: input.billing,
    amountCents,
    status: "active",
    testCardLast4: last4,
    createdAt: iso(doc.createdAt),
  };
}

export async function cancelSubscription(userId: string, subId: string): Promise<SubscriptionDTO> {
  await connectDB();
  const sub = await Subscription.findById(subId).lean();
  if (!sub || idOf(sub.userId) !== userId) throw new ApiError("Subscription not found.", 404);
  if (sub.status === "cancelled") throw new ApiError("Subscription is already cancelled.", 409);
  const updated = await Subscription.findByIdAndUpdate(subId, { $set: { status: "cancelled" } }, { new: true }).lean();
  await dropSubscriberCounts(idOf(sub.publicationId), sub.tier === "paid");
  publish({ type: "subscription.cancelled", entity: "subscription", entityId: subId });
  const pub = await Publication.findById(sub.publicationId).select("name slug").lean();
  return {
    id: subId,
    userId,
    publicationId: idOf(sub.publicationId),
    publicationName: pub ? String(pub.name ?? "") : "",
    publicationSlug: pub ? String(pub.slug ?? "") : "",
    tier: String(updated?.tier ?? sub.tier),
    billing: String(updated?.billing ?? sub.billing),
    amountCents: Number(updated?.amountCents ?? sub.amountCents ?? 0),
    status: "cancelled",
    testCardLast4: String(updated?.testCardLast4 ?? ""),
    createdAt: iso(updated?.createdAt),
  };
}

export async function listMySubscriptions(userId: string): Promise<SubscriptionDTO[]> {
  await connectDB();
  const subs = await Subscription.find({ userId }).sort({ createdAt: -1 }).limit(100).lean();
  if (subs.length === 0) return [];
  const pubIds = [...new Set(subs.map((s) => idOf(s.publicationId)))];
  const pubs = await Publication.find({ _id: { $in: pubIds } }).select("name slug").lean();
  const byId = new Map(pubs.map((p) => [idOf(p._id), p as unknown as Record<string, unknown>]));
  return subs.map((s) => {
    const pub = byId.get(idOf(s.publicationId));
    return {
      id: idOf(s._id),
      userId,
      publicationId: idOf(s.publicationId),
      publicationName: pub ? String(pub.name ?? "") : "",
      publicationSlug: pub ? String(pub.slug ?? "") : "",
      tier: String(s.tier),
      billing: String(s.billing),
      amountCents: Number(s.amountCents ?? 0),
      status: String(s.status),
      testCardLast4: String(s.testCardLast4 ?? ""),
      createdAt: iso(s.createdAt),
    };
  });
}

export async function getActiveSubscription(userId: string | null, publicationId: string): Promise<SubscriptionDTO | null> {
  if (!userId) return null;
  await connectDB();
  const sub = await Subscription.findOne({ userId, publicationId, status: "active" }).lean();
  if (!sub) return null;
  const pub = await Publication.findById(publicationId).select("name slug").lean();
  return {
    id: idOf(sub._id),
    userId,
    publicationId,
    publicationName: pub ? String(pub.name ?? "") : "",
    publicationSlug: pub ? String(pub.slug ?? "") : "",
    tier: String(sub.tier),
    billing: String(sub.billing),
    amountCents: Number(sub.amountCents ?? 0),
    status: String(sub.status),
    testCardLast4: String(sub.testCardLast4 ?? ""),
    createdAt: iso(sub.createdAt),
  };
}

export async function listPublicationSubscribers(userId: string, pubId: string, limit: number) {
  await connectDB();
  const pub = await Publication.findById(pubId).select("ownerId").lean();
  if (!pub || idOf(pub.ownerId) !== userId) throw new ApiError("Publication not found.", 404);
  const subs = await Subscription.find({ publicationId: pubId }).sort({ createdAt: -1 }).limit(limit).lean();
  if (subs.length === 0) return [];
  const userIds = [...new Set(subs.map((s) => idOf(s.userId)))];
  const users = await User.find({ _id: { $in: userIds } }).select("name email avatarColor").lean();
  const byId = new Map(users.map((u) => [idOf(u._id), u as unknown as Record<string, unknown>]));
  return subs.map((s) => {
    const u = byId.get(idOf(s.userId));
    return {
      id: idOf(s._id),
      userId: idOf(s.userId),
      name: u ? String(u.name ?? "") : "Unknown",
      email: u ? String(u.email ?? "") : "",
      avatarColor: u ? String(u.avatarColor ?? "#e8590c") : "#e8590c",
      tier: String(s.tier),
      billing: String(s.billing),
      amountCents: Number(s.amountCents ?? 0),
      status: String(s.status),
      createdAt: iso(s.createdAt),
    };
  });
}
