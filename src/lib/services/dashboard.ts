import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { AnalyticsDay, Post, Publication, Subscription } from "@/lib/models";
import { ApiError } from "@/lib/errors";
import { idOf } from "@/lib/serialize";

export type DashboardStats = {
  publicationId: string;
  subscriberCount: number;
  paidSubscriberCount: number;
  freeSubscriberCount: number;
  mrrCents: number;
  totalViews: number;
  totalOpens: number;
  openRate: number;
  postCount: number;
  publishedCount: number;
};

export async function getDashboardStats(userId: string, pubId: string): Promise<DashboardStats> {
  await connectDB();
  const pub = await Publication.findById(pubId).lean();
  if (!pub || idOf(pub.ownerId) !== userId) throw new ApiError("Publication not found.", 404);
  const pubRec = pub as unknown as Record<string, unknown>;
  const tiers = (pubRec.tiers ?? {}) as Record<string, unknown>;
  const monthly = Number(tiers.monthlyCents ?? 800);
  const yearlyMonthlyEquiv = Math.round(Number(tiers.yearlyCents ?? 8000) / 12);

  const [paidSubs, posts] = await Promise.all([
    Subscription.find({ publicationId: pubId, status: "active", tier: "paid" }).select("billing amountCents").lean(),
    Post.find({ publicationId: pubId }).select("status viewCount openCount").lean(),
  ]);
  let mrrCents = 0;
  for (const s of paidSubs) {
    mrrCents += s.billing === "yearly" ? yearlyMonthlyEquiv : Number(s.amountCents ?? monthly);
  }
  let totalViews = 0;
  let totalOpens = 0;
  let publishedCount = 0;
  for (const p of posts) {
    totalViews += Number(p.viewCount ?? 0);
    totalOpens += Number(p.openCount ?? 0);
    if (p.status === "published") publishedCount += 1;
  }
  const subscriberCount = Number(pubRec.subscriberCount ?? 0);
  const paidSubscriberCount = Number(pubRec.paidSubscriberCount ?? 0);
  return {
    publicationId: pubId,
    subscriberCount,
    paidSubscriberCount,
    freeSubscriberCount: Math.max(0, subscriberCount - paidSubscriberCount),
    mrrCents,
    totalViews,
    totalOpens,
    openRate: totalViews > 0 ? Math.round((totalOpens / Math.max(1, totalViews)) * 1000) / 10 : 0,
    postCount: posts.length,
    publishedCount,
  };
}

export type AnalyticsPoint = { day: string; views: number; opens: number; newSubs: number };

export async function getAnalyticsSeries(userId: string, pubId: string, days = 30): Promise<AnalyticsPoint[]> {
  await connectDB();
  const pub = await Publication.findById(pubId).select("ownerId").lean();
  if (!pub || idOf(pub.ownerId) !== userId) throw new ApiError("Publication not found.", 404);
  const clamped = Math.min(90, Math.max(1, days));
  const since = new Date(Date.now() - clamped * 86400000).toISOString().slice(0, 10);
  const docs = await AnalyticsDay.find({ publicationId: pubId, day: { $gte: since } }).sort({ day: 1 }).lean();
  const byDay = new Map(docs.map((d) => [String(d.day), d]));
  const points: AnalyticsPoint[] = [];
  for (let i = clamped - 1; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10);
    const row = byDay.get(d);
    points.push({
      day: d,
      views: row ? Number(row.views ?? 0) : 0,
      opens: row ? Number(row.opens ?? 0) : 0,
      newSubs: row ? Number(row.newSubs ?? 0) : 0,
    });
  }
  return points;
}

export async function listMyPublications(userId: string) {
  await connectDB();
  const docs = await Publication.find({ ownerId: userId }).sort({ createdAt: -1 }).limit(50).lean();
  return docs.map((d) => {
    const r = d as unknown as Record<string, unknown>;
    return {
      id: idOf(r._id),
      name: String(r.name ?? ""),
      slug: String(r.slug ?? ""),
      topic: String(r.topic ?? ""),
      logoColor: String(r.logoColor ?? "#e8590c"),
      subscriberCount: Number(r.subscriberCount ?? 0),
      paidSubscriberCount: Number(r.paidSubscriberCount ?? 0),
    };
  });
}

export function isValidId(id: string): boolean {
  return mongoose.Types.ObjectId.isValid(id);
}
