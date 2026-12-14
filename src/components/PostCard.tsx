"use client";

import type { Post } from "@/components/types";
import { Avatar, Badge } from "@/components/ui/primitives";
import { LockIcon, ClockIcon } from "@/components/icons";
import { fmtDate } from "@/lib/serialize";

export function PostCard({ post, onOpen }: { post: Post; onOpen: (postId: string) => void }) {
  return (
    <article className="border-b border-border-subtle">
      <button
        type="button"
        onClick={() => onOpen(post.id)}
        className="group flex w-full gap-4 py-5 text-left"
        aria-label={`Read: ${post.title}`}
      >
        <div className="min-w-0 flex-1">
          <div className="mb-1.5 flex items-center gap-2 text-[12px] font-medium tracking-wide text-text-muted uppercase">
            <span style={{ color: post.publicationColor }}>{post.publicationName}</span>
            {post.audience === "paid" ? (
              <Badge tone="warning"><LockIcon size={11} /> Paid</Badge>
            ) : null}
            {post.sectionName ? <span className="normal-case">{post.sectionName}</span> : null}
          </div>
          <h3 className="font-serif text-[20px] leading-snug font-bold text-text-primary group-hover:underline group-hover:decoration-accent group-hover:underline-offset-4">
            {post.title}
          </h3>
          {post.subtitle ? (
            <p className="mt-1 line-clamp-2 font-serif text-[15px] text-text-secondary">{post.subtitle}</p>
          ) : post.excerpt ? (
            <p className="mt-1 line-clamp-2 text-[15px] text-text-secondary">{post.excerpt}</p>
          ) : null}
          <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-text-muted">
            <span className="inline-flex items-center gap-1.5">
              <Avatar name={post.authorName} color={post.authorColor} size={20} />
              <span className="font-medium text-text-secondary">{post.authorName}</span>
            </span>
            <span>{fmtDate(post.publishedAt ?? post.createdAt)}</span>
            <span className="inline-flex items-center gap-1"><ClockIcon size={13} /> {post.readingMinutes} min read</span>
            <span>{post.likeCount} likes</span>
            <span>{post.commentCount} comments</span>
          </div>
        </div>
        <div
          aria-hidden
          className="hidden h-[90px] w-[120px] shrink-0 items-center justify-center rounded-lg font-serif text-3xl font-bold text-white sm:flex"
          style={{ background: `linear-gradient(135deg, ${post.publicationColor}, ${post.publicationColor}bb)` }}
        >
          {post.title.trim().charAt(0).toUpperCase() || "S"}
        </div>
      </button>
    </article>
  );
}
