import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { Post, Publication, Subscription, User, Like, Bookmark } from "@/lib/models";
import { ApiError } from "@/lib/errors";
import { idOf, iso } from "@/lib/serialize";
import { paywallPreview, readingMinutes } from "@/lib/markdown";
import { cursorFilter, decodeCursor, escapeRegex, type Cursor } from "@/lib/pagination";
import { publish } from "@/lib/events";

export type PostDTO = {
  id: string;
  publicationId: string;
  publicationName: string;
  publicationSlug: string;
  publicationColor: string;
  authorId: string;
  authorName: string;
  authorColor: string;
  title: string;
  subtitle: string;
  excerpt: string;
  body: string | null;
  previewBody: string | null;
  locked: boolean;
  status: string;
  audience: string;
  sectionName: string;
  tags: string[];
  publishedAt: string | null;
  scheduledAt: string | null;
  viewCount: number;
  likeCount: number;
  commentCount: number;
  likedByMe: boolean;
  bookmarkedByMe: boolean;
  readingMinutes: number;
  seriesId: string | null;
  seriesOrder: number;
  createdAt: string | null;
};

type PostLean = Record<string, unknown>;

async function hydratePosts(
  docs: PostLean[],
  viewerId: string | null,
): Promise<PostDTO[]> {
  if (docs.length === 0) return [];
  const pubIds = [...new Set(docs.map((d) => idOf(d.publicationId)))];
  const authorIds = [...new Set(docs.map((d) => idOf(d.authorId)))];
  const postIds = docs.map((d) => idOf(d._id));
  const [pubs, authors, likes, bookmarks] = await Promise.all([
    Publication.find({ _id: { $in: pubIds } }).select("name slug logoColor").lean(),
    User.find({ _id: { $in: authorIds } }).select("name avatarColor").lean(),
    viewerId
      ? Like.find({ userId: viewerId, postId: { $in: postIds } }).select("postId").lean()
      : Promise.resolve([] as { postId: unknown }[]),
    viewerId
      ? Bookmark.find({ userId: viewerId, postId: { $in: postIds } }).select("postId").lean()
      : Promise.resolve([] as { postId: unknown }[]),
  ]);
  const pubById = new Map(pubs.map((p) => [idOf(p._id), p as unknown as Record<string, unknown>]));
  const authorById = new Map(authors.map((a) => [idOf(a._id), a as unknown as Record<string, unknown>]));
  const liked = new Set((likes as { postId: unknown }[]).map((l) => idOf(l.postId)));
  const bookmarked = new Set((bookmarks as { postId: unknown }[]).map((b) => idOf(b.postId)));

  return docs.map((d) => {
    const pub = pubById.get(idOf(d.publicationId));
    const author = authorById.get(idOf(d.authorId));
    const body = String(d.body ?? "");
    return {
      id: idOf(d._id),
      publicationId: idOf(d.publicationId),
      publicationName: pub ? String(pub.name ?? "") : "",
      publicationSlug: pub ? String(pub.slug ?? "") : "",
      publicationColor: pub ? String(pub.logoColor ?? "#e8590c") : "#e8590c",
      authorId: idOf(d.authorId),
      authorName: author ? String(author.name ?? "") : "Unknown",
      authorColor: author ? String(author.avatarColor ?? "#e8590c") : "#e8590c",
      title: String(d.title ?? ""),
      subtitle: String(d.subtitle ?? ""),
      excerpt: String(d.excerpt ?? ""),
      body: null,
      previewBody: null,
      locked: false,
      status: String(d.status ?? "draft"),
      audience: String(d.audience ?? "free"),
      sectionName: String(d.sectionName ?? ""),
      tags: Array.isArray(d.tags) ? (d.tags as string[]) : [],
      publishedAt: iso(d.publishedAt),
      scheduledAt: iso(d.scheduledAt),
      viewCount: Number(d.viewCount ?? 0),
      likeCount: Number(d.likeCount ?? 0),
      commentCount: Number(d.commentCount ?? 0),
      likedByMe: liked.has(idOf(d._id)),
      bookmarkedByMe: bookmarked.has(idOf(d._id)),
      readingMinutes: readingMinutes(body),
      seriesId: d.seriesId ? idOf(d.seriesId) : null,
      seriesOrder: Number(d.seriesOrder ?? 0),
      createdAt: iso(d.createdAt),
    };
  });
}

