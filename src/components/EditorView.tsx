"use client";

import { useCallback, useEffect, useState } from "react";
import type { Post, Publication } from "@/components/types";
import { Badge, Button, ErrorState, Field, Select, Skeleton, TextArea, TextInput } from "@/components/ui/primitives";
import { apiGet, apiPatch, apiPost } from "@/components/api";
import { renderMarkdownLite } from "@/lib/markdown";
import { LockIcon } from "@/components/icons";

export function EditorView({
  postId,
  publicationId,
  userId,
  onDone,
  notify,
}: {
  postId?: string;
  publicationId?: string;
  userId: string;
  onDone: (postId: string) => void;
  notify: (msg: string, tone?: "success" | "error" | "info") => void;
}) {
  const [publications, setPublications] = useState<Publication[]>([]);
  const [pubId, setPubId] = useState(publicationId ?? "");
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [body, setBody] = useState("");
  const [excerpt, setExcerpt] = useState("");
  const [audience, setAudience] = useState<"free" | "paid">("free");
  const [sectionId, setSectionId] = useState<string>("");
  const [tagsText, setTagsText] = useState("");
  const [status, setStatus] = useState<string>("draft");
  const [scheduledAt, setScheduledAt] = useState("");
  const [existingId, setExistingId] = useState<string | null>(postId ?? null);
  const [loading, setLoading] = useState(Boolean(postId));
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState(false);

  const load = useCallback(async () => {
    try {
      const mine = await apiGet<{ publications: Publication[] }>("/api/publications?limit=100");
      const owned = mine.publications.filter((p) => p.ownerId === userId);
      setPublications(owned);
      if (!publicationId && owned.length > 0) setPubId(owned[0].id);
      if (postId) {
        const data = await apiGet<{ post: Post }>(`/api/posts/${postId}?edit=1`);
        const p = data.post;
        setExistingId(p.id);
        setPubId(p.publicationId);
        setTitle(p.title);
        setSubtitle(p.subtitle);
        setBody(p.body ?? "");
        setExcerpt(p.excerpt);
        setAudience(p.audience === "paid" ? "paid" : "free");
        setTagsText(p.tags.join(", "));
        setStatus(p.status);
        if (p.scheduledAt) setScheduledAt(p.scheduledAt.slice(0, 16));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load the editor.");
    } finally {
      setLoading(false);
    }
  }, [postId, publicationId, userId]);

  useEffect(() => {
    const t = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(t);
  }, [load]);

  const currentPub = publications.find((p) => p.id === pubId);

  function collectTags(): string[] {
    return tagsText.split(",").map((t) => t.trim()).filter(Boolean).slice(0, 10);
  }

  async function saveDraft(): Promise<string | null> {
    if (!title.trim()) { notify("Give your post a title first.", "error"); return null; }
    if (!pubId) { notify("Create a publication first.", "error"); return null; }
    setSaving(true);
    try {
      if (existingId) {
        const data = await apiPatch<{ post: Post }>(`/api/posts/${existingId}`, {
          title: title.trim(), subtitle: subtitle.trim(), body, excerpt: excerpt.trim(),
          audience, sectionId: sectionId || null, tags: collectTags(),
        });
        setStatus(data.post.status);
        notify("Draft saved");
        return data.post.id;
      }
      const data = await apiPost<{ post: Post }>("/api/posts", {
        publicationId: pubId, title: title.trim(), subtitle: subtitle.trim(), body,
        excerpt: excerpt.trim(), audience, sectionId: sectionId || null, tags: collectTags(),
      });
      setExistingId(data.post.id);
      notify("Draft created");
      return data.post.id;
    } catch (e) {
      notify(e instanceof Error ? e.message : "Could not save.", "error");
      return null;
    } finally {
      setSaving(false);
    }
  }

  async function publish() {
    const id = existingId ?? (await saveDraft());
    if (!id) return;
    setPublishing(true);
    try {
      const data = await apiPost<{ post: Post }>(`/api/posts/${id}/publish`);
      setStatus(data.post.status);
      notify("Post published");
      onDone(id);
    } catch (e) {
      notify(e instanceof Error ? e.message : "Could not publish.", "error");
    } finally {
      setPublishing(false);
    }
  }

  async function schedule() {
    const id = existingId ?? (await saveDraft());
    if (!id) return;
    if (!scheduledAt) { notify("Pick a future date and time to schedule.", "error"); return; }
    try {
      const data = await apiPatch<{ post: Post }>(`/api/posts/${id}`, {
        status: "scheduled",
        scheduledAt: new Date(scheduledAt).toISOString(),
      });
      setStatus(data.post.status);
      notify("Post scheduled (simulated)");
      onDone(id);
    } catch (e) {
      notify(e instanceof Error ? e.message : "Could not schedule.", "error");
    }
  }

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-[680px] px-4 py-10" aria-busy="true">
        <Skeleton className="h-10 w-3/4" />
        <Skeleton className="mt-4 h-6 w-1/2" />
        <Skeleton className="mt-8 h-4 w-full" />
        <Skeleton className="mt-3 h-4 w-full" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto w-full max-w-[680px] px-4 py-10">
        <ErrorState message={error} onRetry={() => void load()} />
      </div>
    );
  }

  if (publications.length === 0) {
    return (
      <div className="mx-auto w-full max-w-[680px] px-4 py-10 text-center">
        <p className="font-serif text-xl font-bold">You need a publication first</p>
        <p className="mt-2 text-sm text-text-secondary">Create a publication from the dashboard, then come back to write.</p>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[680px] px-4 py-6">
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <Badge tone={status === "published" ? "success" : status === "scheduled" ? "warning" : "neutral"}>
          {status}
        </Badge>
        {audience === "paid" ? <Badge tone="warning"><LockIcon size={11} /> Paid only</Badge> : <Badge tone="success">Free</Badge>}
        <div className="ml-auto flex gap-2">
          <Button variant="ghost" size="sm" onClick={() => setPreview((v) => !v)}>{preview ? "Edit" : "Preview"}</Button>
          <Button variant="secondary" size="sm" loading={saving} onClick={() => void saveDraft()}>Save draft</Button>
          <Button size="sm" loading={publishing} onClick={() => void publish()}>Publish</Button>
        </div>
      </div>

      {preview ? (
        <div>
          <h1 className="font-serif text-[32px] leading-tight font-bold">{title || "Untitled"}</h1>
          {subtitle ? <p className="mt-2 font-serif text-[19px] text-text-secondary">{subtitle}</p> : null}
          <div className="post-body mt-6" dangerouslySetInnerHTML={{ __html: renderMarkdownLite(body) }} />
        </div>
      ) : (
        <div className="space-y-4">
          <div>
            <label htmlFor="post-title" className="sr-only">Title</label>
            <input
              id="post-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Title"
              maxLength={300}
              className="w-full border-none bg-transparent font-serif text-[34px] leading-tight font-bold text-text-primary placeholder:text-text-muted focus:outline-none"
            />
            <label htmlFor="post-subtitle" className="sr-only">Subtitle</label>
            <input
              id="post-subtitle"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder="Subtitle (optional)"
              maxLength={300}
              className="mt-1 w-full border-none bg-transparent font-serif text-[19px] text-text-secondary placeholder:text-text-muted focus:outline-none"
            />
          </div>

          <Field label="Publication" htmlFor="post-pub">
            <Select id="post-pub" value={pubId} onChange={(e) => setPubId(e.target.value)} disabled={Boolean(existingId)}>
              {publications.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </Select>
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Audience" htmlFor="post-audience" hint="Paid posts are hidden behind the paywall for non-subscribers.">
              <Select id="post-audience" value={audience} onChange={(e) => setAudience(e.target.value as "free" | "paid")}>
                <option value="free">Free — everyone</option>
                <option value="paid">Paid — subscribers only</option>
              </Select>
            </Field>
            <Field label="Section" htmlFor="post-section">
              <Select id="post-section" value={sectionId} onChange={(e) => setSectionId(e.target.value)}>
                <option value="">No section</option>
                {(currentPub?.sections ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </Select>
            </Field>
          </div>

          <Field label="Excerpt" htmlFor="post-excerpt" hint="Shown in feeds and search results.">
            <TextInput id="post-excerpt" value={excerpt} onChange={(e) => setExcerpt(e.target.value)} maxLength={500} placeholder="One-line summary…" />
          </Field>

          <Field label="Tags" htmlFor="post-tags" hint="Comma-separated, up to 10.">
            <TextInput id="post-tags" value={tagsText} onChange={(e) => setTagsText(e.target.value)} placeholder="essays, craft, notes" />
          </Field>

          <Field label="Body (markdown-lite)" htmlFor="post-body" hint="Supports ## headings, **bold**, *italic*, `code`, - lists, > quotes, [links](https://…). Raw HTML is escaped.">
            <TextArea
              id="post-body"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={16}
              className="font-mono text-[14px] leading-relaxed"
              placeholder={"Write your post…\n\n## A heading\n\nSome **bold** text and a [link](https://example.test)."}
            />
          </Field>

          <div className="flex flex-wrap items-end gap-3 rounded-lg border border-border-subtle bg-bg-hover px-4 py-3">
            <div className="min-w-[200px] flex-1">
              <Field label="Schedule for (simulated)" htmlFor="post-schedule">
                <TextInput id="post-schedule" type="datetime-local" value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} />
              </Field>
            </div>
            <Button variant="secondary" onClick={() => void schedule()}>Schedule post</Button>
          </div>
        </div>
      )}
    </div>
  );
}
