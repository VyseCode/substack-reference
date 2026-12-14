"use client";

import { useCallback, useEffect, useState } from "react";
import type { Episode, Publication, Series, Subscription, User } from "@/components/types";
import { Badge, Button, EmptyState, ErrorState, PubMark, Skeleton, Tabs } from "@/components/ui/primitives";
import { PostCard } from "@/components/PostCard";
import { SubscribeBox } from "@/components/SubscribeBox";
import { apiGet, apiPost } from "@/components/api";
import { money } from "@/lib/serialize";
import { BookOpenIcon, HeadphonesIcon, LayersIcon, LockIcon, PlayIcon, UsersIcon } from "@/components/icons";
import type { Post } from "@/components/types";

type PubData = { publication: Publication; recommendations: Publication[]; subscription: Subscription | null };

export function PublicationView({
  slug,
  user,
  initialTab,
  onOpenPost,
  onOpenPublication,
  onEditPublication,
  notify,
}: {
  slug: string;
  user: User | null;
  initialTab?: string;
  onOpenPost: (postId: string) => void;
  onOpenPublication: (slug: string) => void;
  onEditPublication: (pubId: string) => void;
  notify: (msg: string, tone?: "success" | "error" | "info") => void;
}) {
  const [data, setData] = useState<PubData | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [series, setSeries] = useState<Series[]>([]);
  const [episodes, setEpisodes] = useState<Episode[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState(initialTab ?? "home");
  const [section, setSection] = useState<string>("all");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const pubData = await apiGet<PubData>(`/api/publications/${slug}`);
      setData(pubData);
      const [postsData, seriesData, epsData] = await Promise.all([
        apiGet<{ posts: Post[] }>(`/api/publications/${slug}/posts?limit=50`),
        apiGet<{ series: Series[] }>(`/api/series?publicationId=${pubData.publication.id}`),
        apiGet<{ episodes: Episode[] }>(`/api/podcasts?publicationId=${pubData.publication.id}`),
      ]);
      setPosts(postsData.posts);
      setSeries(seriesData.series);
      setEpisodes(epsData.episodes);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load this publication.");
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    const t = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(t);
  }, [load]);

  async function playEpisode(ep: Episode) {
    if (!user) { notify("Sign in to play episodes.", "error"); return; }
    try {
      const r = await apiPost<{ episode: Episode }>(`/api/podcasts/${ep.id}/play`);
      setEpisodes((prev) => prev.map((e) => (e.id === ep.id ? r.episode : e)));
      notify(`Playing (simulated): ${ep.title}`, "info");
    } catch (e) {
      notify(e instanceof Error ? e.message : "Could not play episode.", "error");
    }
  }

  async function markSeriesDone(seriesId: string, postId: string) {
    try {
      await apiPost(`/api/series/${seriesId}/progress`, { postId });
      notify("Marked as read in series");
      void load();
    } catch (e) {
      notify(e instanceof Error ? e.message : "Could not update progress.", "error");
    }
  }

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-[680px] px-4 py-10" aria-busy="true">
        <div className="flex flex-col items-center gap-3">
          <Skeleton className="h-16 w-16 rounded-lg" />
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-4 w-80" />
        </div>
        <Skeleton className="mt-10 h-5 w-full" />
        <Skeleton className="mt-3 h-5 w-2/3" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mx-auto w-full max-w-[680px] px-4 py-10">
        <ErrorState message={error || "Publication not found."} onRetry={() => void load()} />
      </div>
    );
  }

  const pub = data.publication;
  const isOwner = Boolean(user && user.id === pub.ownerId);
  const tabs = [
    { id: "home", label: "Home" },
    { id: "archive", label: "Archive" },
    { id: "about", label: "About" },
    { id: "podcast", label: "Podcast" },
    { id: "series", label: "Series" },
  ];
  const visiblePosts = section === "all" ? posts : posts.filter((p) => p.sectionName === section);
  const fmtDuration = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

  return (
    <div className="mx-auto w-full max-w-[680px] px-4">
      <header className="flex flex-col items-center pt-10 pb-2 text-center">
        <PubMark name={pub.name} color={pub.logoColor} size={64} />
        <h1 className="mt-4 font-serif text-[32px] leading-tight font-bold">{pub.name}</h1>
        {pub.tagline ? <p className="mt-1.5 max-w-md text-[15px] text-text-secondary">{pub.tagline}</p> : null}
        <p className="mt-3 inline-flex items-center gap-1.5 text-[13px] text-text-muted">
          <UsersIcon size={14} /> {pub.subscriberCount} subscribers
          {pub.paidSubscriberCount > 0 ? ` · ${pub.paidSubscriberCount} paid` : ""}
          {pub.tiers.paidEnabled ? ` · ${money(pub.tiers.monthlyCents)}/month` : ""}
        </p>
        {isOwner ? (
          <Button variant="secondary" size="sm" className="mt-4" onClick={() => onEditPublication(pub.id)}>
            Edit publication
          </Button>
        ) : null}
      </header>

      <div className="mt-6">
        <Tabs tabs={tabs} active={tab} onChange={setTab} />
      </div>

      {tab === "about" ? (
        <div className="py-8">
          <h2 className="font-serif text-xl font-bold">About {pub.name}</h2>
          <div className="post-body mt-4 whitespace-pre-wrap">
            {pub.about || "No about text yet."}
          </div>
          {pub.welcomeMessage ? (
            <div className="mt-6 rounded-lg border border-border-subtle bg-bg-hover px-4 py-3 text-sm text-text-secondary">
              <span className="font-semibold text-text-primary">Welcome message: </span>
              {pub.welcomeMessage}
            </div>
          ) : null}
          <div className="mt-6 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            <div className="rounded-lg border border-border-subtle px-3 py-2.5"><span className="block text-text-muted">Topic</span><span className="font-medium">{pub.topic}</span></div>
            <div className="rounded-lg border border-border-subtle px-3 py-2.5"><span className="block text-text-muted">Subscribers</span><span className="font-medium">{pub.subscriberCount}</span></div>
            <div className="rounded-lg border border-border-subtle px-3 py-2.5"><span className="block text-text-muted">Paid tier</span><span className="font-medium">{pub.tiers.paidEnabled ? `${money(pub.tiers.monthlyCents)}/mo` : "Off"}</span></div>
            <div className="rounded-lg border border-border-subtle px-3 py-2.5"><span className="block text-text-muted">Yearly</span><span className="font-medium">{pub.tiers.paidEnabled ? `${money(pub.tiers.yearlyCents)}/yr` : "Off"}</span></div>
          </div>
        </div>
      ) : tab === "podcast" ? (
        <div className="py-6">
          <div className="mb-4 flex items-center gap-2">
            <HeadphonesIcon size={20} className="text-accent" />
            <h2 className="font-serif text-xl font-bold">Podcast episodes</h2>
            <Badge tone="warning">Simulated audio</Badge>
          </div>
          {episodes.length === 0 ? (
            <EmptyState icon={<HeadphonesIcon size={28} />} title="No episodes yet" body="Episodes published by this publication will appear here." />
          ) : (
            <div className="divide-y divide-border-subtle">
              {episodes.map((ep) => (
                <div key={ep.id} className="flex items-start gap-3 py-4">
                  <button
                    type="button"
                    onClick={() => void playEpisode(ep)}
                    aria-label={`Play episode ${ep.episodeNumber}: ${ep.title} (simulated)`}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent text-white transition-transform hover:scale-105"
                  >
                    <PlayIcon size={18} />
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className="text-[12px] font-medium tracking-wide text-text-muted uppercase">Episode {ep.episodeNumber} · {fmtDuration(ep.durationSec)} · {ep.playCount} plays</p>
                    <p className="font-serif text-[17px] font-bold">{ep.title}</p>
                    {ep.description ? <p className="mt-0.5 line-clamp-2 text-sm text-text-secondary">{ep.description}</p> : null}
                  </div>
                </div>
              ))}
            </div>
          )}
          <p className="mt-2 text-[12px] text-text-muted">Audio is simulated — pressing play records a play count; no sound is transmitted.</p>
        </div>
      ) : tab === "series" ? (
        <div className="py-6">
          <div className="mb-4 flex items-center gap-2">
            <LayersIcon size={20} className="text-accent" />
            <h2 className="font-serif text-xl font-bold">Series &amp; collections</h2>
            <Badge tone="accent">Reading order</Badge>
          </div>
          {series.length === 0 ? (
            <EmptyState icon={<LayersIcon size={28} />} title="No series yet" body="Ordered collections of posts will appear here." />
          ) : (
            <div className="space-y-6">
              {series.map((s) => (
                <section key={s.id} className="rounded-xl border border-border-subtle bg-bg-panel p-4">
                  <h3 className="font-serif text-lg font-bold">{s.title}</h3>
                  {s.description ? <p className="mt-1 text-sm text-text-secondary">{s.description}</p> : null}
                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-bg-active" role="progressbar" aria-valuenow={s.progressPct} aria-valuemin={0} aria-valuemax={100} aria-label={`${s.title} progress`}>
                    <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${s.progressPct}%` }} />
                  </div>
                  <p className="mt-1.5 text-[13px] text-text-muted">{s.completedCount} of {s.postCount} read · {s.progressPct}%</p>
                  <ol className="mt-3 space-y-1">
                    {s.posts.map((p, i) => (
                      <li key={p.id} className="flex items-center gap-2 rounded-md px-2 py-1.5 hover:bg-bg-hover">
                        <span className="w-6 shrink-0 text-center text-sm font-semibold text-text-muted">{i + 1}</span>
                        <button type="button" onClick={() => onOpenPost(p.id)} className="min-w-0 flex-1 text-left text-[15px] font-medium hover:underline">
                          {p.title}
                        </button>
                        {p.audience === "paid" ? <LockIcon size={14} className="shrink-0 text-warning" /> : null}
                        {user ? (
                          <Button variant="ghost" size="sm" onClick={() => void markSeriesDone(s.id, p.id)}>Mark read</Button>
                        ) : null}
                      </li>
                    ))}
                  </ol>
                </section>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="py-2">
          {pub.sections.length > 1 ? (
            <div className="flex flex-wrap gap-1.5 pt-4" role="group" aria-label="Filter by section">
              <button
                type="button"
                onClick={() => setSection("all")}
                className={`rounded-full border px-3 py-1 text-[13px] font-medium ${section === "all" ? "border-accent bg-accent text-white" : "border-border-strong text-text-secondary hover:bg-bg-hover"}`}
              >
                All
              </button>
              {pub.sections.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSection(s.name)}
                  className={`rounded-full border px-3 py-1 text-[13px] font-medium ${section === s.name ? "border-accent bg-accent text-white" : "border-border-strong text-text-secondary hover:bg-bg-hover"}`}
                >
                  {s.name}
                </button>
              ))}
            </div>
          ) : null}

          {visiblePosts.length === 0 ? (
            <EmptyState icon={<BookOpenIcon size={28} />} title="No posts yet" body={tab === "archive" ? "Published posts will be archived here." : "New posts from this publication will appear here."} />
          ) : (
            <div>
              {visiblePosts.map((p) => <PostCard key={p.id} post={p} onOpen={onOpenPost} />)}
            </div>
          )}

          <div className="py-6">
            <SubscribeBox
              publication={pub}
              subscription={data.subscription}
              isOwner={isOwner}
              onSubscribed={(sub) => setData((d) => (d ? { ...d, subscription: sub } : d))}
              notify={notify}
            />
          </div>

          {data.recommendations.length > 0 ? (
            <section className="border-t border-border-subtle py-6" aria-label="Recommended publications">
              <h2 className="font-serif text-lg font-bold">Recommended by {pub.name}</h2>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {data.recommendations.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => onOpenPublication(r.slug)}
                    className="flex items-start gap-3 rounded-lg border border-border-subtle bg-bg-panel p-3.5 text-left transition-colors hover:bg-bg-hover"
                  >
                    <PubMark name={r.name} color={r.logoColor} size={40} />
                    <span className="min-w-0">
                      <span className="block truncate font-serif font-bold">{r.name}</span>
                      <span className="block truncate text-[13px] text-text-secondary">{r.tagline || r.topic}</span>
                      <span className="mt-0.5 block text-[12px] text-text-muted">{r.subscriberCount} subscribers</span>
                    </span>
                  </button>
                ))}
              </div>
            </section>
          ) : null}
        </div>
      )}
    </div>
  );
}