export async function hasPaidAccess(userId: string | null, publicationId: string, ownerId: string): Promise<boolean> {
  if (!userId) return false;
  if (userId === ownerId) return true;
  await connectDB();
  const sub = await Subscription.findOne({ userId, publicationId, status: "active" }).select("tier").lean();
  return Boolean(sub && sub.tier === "paid");
}

export async function isSubscribed(userId: string | null, publicationId: string): Promise<boolean> {
  if (!userId) return false;
  await connectDB();
  const sub = await Subscription.findOne({ userId, publicationId, status: "active" }).select("_id").lean();
  return Boolean(sub);
}

async function requireOwnedPublication(userId: string, pubId: string) {
  const pub = await Publication.findById(pubId).lean();
  if (!pub || idOf(pub.ownerId) !== userId) throw new ApiError("Publication not found.", 404);
  return pub as unknown as Record<string, unknown>;
}

export async function createPost(
  userId: string,
  input: {
    publicationId: string; title: string; subtitle: string; body: string; excerpt: string;
    audience: "free" | "paid"; sectionId?: string | null; tags: string[];
    seriesId?: string | null; seriesOrder: number;
  },
): Promise<PostDTO> {
  await connectDB();
  const pub = await requireOwnedPublication(userId, input.publicationId);
  let sectionName = "";
  if (input.sectionId) {
    const sections = (pub.sections ?? []) as unknown as Record<string, unknown>[];
    const found = sections.find((s) => idOf(s._id) === input.sectionId);
    if (found) sectionName = String(found.name ?? "");
  }
  const doc = await Post.create({
    publicationId: new mongoose.Types.ObjectId(input.publicationId),
    authorId: new mongoose.Types.ObjectId(userId),
    title: input.title,
    subtitle: input.subtitle,
    body: input.body,
    excerpt: input.excerpt,
    audience: input.audience,
    sectionId: input.sectionId ? new mongoose.Types.ObjectId(input.sectionId) : null,
    sectionName,
    tags: input.tags,
    status: "draft",
    seriesId: input.seriesId ? new mongoose.Types.ObjectId(input.seriesId) : null,
    seriesOrder: input.seriesOrder,
  });
  publish({ type: "post.created", entity: "post", entityId: String(doc._id) });
  const [dto] = await hydratePosts([doc.toObject() as unknown as PostLean], userId);
  return dto;
}

export async function getPostForEdit(userId: string, postId: string): Promise<PostDTO> {
  await connectDB();
  const post = await Post.findById(postId).lean();
  if (!post) throw new ApiError("Post not found.", 404);
  const pub = await Publication.findById(post.publicationId).select("ownerId").lean();
  if (!pub || idOf(pub.ownerId) !== userId) throw new ApiError("Post not found.", 404);
  const [dto] = await hydratePosts([post as unknown as PostLean], userId);
  dto.body = String((post as unknown as PostLean).body ?? "");
  dto.previewBody = null;
  dto.locked = false;
  return dto;
}

export async function patchPost(userId: string, postId: string, patch: Record<string, unknown>): Promise<PostDTO> {
  await connectDB();
  const post = await Post.findById(postId).lean();
  if (!post) throw new ApiError("Post not found.", 404);
  const pub = await Publication.findById(post.publicationId).lean();
  if (!pub || idOf(pub.ownerId) !== userId) throw new ApiError("Post not found.", 404);

  const set: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(patch)) {
    if (k === "sectionId") {
      set.sectionId = v ? new mongoose.Types.ObjectId(String(v)) : null;
      const sections = ((pub as unknown as Record<string, unknown>).sections ?? []) as unknown as Record<string, unknown>[];
      const found = v ? sections.find((s) => idOf(s._id) === String(v)) : undefined;
      set.sectionName = found ? String(found.name ?? "") : "";
    } else if (k === "seriesId") {
      set.seriesId = v ? new mongoose.Types.ObjectId(String(v)) : null;
    } else if (k === "scheduledAt") {
      set.scheduledAt = v ? new Date(String(v)) : null;
    } else {
      set[k] = v;
    }
  }
  if (set.status === "scheduled") {
    const when = set.scheduledAt ?? (post as unknown as PostLean).scheduledAt;
    if (!when || new Date(String(when)).getTime() <= Date.now()) {
      throw new ApiError("Scheduled posts need a future date.", 400);
    }
  }
  if (set.status === "published" && (post as unknown as PostLean).status === "published") {
    throw new ApiError("Post is already published.", 409);
  }
  if (set.status === "published") set.publishedAt = new Date();
  const updated = await Post.findByIdAndUpdate(postId, { $set: set }, { new: true }).lean();
  if (!updated) throw new ApiError("Post not found.", 404);
  publish({ type: "post.updated", entity: "post", entityId: postId });
  const [dto] = await hydratePosts([updated as unknown as PostLean], userId);
  dto.body = String((updated as unknown as PostLean).body ?? "");
  return dto;
}

