import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { AbTest, PodcastEpisode, Post, Publication, Reading, Series, SeriesProgress, User } from "@/lib/models";
import { ApiError } from "@/lib/errors";
import { idOf, iso } from "@/lib/serialize";
import { hydratePosts, type PostDTO } from "@/lib/services/posts";
import { publish } from "@/lib/events";
import { email } from "@/lib/adapters/email";

async function requireOwnedPublication(userId: string, pubId: string) {
  const pub = await Publication.findById(pubId).lean();
  if (!pub || idOf(pub.ownerId) !== userId) throw new ApiError("Publication not found.", 404);
  return pub as unknown as Record<string, unknown>;
}

/* ---------------- Series / collections ---------------- */

export type SeriesDTO = {
  id: string;
  publicationId: string;
  title: string;
  description: string;
  postCount: number;
  completedCount: number;
  progressPct: number;
  posts: PostDTO[];
};

export async function createSeries(userId: string, input: { publicationId: string; title: string; description: string }) {
  await connectDB();
  await requireOwnedPublication(userId, input.publicationId);
  const doc = await Series.create({
    publicationId: new mongoose.Types.ObjectId(input.publicationId),
    title: input.title,
    description: input.description,
  });
  publish({ type: "series.created", entity: "series", entityId: String(doc._id) });
  return { id: String(doc._id), publicationId: input.publicationId, title: input.title, description: input.description };
}

export async function listSeriesForPublication(viewerId: string | null, pubId: string): Promise<SeriesDTO[]> {
  await connectDB();
  const pub = await Publication.findById(pubId).select("_id").lean();
  if (!pub) throw new ApiError("Publication not found.", 404);
  const seriesDocs = await Series.find({ publicationId: pubId }).sort({ createdAt: -1 }).limit(20).lean();
  if (seriesDocs.length === 0) return [];
  const seriesIds = seriesDocs.map((s) => s._id);
  const posts = await Post.find({ seriesId: { $in: seriesIds }, status: "published" })
    .sort({ seriesOrder: 1, publishedAt: 1 })
    .limit(200)
    .lean();
  const hydrated = await hydratePosts(posts as unknown as Record<string, unknown>[], viewerId);
  for (const p of hydrated) { p.body = null; p.previewBody = null; }
  const bySeries = new Map<string, PostDTO[]>();
  for (const p of hydrated) {
    const key = p.seriesId ?? "";
    const arr = bySeries.get(key) ?? [];
    arr.push(p);
    bySeries.set(key, arr);
  }
  let completedBySeries = new Map<string, Set<string>>();
  if (viewerId) {
    const progress = await SeriesProgress.find({ userId: viewerId, seriesId: { $in: seriesIds } }).lean();
    completedBySeries = new Map(
      progress.map((pr) => {
        const ids = (pr.completedPostIds ?? []) as unknown[];
        return [idOf(pr.seriesId), new Set(ids.map((x: unknown) => idOf(x)))] as const;
      }),
    );
  }
  return seriesDocs.map((s) => {
    const list = bySeries.get(idOf(s._id)) ?? [];
    const done = completedBySeries.get(idOf(s._id)) ?? new Set<string>();
    const completedCount = list.filter((p) => done.has(p.id)).length;
    return {
      id: idOf(s._id),
      publicationId: idOf(s.publicationId),
      title: String(s.title ?? ""),
      description: String(s.description ?? ""),
      postCount: list.length,
      completedCount,
      progressPct: list.length === 0 ? 0 : Math.round((completedCount / list.length) * 100),
      posts: list,
    };
  });
}

export async function markSeriesProgress(userId: string, seriesId: string, postId: string) {
  await connectDB();
  const series = await Series.findById(seriesId).select("_id").lean();
  if (!series) throw new ApiError("Series not found.", 404);
  const post = await Post.findOne({ _id: postId, seriesId, status: "published" }).select("_id").lean();
  if (!post) throw new ApiError("Post not found in this series.", 404);
  await SeriesProgress.updateOne(
    { userId, seriesId },
    { $addToSet: { completedPostIds: new mongoose.Types.ObjectId(postId) } },
    { upsert: true },
  );
  await Reading.updateOne(
    { userId, postId },
    { $setOnInsert: { userId: new mongoose.Types.ObjectId(userId), postId: new mongoose.Types.ObjectId(postId), readAt: new Date() } },
    { upsert: true },
  );
  publish({ type: "series.progress", entity: "series", entityId: seriesId });
  return { ok: true as const };
}

/* ---------------- Podcast (simulated) ---------------- */

export type EpisodeDTO = {
  id: string;
  publicationId: string;
  title: string;
  description: string;
  durationSec: number;
  episodeNumber: number;
  publishedAt: string | null;
  playCount: number;
  simulated: true;
};

export async function createEpisode(userId: string, input: { publicationId: string; title: string; description: string; durationSec: number }) {
  await connectDB();
  await requireOwnedPublication(userId, input.publicationId);
  const count = await PodcastEpisode.countDocuments({ publicationId: input.publicationId });
  const doc = await PodcastEpisode.create({
    publicationId: new mongoose.Types.ObjectId(input.publicationId),
    title: input.title,
    description: input.description,
    durationSec: input.durationSec,
    episodeNumber: count + 1,
    publishedAt: new Date(),
  });
  publish({ type: "podcast.episode.created", entity: "podcastEpisode", entityId: String(doc._id) });
  return toEpisode(doc.toObject() as unknown as Record<string, unknown>);
}

function toEpisode(r: Record<string, unknown>): EpisodeDTO {
  return {
    id: idOf(r._id),
    publicationId: idOf(r.publicationId),
    title: String(r.title ?? ""),
    description: String(r.description ?? ""),
    durationSec: Number(r.durationSec ?? 0),
    episodeNumber: Number(r.episodeNumber ?? 0),
    publishedAt: iso(r.publishedAt),
    playCount: Number(r.playCount ?? 0),
    simulated: true,
  };
}

