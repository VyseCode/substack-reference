"use client";

import { useCallback, useEffect, useState } from "react";
import type { Post, Publication, Subscription, User } from "@/components/types";
import { Avatar, Badge, Button, EmptyState, ErrorState, PubMark, Skeleton } from "@/components/ui/primitives";
import { PostCard } from "@/components/PostCard";
import { apiDelete, apiGet } from "@/components/api";
import { fmtDate, money } from "@/lib/serialize";
import {
  BookOpenIcon, BookmarkIcon, CompassIcon, FlameIcon, HeadphonesIcon, HistoryIcon,
  HomeIcon, InboxIcon, MailIcon, TrophyIcon,
} from "@/components/icons";

/* ---------------- Home feed ---------------- */

export function HomeView({ user, onOpenPost, onDiscover }: { user: User; onOpenPost: (id: string) => void; onDiscover: () => void }) {
  const [posts, setPosts] = useState<Post[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [streak, setStreak] = useState<{ streakDays: number; totalRead: number } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await apiGet<{ posts: Post[] } & { meta?: { nextCursor?: string | null } }>("/api/feed?limit=20");
      setPosts(data.posts);
      setNextCursor(data.meta?.nextCursor ?? null);
      const s = await apiGet<{ streakDays: number; totalRead: number }>("/api/users/me/streak");
      setStreak(s);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load your feed.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(t);
  }, [load]);

  async function loadMore() {
    if (!nextCursor) return;
    setLoadingMore(true);
    try {
      const data = await apiGet<{ posts: Post[] } & { meta?: { nextCursor?: string | null } }>(`/api/feed?limit=20&cursor=${encodeURIComponent(nextCursor)}`);
      setPosts((prev) => [...prev, ...data.posts]);
      setNextCursor(data.meta?.nextCursor ?? null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load more posts.");
    } finally {
      setLoadingMore(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-[680px] px-4 py-6">
      <div className="mb-2 flex flex-wrap items-center gap-3">
        <h1 className="font-serif text-[26px] font-bold">Your feed</h1>
        {streak && streak.streakDays > 0 ? (
          <Badge tone="warning"><FlameIcon size={12} /> {streak.streakDays}-day reading streak</Badge>
        ) : null}
        {streak ? <span className="text-[13px] text-text-muted">{streak.totalRead} posts read</span> : null}
      </div>
      <p className="mb-4 text-sm text-text-secondary">Latest posts from publications you subscribe to, {user.name.split(" ")[0]}.</p>

      {loading ? (
        <div aria-busy="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex gap-4 border-b border-border-subtle py-5">
              <div className="flex-1 space-y-2"><Skeleton className="h-5 w-3/4" /><Skeleton className="h-4 w-1/2" /></div>
              <Skeleton className="h-[90px] w-[120px]" />
            </div>
          ))}
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : posts.length === 0 ? (
        <EmptyState
          icon={<HomeIcon size={28} />}
          title="Your feed is empty"
          body="Subscribe to a publication and its newest posts will show up here."
          action={<Button size="sm" onClick={onDiscover}><CompassIcon size={15} /> Discover publications</Button>}
        />
      ) : (
        <>
          <div>{posts.map((p) => <PostCard key={p.id} post={p} onOpen={onOpenPost} />)}</div>
          {nextCursor ? (
            <div className="py-6 text-center">
              <Button variant="secondary" loading={loadingMore} onClick={() => void loadMore()}>Load more</Button>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

/* ---------------- Inbox ---------------- */

export function InboxView({ onOpenPost }: { onOpenPost: (id: string) => void }) {
  const [posts, setPosts] = useState<Post[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await apiGet<{ posts: Post[]; unread: number }>("/api/inbox?limit=50");
      setPosts(data.posts);
      setUnread(data.unread);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load your inbox.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(t);
  }, [load]);

  return (
    <div className="mx-auto w-full max-w-[680px] px-4 py-6">
      <div className="mb-2 flex items-center gap-3">
        <h1 className="font-serif text-[26px] font-bold">Inbox</h1>
        {unread > 0 ? <Badge tone="accent">{unread} unread</Badge> : null}
      </div>
      <p className="mb-4 text-sm text-text-secondary">Every post from your subscriptions, newest first. Opening a post marks it read.</p>
      {loading ? (
        <div aria-busy="true" className="space-y-3">
          <Skeleton className="h-16 w-full" /><Skeleton className="h-16 w-full" /><Skeleton className="h-16 w-full" />
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : posts.length === 0 ? (
        <EmptyState icon={<InboxIcon size={28} />} title="Inbox zero" body="No posts from your subscriptions yet. Subscribe to something good." />
      ) : (
        <div>{posts.map((p) => <PostCard key={p.id} post={p} onOpen={onOpenPost} />)}</div>
      )}
    </div>
  );
}

/* ---------------- Discover ---------------- */

export function DiscoverView({ onOpenPublication }: { onOpenPublication: (slug: string) => void }) {
  const [pubs, setPubs] = useState<Publication[]>([]);
  const [topics, setTopics] = useState<string[]>([]);
  const [topic, setTopic] = useState<string>("");
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ limit: "50" });
      if (topic) params.set("topic", topic);
      if (q.trim().length >= 2) params.set("q", q.trim());
      const data = await apiGet<{ publications: Publication[]; topics: string[] }>(`/api/publications?${params.toString()}`);
      setPubs(data.publications);
      setTopics(data.topics);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load publications.");
    } finally {
      setLoading(false);
    }
  }, [topic, q]);

  useEffect(() => {
    const t = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(t);
  }, [load]);

  return (
    <div className="mx-auto w-full max-w-[680px] px-4 py-6">
      <h1 className="font-serif text-[26px] font-bold">Discover</h1>
      <p className="mt-1 mb-4 text-sm text-text-secondary">Independent publications across every topic. Subscribe free or go paid (simulated).</p>

      <div className="mb-4 flex flex-wrap gap-1.5" role="group" aria-label="Filter by topic">
        <button type="button" onClick={() => setTopic("")} className={`rounded-full border px-3 py-1 text-[13px] font-medium ${topic === "" ? "border-accent bg-accent text-white" : "border-border-strong text-text-secondary hover:bg-bg-hover"}`}>All topics</button>
        {topics.map((t) => (
          <button key={t} type="button" onClick={() => setTopic(t)} className={`rounded-full border px-3 py-1 text-[13px] font-medium ${topic === t ? "border-accent bg-accent text-white" : "border-border-strong text-text-secondary hover:bg-bg-hover"}`}>{t}</button>
        ))}
      </div>

      <label htmlFor="discover-q" className="sr-only">Search publications</label>
      <input
        id="discover-q"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search publications…"
        className="mb-5 w-full rounded-md border border-border-strong bg-bg-input px-3 py-2.5 text-[15px] placeholder:text-text-muted focus:border-accent focus:outline-none"
      />

      {loading ? (
        <div aria-busy="true" className="grid gap-3 sm:grid-cols-2">
          {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-28 w-full" />)}
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : pubs.length === 0 ? (
        <EmptyState icon={<CompassIcon size={28} />} title="Nothing matches" body="Try a different topic or search term." />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {pubs.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onOpenPublication(p.slug)}
              className="flex flex-col rounded-xl border border-border-subtle bg-bg-panel p-4 text-left transition-colors hover:bg-bg-hover"
            >
              <span className="flex items-center gap-3">
                <PubMark name={p.name} color={p.logoColor} size={44} />
                <span className="min-w-0">
                  <span className="block truncate font-serif text-[17px] font-bold">{p.name}</span>
                  <span className="block text-[12px] text-text-muted">{p.topic} · {p.subscriberCount} subscribers</span>
                </span>
              </span>
              <span className="mt-2.5 line-clamp-2 text-sm text-text-secondary">{p.tagline || p.about}</span>
              <span className="mt-3 flex items-center gap-2">
                <Badge tone="neutral">Free</Badge>
                {p.tiers.paidEnabled ? <Badge tone="warning">Paid {money(p.tiers.monthlyCents)}/mo</Badge> : null}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------------- Saved / History ---------------- */

export function SavedView({ onOpenPost }: { onOpenPost: (id: string) => void }) {
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiGet<{ posts: Post[] }>("/api/bookmarks?limit=50");
      setPosts(data.posts);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load bookmarks.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(t);
  }, [load]);

  return (
    <div className="mx-auto w-full max-w-[680px] px-4 py-6">
      <h1 className="font-serif text-[26px] font-bold">Saved</h1>
      <p className="mt-1 mb-4 text-sm text-text-secondary">Posts you bookmarked for later.</p>
      {loading ? <div aria-busy="true" className="space-y-3"><Skeleton className="h-16 w-full" /><Skeleton className="h-16 w-full" /></div>
        : error ? <ErrorState message={error} onRetry={() => void load()} />
        : posts.length === 0 ? <EmptyState icon={<BookmarkIcon size={28} />} title="Nothing saved yet" body="Tap the bookmark icon on any post to save it here." />
        : <div>{posts.map((p) => <PostCard key={p.id} post={p} onOpen={onOpenPost} />)}</div>}
    </div>
  );
}

export function HistoryView({ onOpenPost }: { onOpenPost: (id: string) => void }) {
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiGet<{ posts: Post[] }>("/api/history?limit=50");
      setPosts(data.posts);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load history.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(t);
  }, [load]);

  return (
    <div className="mx-auto w-full max-w-[680px] px-4 py-6">
      <h1 className="font-serif text-[26px] font-bold">Reading history</h1>
      <p className="mt-1 mb-4 text-sm text-text-secondary">Posts you have opened, most recent first.</p>
      {loading ? <div aria-busy="true" className="space-y-3"><Skeleton className="h-16 w-full" /><Skeleton className="h-16 w-full" /></div>
        : error ? <ErrorState message={error} onRetry={() => void load()} />
        : posts.length === 0 ? <EmptyState icon={<HistoryIcon size={28} />} title="No reading history" body="Open a post and it will be recorded here." />
        : <div>{posts.map((p) => <PostCard key={p.id} post={p} onOpen={onOpenPost} />)}</div>}
    </div>
  );
}

/* ---------------- Digest (simulated email) ---------------- */

type DigestData = {
  simulated: boolean;
  posts: Post[];
  outbox: { to: string; subject: string; bodyPreview: string; at: string; simulated: boolean }[];
};

export function DigestView({ onOpenPost }: { onOpenPost: (id: string) => void }) {
  const [data, setData] = useState<DigestData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const d = await apiGet<DigestData>("/api/digest");
      setData(d);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load digest.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(t);
  }, [load]);

  return (
    <div className="mx-auto w-full max-w-[680px] px-4 py-6">
      <div className="mb-2 flex items-center gap-2">
        <MailIcon size={22} className="text-accent" />
        <h1 className="font-serif text-[26px] font-bold">Weekly digest</h1>
        <Badge tone="warning">Simulated email</Badge>
      </div>
      <p className="mb-4 text-sm text-text-secondary">A simulated weekly email of new posts from your subscriptions. Nothing is actually sent — the outbox below shows what would go out.</p>
      {loading ? <div aria-busy="true" className="space-y-3"><Skeleton className="h-16 w-full" /><Skeleton className="h-24 w-full" /></div>
        : error ? <ErrorState message={error} onRetry={() => void load()} />
        : data ? (
          <>
            {data.posts.length === 0 ? (
              <EmptyState icon={<MailIcon size={28} />} title="Quiet week" body="No new posts from your subscriptions in the last 7 days." />
            ) : (
              <div>{data.posts.map((p) => <PostCard key={p.id} post={p} onOpen={onOpenPost} />)}</div>
            )}
            <h2 className="mt-8 mb-3 font-serif text-lg font-bold">Simulated outbox</h2>
            <div className="space-y-2">
              {data.outbox.map((m, i) => (
                <div key={i} className="rounded-lg border border-border-subtle bg-bg-panel px-4 py-3 text-sm">
                  <p className="font-medium">{m.subject}</p>
                  <p className="text-[13px] text-text-muted">To {m.to} · {fmtDate(m.at)}</p>
                  <p className="mt-1 text-text-secondary">{m.bodyPreview}</p>
                </div>
              ))}
            </div>
          </>
        ) : null}
    </div>
  );
}

/* ---------------- Referral leaderboard ---------------- */

type LeaderRow = { rank: number; userId: string; name: string; avatarColor: string; referralCode: string; referralCount: number };

export function LeaderboardView({ user }: { user: User }) {
  const [rows, setRows] = useState<LeaderRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiGet<{ leaderboard: LeaderRow[] }>("/api/referrals/leaderboard?limit=20");
      setRows(data.leaderboard);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load leaderboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(t);
  }, [load]);

  return (
    <div className="mx-auto w-full max-w-[680px] px-4 py-6">
      <div className="mb-2 flex items-center gap-2">
        <TrophyIcon size={22} className="text-accent" />
        <h1 className="font-serif text-[26px] font-bold">Referral leaderboard</h1>
        <Badge tone="warning">Simulated</Badge>
      </div>
      <p className="mb-4 text-sm text-text-secondary">
        Share your code <span className="font-mono font-semibold text-text-primary">{user.referralCode ?? "—"}</span> — when someone subscribes with it, your count goes up. You currently have {user.referralCount} referrals.
      </p>
      {loading ? <div aria-busy="true" className="space-y-2"><Skeleton className="h-12 w-full" /><Skeleton className="h-12 w-full" /><Skeleton className="h-12 w-full" /></div>
        : error ? <ErrorState message={error} onRetry={() => void load()} />
        : rows.length === 0 ? <EmptyState icon={<TrophyIcon size={28} />} title="No referrals yet" body="Be the first on the board — share your referral code." />
        : (
          <div className="overflow-hidden rounded-xl border border-border-subtle bg-bg-panel">
            {rows.map((r) => (
              <div key={r.userId} className={`flex items-center gap-3 border-b border-border-subtle px-4 py-3 last:border-b-0 ${r.userId === user.id ? "bg-accent-soft" : ""}`}>
                <span className="w-8 text-center font-serif text-lg font-bold text-text-muted">{r.rank}</span>
                <Avatar name={r.name} color={r.avatarColor} size={34} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{r.name}{r.userId === user.id ? " (you)" : ""}</p>
                  <p className="font-mono text-[12px] text-text-muted">{r.referralCode}</p>
                </div>
                <Badge tone={r.rank <= 3 ? "warning" : "neutral"}>{r.referralCount} referrals</Badge>
              </div>
            ))}
          </div>
        )}
    </div>
  );
}