export async function publishPost(userId: string, postId: string): Promise<PostDTO> {
  return patchPost(userId, postId, { status: "published" });
}

export async function deletePost(userId: string, postId: string): Promise<void> {
  await connectDB();
  const post = await Post.findById(postId).lean();
  if (!post) throw new ApiError("Post not found.", 404);
  const pub = await Publication.findById(post.publicationId).select("ownerId").lean();
  if (!pub || idOf(pub.ownerId) !== userId) throw new ApiError("Post not found.", 404);
  await Post.deleteOne({ _id: postId });
  publish({ type: "post.deleted", entity: "post", entityId: postId });
}

export async function getPublicPost(viewerId: string | null, postId: string): Promise<PostDTO> {
  await connectDB();
  const post = await Post.findById(postId).lean();
  if (!post) throw new ApiError("Post not found.", 404);
  const p = post as unknown as PostLean;
  const status = String(p.status ?? "draft");
  const pub = await Publication.findById(p.publicationId).lean();
  if (!pub) throw new ApiError("Post not found.", 404);
  const pubRec = pub as unknown as Record<string, unknown>;
  const isOwner = viewerId !== null && idOf(pubRec.ownerId) === viewerId;
  if (status !== "published" && !isOwner) throw new ApiError("Post not found.", 404);

  const audience = String(p.audience ?? "free");
  const paid = audience === "paid";
  const access = !paid || isOwner || (await hasPaidAccess(viewerId, idOf(p.publicationId), idOf(pubRec.ownerId)));

  const [dto] = await hydratePosts([p], viewerId);
  const fullBody = String(p.body ?? "");
  if (access) {
    dto.body = fullBody;
    dto.previewBody = null;
    dto.locked = false;
  } else {
    // Paywall: paid body is NEVER sent to non-subscribers — only a truncated preview.
    dto.body = null;
    dto.previewBody = paywallPreview(fullBody);
    dto.locked = true;
  }
  if (status === "published") {
    await Post.updateOne({ _id: postId }, { $inc: { viewCount: 1 } });
    dto.viewCount += 1;
  }
  return dto;
}

export async function listPostsForPublication(
  viewerId: string | null,
  pubId: string,
  opts: { section?: string; tag?: string; limit: number; cursor?: string | null },
): Promise<{ posts: PostDTO[]; nextCursor: string | null }> {
  await connectDB();
  const pub = await Publication.findById(pubId).select("ownerId").lean();
  if (!pub) throw new ApiError("Publication not found.", 404);
  const isOwner = viewerId !== null && idOf(pub.ownerId) === viewerId;
  const filter: Record<string, unknown> = { publicationId: pubId };
  if (!isOwner) filter.status = "published";
  if (opts.section) filter.sectionName = opts.section;
  if (opts.tag) filter.tags = opts.tag;
  const cursor = decodeCursor(opts.cursor);
  Object.assign(filter, cursorFilter(cursor));
  const docs = await Post.find(filter)
    .sort({ publishedAt: -1, createdAt: -1, _id: -1 })
    .limit(opts.limit + 1)
    .lean();
  const hasMore = docs.length > opts.limit;
  const page = hasMore ? docs.slice(0, opts.limit) : docs;
  const posts = await hydratePosts(page as unknown as PostLean[], viewerId);
  // List views never carry bodies (paywall + payload budget).
  for (const p of posts) { p.body = null; p.previewBody = null; }
  const last = page[page.length - 1] as unknown as PostLean | undefined;
  const nextCursor = hasMore && last
    ? Buffer.from(JSON.stringify({ createdAt: iso(last.publishedAt ?? last.createdAt), id: idOf(last._id) }), "utf8").toString("base64url")
    : null;
  return { posts, nextCursor };
}