export async function listEpisodes(pubId: string, limit: number): Promise<EpisodeDTO[]> {
  await connectDB();
  const docs = await PodcastEpisode.find({ publicationId: pubId }).sort({ publishedAt: -1, _id: -1 }).limit(limit).lean();
  return docs.map((d) => toEpisode(d as unknown as Record<string, unknown>));
}

export async function playEpisode(episodeId: string): Promise<EpisodeDTO> {
  await connectDB();
  const updated = await PodcastEpisode.findByIdAndUpdate(episodeId, { $inc: { playCount: 1 } }, { new: true }).lean();
  if (!updated) throw new ApiError("Episode not found.", 404);
  return toEpisode(updated as unknown as Record<string, unknown>);
}

/* ---------------- Referral leaderboard (simulated) ---------------- */

export async function getReferralLeaderboard(limit: number) {
  await connectDB();
  const users = await User.find({ referralCount: { $gt: 0 } })
    .sort({ referralCount: -1, createdAt: 1 })
    .limit(limit)
    .select("name avatarColor referralCode referralCount")
    .lean();
  return users.map((u, i) => ({
    rank: i + 1,
    userId: idOf(u._id),
    name: String(u.name ?? ""),
    avatarColor: String(u.avatarColor ?? "#e8590c"),
    referralCode: String(u.referralCode ?? ""),
    referralCount: Number(u.referralCount ?? 0),
  }));
}

/* ---------------- A/B headline tester (simulated) ---------------- */

export type AbTestDTO = {
  id: string;
  publicationId: string;
  postId: string | null;
  headlineA: string;
  headlineB: string;
  opensA: number;
  sendsA: number;
  opensB: number;
  sendsB: number;
  rateA: number;
  rateB: number;
  winner: "A" | "B" | null;
  simulated: true;
};

function toAbTest(r: Record<string, unknown>): AbTestDTO {
  const opensA = Number(r.opensA ?? 0);
  const sendsA = Number(r.sendsA ?? 0);
  const opensB = Number(r.opensB ?? 0);
  const sendsB = Number(r.sendsB ?? 0);
  const rateA = sendsA > 0 ? Math.round((opensA / sendsA) * 1000) / 10 : 0;
  const rateB = sendsB > 0 ? Math.round((opensB / sendsB) * 1000) / 10 : 0;
  const winner = sendsA === 0 || sendsB === 0 ? null : rateA === rateB ? null : rateA > rateB ? "A" : "B";
  return {
    id: idOf(r._id),
    publicationId: idOf(r.publicationId),
    postId: r.postId ? idOf(r.postId) : null,
    headlineA: String(r.headlineA ?? ""),
    headlineB: String(r.headlineB ?? ""),
    opensA, sendsA, opensB, sendsB, rateA, rateB, winner,
    simulated: true,
  };
}

export async function createAbTest(userId: string, input: { publicationId: string; postId?: string | null; headlineA: string; headlineB: string }) {
  await connectDB();
  await requireOwnedPublication(userId, input.publicationId);
  // Seeded simulated sends/opens (deterministic-ish from headline lengths).
  const sends = 1200;
  const rateA = 28 + (input.headlineA.length % 9);
  const rateB = 24 + (input.headlineB.length % 11);
  const doc = await AbTest.create({
    publicationId: new mongoose.Types.ObjectId(input.publicationId),
    postId: input.postId ? new mongoose.Types.ObjectId(input.postId) : null,
    headlineA: input.headlineA,
    headlineB: input.headlineB,
    sendsA: sends,
    opensA: Math.round((sends * rateA) / 100),
    sendsB: sends,
    opensB: Math.round((sends * rateB) / 100),
  });
  publish({ type: "abtest.created", entity: "abTest", entityId: String(doc._id) });
  return toAbTest(doc.toObject() as unknown as Record<string, unknown>);
}

export async function listAbTests(userId: string, pubId: string): Promise<AbTestDTO[]> {
  await connectDB();
  await requireOwnedPublication(userId, pubId);
  const docs = await AbTest.find({ publicationId: pubId }).sort({ createdAt: -1 }).limit(20).lean();
  return docs.map((d) => toAbTest(d as unknown as Record<string, unknown>));
}

/* ---------------- Digest (simulated email outbox) ---------------- */

export async function getDigest(userId: string) {
  await connectDB();
  const user = await User.findById(userId).select("email name prefs").lean();
  if (!user) throw new ApiError("User not found.", 404);
  const { Subscription } = await import("@/lib/models");
  const subs = await Subscription.find({ userId, status: "active" }).select("publicationId").lean();
  const pubIds = subs.map((s) => s.publicationId);
  const since = new Date(Date.now() - 7 * 86400000);
  const posts = pubIds.length === 0
    ? []
    : await Post.find({ publicationId: { $in: pubIds }, status: "published", publishedAt: { $gte: since } })
        .sort({ publishedAt: -1 })
        .limit(20)
        .lean();
  const hydrated = await hydratePosts(posts as unknown as Record<string, unknown>[], userId);
  for (const p of hydrated) { p.body = null; p.previewBody = null; }
  const preview = hydrated.slice(0, 5).map((p) => p.title).join("; ");
  const message = await email.send({
    to: String(user.email ?? ""),
    subject: "Your weekly Stackpost digest (simulated)",
    bodyPreview: preview ? `This week: ${preview}` : "No new posts this week.",
  });
  return {
    simulated: true as const,
    posts: hydrated,
    outbox: [message, ...email.list().slice(0, 4)],
  };
}