/* ---------------- Search ---------------- */

export function SearchView({ q, onOpenPost, onOpenPublication }: { q: string; onOpenPost: (id: string) => void; onOpenPublication: (slug: string) => void }) {
  const [posts, setPosts] = useState<Post[]>([]);
  const [pubs, setPubs] = useState<Publication[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await apiGet<{ posts: Post[]; publications: Publication[] }>(`/api/search?q=${encodeURIComponent(q)}&limit=20`);
      setPosts(data.posts);
      setPubs(data.publications);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Search failed.");
    } finally {
      setLoading(false);
    }
  }, [q]);

  useEffect(() => {
    const t = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(t);
  }, [load]);

  return (
    <div className="mx-auto w-full max-w-[680px] px-4 py-6">
      <h1 className="font-serif text-[26px] font-bold">Results for “{q}”</h1>
      {loading ? <div aria-busy="true" className="mt-6 space-y-3"><Skeleton className="h-16 w-full" /><Skeleton className="h-16 w-full" /></div>
        : error ? <ErrorState message={error} onRetry={() => void load()} />
        : posts.length === 0 && pubs.length === 0 ? (
          <EmptyState icon={<BookOpenIcon size={28} />} title="No results" body={`Nothing matched “${q}”. Try different keywords.`} />
        ) : (
          <>
            {pubs.length > 0 ? (
              <section className="mt-5">
                <h2 className="mb-2 text-[13px] font-semibold tracking-wide text-text-muted uppercase">Publications</h2>
                <div className="space-y-2">
                  {pubs.map((p) => (
                    <button key={p.id} type="button" onClick={() => onOpenPublication(p.slug)} className="flex w-full items-center gap-3 rounded-lg border border-border-subtle bg-bg-panel px-3.5 py-3 text-left hover:bg-bg-hover">
                      <PubMark name={p.name} color={p.logoColor} size={36} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-serif font-bold">{p.name}</span>
                        <span className="block truncate text-[13px] text-text-secondary">{p.tagline || p.topic}</span>
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            ) : null}
            {posts.length > 0 ? (
              <section className="mt-6">
                <h2 className="mb-1 text-[13px] font-semibold tracking-wide text-text-muted uppercase">Posts</h2>
                <div>{posts.map((p) => <PostCard key={p.id} post={p} onOpen={onOpenPost} />)}</div>
              </section>
            ) : null}
          </>
        )}
    </div>
  );
}

/* ---------------- Settings ---------------- */

export function SettingsView({ user, onUpdated, notify }: { user: User; onUpdated: (u: User) => void; notify: (msg: string, tone?: "success" | "error" | "info") => void }) {
  const [name, setName] = useState(user.name);
  const [bio, setBio] = useState(user.bio);
  const [color, setColor] = useState(user.avatarColor);
  const [prefs, setPrefs] = useState(user.prefs);
  const [subs, setSubs] = useState<Subscription[]>([]);
  const [streak, setStreak] = useState<{ streakDays: number; totalRead: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [s, st] = await Promise.all([
        apiGet<{ subscriptions: Subscription[] }>("/api/subscriptions"),
        apiGet<{ streakDays: number; totalRead: number }>("/api/users/me/streak"),
      ]);
      setSubs(s.subscriptions);
      setStreak(st);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load settings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(t);
  }, [load]);

  async function saveProfile() {
    setSaving(true);
    try {
      const { apiPatch } = await import("@/components/api");
      const data = await apiPatch<{ user: User }>("/api/users/me", { name: name.trim(), bio, avatarColor: color, prefs });
      onUpdated(data.user);
      notify("Profile saved");
    } catch (e) {
      notify(e instanceof Error ? e.message : "Could not save profile.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function cancelSub(id: string) {
    try {
      await apiDelete(`/api/subscriptions/${id}`);
      setSubs((prev) => prev.map((s) => (s.id === id ? { ...s, status: "cancelled" } : s)));
      notify("Subscription cancelled", "info");
    } catch (e) {
      notify(e instanceof Error ? e.message : "Could not cancel subscription.", "error");
    }
  }

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-[680px] px-4 py-8" aria-busy="true">
        <Skeleton className="h-8 w-40" /><Skeleton className="mt-6 h-32 w-full" /><Skeleton className="mt-4 h-32 w-full" />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[680px] px-4 py-6">
      <h1 className="font-serif text-[26px] font-bold">Settings</h1>
      {error ? <div className="mt-3"><ErrorState message={error} onRetry={() => void load()} /></div> : null}

      <section className="mt-6 rounded-xl border border-border-subtle bg-bg-panel p-5" aria-label="Profile">
        <h2 className="font-serif text-lg font-bold">Profile</h2>
        <div className="mt-4 flex items-center gap-3">
          <Avatar name={name || user.name} color={color} size={52} />
          <div>
            <p className="text-sm font-semibold">{user.email}</p>
            <p className="text-[13px] text-text-muted">Role: {user.role} · Referral code: <span className="font-mono">{user.referralCode ?? "—"}</span></p>
          </div>
        </div>
        <div className="mt-4 space-y-4">
          <div>
            <label htmlFor="set-name" className="mb-1.5 block text-sm font-medium">Display name</label>
            <input id="set-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} className="w-full rounded-md border border-border-strong bg-bg-input px-3 py-2.5 text-[15px] focus:border-accent focus:outline-none" />
          </div>
          <div>
            <label htmlFor="set-bio" className="mb-1.5 block text-sm font-medium">Bio</label>
            <textarea id="set-bio" value={bio} onChange={(e) => setBio(e.target.value)} rows={3} maxLength={500} className="w-full rounded-md border border-border-strong bg-bg-input px-3 py-2.5 text-[15px] focus:border-accent focus:outline-none" />
          </div>
          <div>
            <label htmlFor="set-avatar-color" className="mb-1.5 block text-sm font-medium">Avatar color</label>
            <div className="flex items-center gap-2">
              <input type="color" id="set-avatar-picker" value={/^#[0-9a-fA-F]{6}$/.test(color) ? color : "#e8590c"} onChange={(e) => setColor(e.target.value)} className="h-10 w-12 cursor-pointer rounded-md border border-border-strong bg-bg-panel" aria-label="Pick avatar color" />
              <input id="set-avatar-color" value={color} onChange={(e) => setColor(e.target.value)} className="w-full rounded-md border border-border-strong bg-bg-input px-3 py-2.5 text-[15px] focus:border-accent focus:outline-none" />
            </div>
          </div>
          <Button loading={saving} onClick={() => void saveProfile()}>Save profile</Button>
        </div>
      </section>

      <section className="mt-5 rounded-xl border border-border-subtle bg-bg-panel p-5" aria-label="Reading stats">
        <h2 className="font-serif text-lg font-bold">Reading</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          <Badge tone="warning"><FlameIcon size={12} /> {streak?.streakDays ?? 0}-day streak</Badge>
          <Badge>{streak?.totalRead ?? 0} posts read</Badge>
          <Badge tone="accent">Referrals: {user.referralCount}</Badge>
        </div>
      </section>

      <section className="mt-5 rounded-xl border border-border-subtle bg-bg-panel p-5" aria-label="Notification preferences">
        <h2 className="font-serif text-lg font-bold">Notifications</h2>
        <div className="mt-3 space-y-3">
          {([
            ["emailDigest", "Weekly email digest (simulated)"],
            ["newPostAlerts", "New post alerts"],
            ["commentAlerts", "Comment alerts"],
          ] as const).map(([key, label]) => (
            <label key={key} className="flex cursor-pointer items-center justify-between gap-3 text-sm">
              <span>{label}</span>
              <input
                type="checkbox"
                checked={prefs[key]}
                onChange={(e) => setPrefs((p) => ({ ...p, [key]: e.target.checked }))}
                className="h-5 w-5 accent-[#e8590c]"
                aria-label={label}
              />
            </label>
          ))}
        </div>
        <Button variant="secondary" size="sm" className="mt-4" loading={saving} onClick={() => void saveProfile()}>Save preferences</Button>
      </section>

      <section className="mt-5 rounded-xl border border-border-subtle bg-bg-panel p-5" aria-label="My subscriptions">
        <h2 className="font-serif text-lg font-bold">My subscriptions</h2>
        {subs.length === 0 ? (
          <p className="mt-2 text-sm text-text-secondary">You are not subscribed to anything yet. Browse Discover to find publications.</p>
        ) : (
          <div className="mt-3 space-y-2">
            {subs.map((s) => (
              <div key={s.id} className="flex flex-wrap items-center gap-2 rounded-lg bg-bg-hover px-3.5 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{s.publicationName}</p>
                  <p className="text-[13px] text-text-muted">
                    {s.tier}{s.tier === "paid" ? ` · ${s.billing} · ${money(s.amountCents)}${s.testCardLast4 ? ` · test card ••${s.testCardLast4}` : ""}` : ""} · since {fmtDate(s.createdAt)}
                  </p>
                </div>
                <Badge tone={s.status === "active" ? "success" : "danger"}>{s.status}</Badge>
                {s.status === "active" ? (
                  <Button variant="ghost" size="sm" className="text-danger hover:bg-danger-soft" onClick={() => void cancelSub(s.id)}>Cancel</Button>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </section>

      <p className="mt-5 flex items-center gap-1.5 text-[12px] text-text-muted">
        <HeadphonesIcon size={13} /> Podcast playback and email delivery are simulated in this reference build.
      </p>
    </div>
  );
}