export async function listFeed(
  viewerId: string,
  opts: { limit: number; cursor?: string | null; tag?: string },
): Promise<{ posts: PostDTO[]; nextCursor: string | null }> {
  await connectDB();
  const subs = await Subscription.find({ userId: viewerId, status: "active" }).select("publicationId").lean();
  const pubIds = subs.map((s) => s.publicationId);
  if (pubIds.length === 0) return { posts: [], nextCursor: null };
  const filter: Record<string, unknown> = { publicationId: { $in: pubIds }, status: "published" };
  if (opts.tag) filter.tags = opts.tag;
  const cursor = decodeCursor(opts.cursor);
  Object.assign(filter, cursorFilter(cursor));
  const docs = await Post.find(filter)
    .sort({ publishedAt: -1, createdAt: -1, _id: -1 })
    .limit(opts.limit + 1)
    .lean();
  const hasMore = docs.length > opts.limit;
  const page = hasMore ? docs.slice(0, opts.limit) : docs;
  const posts = await hydratePosts(page as unknown as PostLean[], viewerId);
  for (const p of posts) { p.body = null; p.previewBody = null; }
  const last = page[page.length - 1] as unknown as PostLean | undefined;
  const nextCursor = hasMore && last
    ? Buffer.from(JSON.stringify({ createdAt: iso(last.publishedAt ?? last.createdAt), id: idOf(last._id) }), "utf8").toString("base64url")
    : null;
  return { posts, nextCursor };
}

export async function searchPosts(viewerId: string | null, q: string, limit: number): Promise<PostDTO[]> {
  await connectDB();
  const query = q.trim().slice(0, 100);
  if (query.length < 2) return [];
  const rx = new RegExp(escapeRegex(query), "i");
  const docs = await Post.find({
    status: "published",
    $or: [{ title: rx }, { subtitle: rx }, { tags: rx }],
  }).sort({ publishedAt: -1, _id: -1 }).limit(limit).lean();
  const posts = await hydratePosts(docs as unknown as PostLean[], viewerId);
  for (const p of posts) { p.body = null; p.previewBody = null; }
  return posts;
}

export async function toggleLike(userId: string, postId: string): Promise<{ liked: boolean; likeCount: number }> {
  await connectDB();
  const post = await Post.findById(postId).select("status likeCount").lean();
  if (!post || post.status !== "published") throw new ApiError("Post not found.", 404);
  const existing = await Like.findOne({ userId, postId }).lean();
  if (existing) {
    await Like.deleteOne({ _id: existing._id });
    const updated = await Post.findByIdAndUpdate(postId, { $inc: { likeCount: -1 } }, { new: true }).select("likeCount").lean();
    return { liked: false, likeCount: Math.max(0, Number(updated?.likeCount ?? 0)) };
  }
  await Like.create({ userId: new mongoose.Types.ObjectId(userId), postId: new mongoose.Types.ObjectId(postId) });
  const updated = await Post.findByIdAndUpdate(postId, { $inc: { likeCount: 1 } }, { new: true }).select("likeCount").lean();
  publish({ type: "post.liked", entity: "post", entityId: postId });
  return { liked: true, likeCount: Number(updated?.likeCount ?? 0) };
}

export async function toggleBookmark(userId: string, postId: string): Promise<{ bookmarked: boolean }> {
  await connectDB();
  const post = await Post.findById(postId).select("status").lean();
  if (!post || post.status !== "published") throw new ApiError("Post not found.", 404);
  const existing = await Bookmark.findOne({ userId, postId }).lean();
  if (existing) {
    await Bookmark.deleteOne({ _id: existing._id });
    return { bookmarked: false };
  }
  await Bookmark.create({ userId: new mongoose.Types.ObjectId(userId), postId: new mongoose.Types.ObjectId(postId) });
  return { bookmarked: true };
}

export async function listBookmarks(userId: string, limit: number): Promise<PostDTO[]> {
  await connectDB();
  const marks = await Bookmark.find({ userId }).sort({ createdAt: -1 }).limit(limit).lean();
  if (marks.length === 0) return [];
  const ids = marks.map((m) => m.postId);
  const docs = await Post.find({ _id: { $in: ids }, status: "published" }).lean();
  const byId = new Map(docs.map((d) => [idOf(d._id), d as unknown as PostLean]));
  const ordered = ids.map((id) => byId.get(idOf(id))).filter(Boolean) as PostLean[];
  const posts = await hydratePosts(ordered, userId);
  for (const p of posts) { p.body = null; p.previewBody = null; }
  return posts;
}

export async function listOwnerPosts(userId: string, pubId: string, limit: number): Promise<PostDTO[]> {
  await connectDB();
  await requireOwnedPublication(userId, pubId);
  const docs = await Post.find({ publicationId: pubId }).sort({ createdAt: -1, _id: -1 }).limit(limit).lean();
  const posts = await hydratePosts(docs as unknown as PostLean[], userId);
  for (const p of posts) { p.body = null; p.previewBody = null; }
  return posts;
}

export { hydratePosts };
export type { Cursor };
