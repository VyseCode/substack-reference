import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { Comment, Post, User } from "@/lib/models";
import { ApiError } from "@/lib/errors";
import { idOf, iso } from "@/lib/serialize";
import { publish } from "@/lib/events";

export type CommentDTO = {
  id: string;
  postId: string;
  authorId: string;
  authorName: string;
  authorColor: string;
  body: string;
  createdAt: string | null;
};

export async function listComments(postId: string, limit: number): Promise<CommentDTO[]> {
  await connectDB();
  const post = await Post.findById(postId).select("status").lean();
  if (!post || post.status !== "published") throw new ApiError("Post not found.", 404);
  const docs = await Comment.find({ postId }).sort({ createdAt: 1, _id: 1 }).limit(limit).lean();
  if (docs.length === 0) return [];
  const authorIds = [...new Set(docs.map((d) => idOf(d.authorId)))];
  const authors = await User.find({ _id: { $in: authorIds } }).select("name avatarColor").lean();
  const byId = new Map(authors.map((a) => [idOf(a._id), a as unknown as Record<string, unknown>]));
  return docs.map((d) => {
    const a = byId.get(idOf(d.authorId));
    return {
      id: idOf(d._id),
      postId: idOf(d.postId),
      authorId: idOf(d.authorId),
      authorName: a ? String(a.name ?? "") : "Unknown",
      authorColor: a ? String(a.avatarColor ?? "#e8590c") : "#e8590c",
      body: String(d.body ?? ""),
      createdAt: iso(d.createdAt),
    };
  });
}

export async function addComment(userId: string, postId: string, body: string): Promise<CommentDTO> {
  await connectDB();
  const post = await Post.findById(postId).select("status").lean();
  if (!post || post.status !== "published") throw new ApiError("Post not found.", 404);
  const doc = await Comment.create({
    postId: new mongoose.Types.ObjectId(postId),
    authorId: new mongoose.Types.ObjectId(userId),
    body,
  });
  await Post.updateOne({ _id: postId }, { $inc: { commentCount: 1 } });
  publish({ type: "comment.created", entity: "comment", entityId: String(doc._id) });
  const author = await User.findById(userId).select("name avatarColor").lean();
  return {
    id: String(doc._id),
    postId,
    authorId: userId,
    authorName: author ? String(author.name ?? "") : "You",
    authorColor: author ? String(author.avatarColor ?? "#e8590c") : "#e8590c",
    body,
    createdAt: iso(doc.createdAt),
  };
}

export async function deleteComment(userId: string, commentId: string): Promise<void> {
  await connectDB();
  const comment = await Comment.findById(commentId).lean();
  if (!comment) throw new ApiError("Comment not found.", 404);
  if (idOf(comment.authorId) !== userId) throw new ApiError("Comment not found.", 404);
  await Comment.deleteOne({ _id: commentId });
  await Post.updateOne({ _id: comment.postId }, { $inc: { commentCount: -1 } });
}
