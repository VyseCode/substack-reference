"use client";

import { useCallback, useEffect, useState } from "react";
import type { CommentItem, Post, Publication, Subscription, User } from "@/components/types";
import { Avatar, Badge, Button, EmptyState, ErrorState, IconButton, Skeleton, TextArea } from "@/components/ui/primitives";
import { SubscribeBox } from "@/components/SubscribeBox";
import {
  ArrowLeftIcon, BookmarkFilledIcon, BookmarkIcon, ClockIcon, CommentIcon,
  HeartFilledIcon, HeartIcon, LockIcon, SendIcon, ShareIcon, TrashIcon,
} from "@/components/icons";
import { apiDelete, apiGet, apiPost } from "@/components/api";
import { renderMarkdownLite } from "@/lib/markdown";
import { fmtDate, timeAgo } from "@/lib/serialize";

export function PostView({
  postId,
  user,
  onBack,
  onOpenPublication,
  notify,
}: {
  postId: string;
  user: User | null;
  onBack: () => void;
  onOpenPublication: (slug: string) => void;
  notify: (msg: string, tone?: "success" | "error" | "info") => void;
}) {
  const [post, setPost] = useState<Post | null>(null);
  const [publication, setPublication] = useState<Publication | null>(null);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState("");
  const [posting, setPosting] = useState(false);
  const [shared, setShared] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await apiGet<{ post: Post }>(`/api/posts/${postId}`);
      setPost(data.post);
      const pubData = await apiGet<{ publication: Publication; subscription: Subscription | null }>(
        `/api/publications/${data.post.publicationSlug}`,
      );
      setPublication(pubData.publication);
      setSubscription(pubData.subscription);
      const c = await apiGet<{ comments: CommentItem[] }>(`/api/posts/${postId}/comments`);
      setComments(c.comments);
      if (user) {
        apiPost("/api/reading", { postId }).catch(() => undefined);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load this post.");
    } finally {
      setLoading(false);
    }
  }, [postId, user]);

  useEffect(() => {
    const t = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(t);
  }, [load]);

  async function toggleLike() {
    if (!post) return;
    if (!user) { notify("Sign in to like posts.", "error"); return; }
    const prev = post;
    setPost({ ...post, likedByMe: !post.likedByMe, likeCount: post.likeCount + (post.likedByMe ? -1 : 1) });
    try {
      const r = await apiPost<{ liked: boolean; likeCount: number }>(`/api/posts/${post.id}/like`);
      setPost((p) => (p ? { ...p, likedByMe: r.liked, likeCount: r.likeCount } : p));
    } catch (e) {
      setPost(prev);
      notify(e instanceof Error ? e.message : "Could not update like.", "error");
    }
  }

  async function toggleBookmark() {
    if (!post) return;
    if (!user) { notify("Sign in to bookmark posts.", "error"); return; }
    try {
      const r = await apiPost<{ bookmarked: boolean }>(`/api/posts/${post.id}/bookmark`);
      setPost((p) => (p ? { ...p, bookmarkedByMe: r.bookmarked } : p));
      notify(r.bookmarked ? "Saved to your bookmarks" : "Removed from bookmarks", "info");
    } catch (e) {
      notify(e instanceof Error ? e.message : "Could not update bookmark.", "error");
    }
  }

  async function submitComment() {
    if (!post || !draft.trim()) return;
    setPosting(true);
    try {
      const r = await apiPost<{ comment: CommentItem }>(`/api/posts/${post.id}/comments`, { body: draft.trim() });
      setComments((prev) => [...prev, r.comment]);
      setPost((p) => (p ? { ...p, commentCount: p.commentCount + 1 } : p));
      setDraft("");
    } catch (e) {
      notify(e instanceof Error ? e.message : "Could not post comment.", "error");
    } finally {
      setPosting(false);
    }
  }

  async function deleteComment(id: string) {
    try {
      await apiDelete(`/api/posts/${postId}/comments/${id}`);
      setComments((prev) => prev.filter((c) => c.id !== id));
      setPost((p) => (p ? { ...p, commentCount: Math.max(0, p.commentCount - 1) } : p));
    } catch (e) {
      notify(e instanceof Error ? e.message : "Could not delete comment.", "error");
    }
  }

  async function share() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/post/${postId}`);
    } catch { /* clipboard may be unavailable; still show feedback */ }
    setShared(true);
    notify("Link copied to clipboard");
    window.setTimeout(() => setShared(false), 2000);
  }

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-[680px] px-4 py-8" aria-busy="true">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="mt-6 h-10 w-4/5" />
        <Skeleton className="mt-3 h-6 w-3/5" />
        <Skeleton className="mt-8 h-4 w-full" />
        <Skeleton className="mt-3 h-4 w-full" />
        <Skeleton className="mt-3 h-4 w-2/3" />
      </div>
    );
  }

  if (error || !post) {
    return (
      <div className="mx-auto w-full max-w-[680px] px-4 py-8">
        <button type="button" onClick={onBack} className="mb-4 inline-flex items-center gap-1.5 text-sm text-text-secondary hover:text-text-primary">
          <ArrowLeftIcon size={16} /> Back
        </button>
        <ErrorState message={error || "Post not found."} onRetry={() => void load()} />
      </div>
    );
  }

  const isOwner = Boolean(user && publication && user.id === publication.ownerId);
  const bodyHtml = post.body ? renderMarkdownLite(post.body) : null;
  const previewHtml = post.previewBody ? renderMarkdownLite(post.previewBody) : null;

  return (
    <div className="mx-auto w-full max-w-[680px] px-4 py-6">
      <button type="button" onClick={onBack} className="mb-5 inline-flex items-center gap-1.5 text-sm text-text-secondary hover:text-text-primary">
        <ArrowLeftIcon size={16} /> Back
      </button>

      <div className="mb-2 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => onOpenPublication(post.publicationSlug)}
          className="text-[12px] font-semibold tracking-wide uppercase hover:underline"
          style={{ color: post.publicationColor }}
        >
          {post.publicationName}
        </button>
        {post.audience === "paid" ? <Badge tone="warning"><LockIcon size={11} /> Paid post</Badge> : <Badge tone="success">Free post</Badge>}
        {post.sectionName ? <Badge>{post.sectionName}</Badge> : null}
      </div>

      <h1 className="font-serif text-[34px] leading-tight font-bold text-text-primary">{post.title}</h1>
      {post.subtitle ? <p className="mt-2 font-serif text-[20px] leading-snug text-text-secondary">{post.subtitle}</p> : null}

      <div className="mt-5 flex flex-wrap items-center gap-3 border-b border-border-subtle pb-5">
        <Avatar name={post.authorName} color={post.authorColor} size={40} />
        <div className="min-w-0">
          <p className="text-sm font-semibold">{post.authorName}</p>
          <p className="flex flex-wrap items-center gap-x-2 text-[13px] text-text-muted">
            <span>{fmtDate(post.publishedAt)}</span>
            <span className="inline-flex items-center gap-1"><ClockIcon size={12} /> {post.readingMinutes} min read</span>
            <span>{post.viewCount} views</span>
          </p>
        </div>
        <div className="ml-auto flex items-center gap-1">
          <IconButton label={post.likedByMe ? "Unlike" : "Like"} onClick={() => void toggleLike()}>
            {post.likedByMe ? <HeartFilledIcon size={20} className="text-accent" /> : <HeartIcon size={20} />}
          </IconButton>
          <span className="min-w-6 text-center text-sm text-text-secondary">{post.likeCount}</span>
          <IconButton label={post.bookmarkedByMe ? "Remove bookmark" : "Bookmark"} onClick={() => void toggleBookmark()}>
            {post.bookmarkedByMe ? <BookmarkFilledIcon size={20} className="text-accent" /> : <BookmarkIcon size={20} />}
          </IconButton>
          <IconButton label="Share post" onClick={() => void share()}>
            <ShareIcon size={20} />
          </IconButton>
          {shared ? <span className="text-[12px] text-success">Copied</span> : null}
        </div>
      </div>

      {post.tags.length > 0 ? (
        <div className="mt-4 flex flex-wrap gap-1.5">
          {post.tags.map((t) => <Badge key={t}>#{t}</Badge>)}
        </div>
      ) : null}

      {bodyHtml ? (
        <div className="post-body mt-6" dangerouslySetInnerHTML={{ __html: bodyHtml }} />
      ) : previewHtml ? (
        <>
          <div className="post-body mt-6" dangerouslySetInnerHTML={{ __html: previewHtml }} />
          <div className="mt-8 rounded-xl border border-border-subtle bg-bg-panel px-6 py-8 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-accent-soft text-accent">
              <LockIcon size={22} />
            </div>
            <p className="font-serif text-xl font-bold">This post is for paid subscribers</p>
            <p className="mx-auto mt-2 max-w-sm text-sm text-text-secondary">
              You are reading a free preview. Subscribe to {post.publicationName} to read the full post.
            </p>
            {publication ? (
              <div className="mx-auto mt-5 max-w-md text-left">
                <SubscribeBox
                  publication={publication}
                  subscription={subscription}
                  isOwner={isOwner}
                  onSubscribed={(sub) => { setSubscription(sub); void load(); }}
                  notify={notify}
                />
              </div>
            ) : null}
          </div>
        </>
      ) : (
        <p className="mt-6 text-text-secondary">This post has no body yet.</p>
      )}

      <div className="mt-10 flex items-center gap-4 border-y border-border-subtle py-3">
        <button type="button" onClick={() => void toggleLike()} className="inline-flex items-center gap-1.5 text-sm text-text-secondary hover:text-accent" aria-label="Like this post">
          {post.likedByMe ? <HeartFilledIcon size={18} className="text-accent" /> : <HeartIcon size={18} />}
          {post.likeCount}
        </button>
        <span className="inline-flex items-center gap-1.5 text-sm text-text-secondary">
          <CommentIcon size={18} /> {post.commentCount}
        </span>
        <button type="button" onClick={() => void share()} className="inline-flex items-center gap-1.5 text-sm text-text-secondary hover:text-accent">
          <ShareIcon size={18} /> Share
        </button>
      </div>

      <section aria-label="Comments" className="mt-8">
        <h2 className="font-serif text-xl font-bold">Comments ({comments.length})</h2>
        {user ? (
          <div className="mt-4 flex gap-3">
            <Avatar name={user.name} color={user.avatarColor} size={36} />
            <div className="min-w-0 flex-1">
              <label htmlFor="comment-body" className="sr-only">Add a comment</label>
              <TextArea
                id="comment-body"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Add a comment…"
                rows={3}
                maxLength={2000}
              />
              <div className="mt-2 flex justify-end">
                <Button size="sm" loading={posting} disabled={!draft.trim()} onClick={() => void submitComment()}>
                  <SendIcon size={14} /> Comment
                </Button>
              </div>
            </div>
          </div>
        ) : (
          <p className="mt-3 text-sm text-text-secondary">Sign in to join the conversation.</p>
        )}

        <div className="mt-6 space-y-5">
          {comments.length === 0 ? (
            <EmptyState icon={<CommentIcon size={28} />} title="No comments yet" body="Be the first to share your thoughts on this post." />
          ) : (
            comments.map((c) => (
              <div key={c.id} className="flex gap-3">
                <Avatar name={c.authorName} color={c.authorColor} size={36} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm">
                    <span className="font-semibold">{c.authorName}</span>{" "}
                    <span className="text-text-muted">· {timeAgo(c.createdAt)}</span>
                  </p>
                  <p className="mt-1 text-[15px] whitespace-pre-wrap text-text-primary">{c.body}</p>
                  {user && c.authorId === user.id ? (
                    <button type="button" onClick={() => void deleteComment(c.id)} className="mt-1.5 inline-flex items-center gap-1 text-[13px] text-text-muted hover:text-danger">
                      <TrashIcon size={13} /> Delete
                    </button>
                  ) : null}
                </div>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
