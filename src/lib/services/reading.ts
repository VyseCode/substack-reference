import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { InboxItem, Post, Reading, Subscription } from "@/lib/models";
import { ApiError } from "@/lib/errors";
import { idOf, iso } from "@/lib/serialize";
import { hydratePosts, type PostDTO } from "@/lib/services/posts";
import { publish } from "@/lib/events";

export async function markRead(userId: string, postId: string): Promise<{ ok: true }> {
  await connectDB();
  const post = await Post.findById(postId).select("status").lean();
  if (!post || post.status !== "published") throw new ApiError("Post not found.", 404);
  await Reading.updateOne(
    { userId, postId },
    { $setOnInsert: { userId: new mongoose.Types.ObjectId(userId), postId: new mongoose.Types.ObjectId(postId), readAt: new Date() } },
    { upsert: true },
  );
  await InboxItem.updateOne(
    { userId, postId },
    { $set: { isRead: true } },
  );
  publish({ type: "reading.marked", entity: "post", entityId: postId });
  return { ok: true };
}

export async function listInbox(userId: string, limit: number): Promise<{ posts: PostDTO[]; unread: number }> {
  await connectDB();
  const subs = await Subscription.find({ userId, status: "active" }).select("publicationId").lean();
  const pubIds = subs.map((s) => s.publicationId);
  if (pubIds.length === 0) return { posts: [], unread: 0 };
  const docs = await Post.find({ publicationId: { $in: pubIds }, status: "published" })
    .sort({ publishedAt: -1, _id: -1 })
    .limit(limit)
    .lean();
  const posts = await hydratePosts(docs as unknown as Record<string, unknown>[], userId);
  for (const p of posts) { p.body = null; p.previewBody = null; }
  const readDocs = await Reading.find({ userId, postId: { $in: posts.map((p) => p.id) } }).select("postId").lean();
  const readSet = new Set(readDocs.map((r) => idOf(r.postId)));
  const unread = posts.filter((p) => !readSet.has(p.id)).length;
  return { posts, unread };
}

export async function listHistory(userId: string, limit: number): Promise<PostDTO[]> {
  await connectDB();
  const reads = await Reading.find({ userId }).sort({ readAt: -1 }).limit(limit).lean();
  if (reads.length === 0) return [];
  const ids = reads.map((r) => r.postId);
  const docs = await Post.find({ _id: { $in: ids } }).lean();
  const byId = new Map(docs.map((d) => [idOf(d._id), d as unknown as Record<string, unknown>]));
  const ordered = ids.map((id) => byId.get(idOf(id))).filter(Boolean) as Record<string, unknown>[];
  const posts = await hydratePosts(ordered, userId);
  for (const p of posts) { p.body = null; p.previewBody = null; }
  return posts;
}

export async function getStreak(userId: string): Promise<{ streakDays: number; totalRead: number; lastReadAt: string | null }> {
  await connectDB();
  const reads = await Reading.find({ userId }).select("readAt").sort({ readAt: -1 }).limit(400).lean();
  if (reads.length === 0) return { streakDays: 0, totalRead: 0, lastReadAt: null };
  const days = new Set<string>();
  for (const r of reads) {
    const d = r.readAt instanceof Date ? r.readAt : new Date(String(r.readAt));
    days.add(d.toISOString().slice(0, 10));
  }
  let streak = 0;
  const cursor = new Date();
  cursor.setUTCHours(0, 0, 0, 0);
  // If today not read yet, streak counts from yesterday.
  if (!days.has(cursor.toISOString().slice(0, 10))) cursor.setUTCDate(cursor.getUTCDate() - 1);
  while (days.has(cursor.toISOString().slice(0, 10))) {
    streak += 1;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  return { streakDays: streak, totalRead: reads.length, lastReadAt: iso(reads[0].readAt) };
}
