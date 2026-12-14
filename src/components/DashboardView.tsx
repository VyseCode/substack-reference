"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { AbTest, Post, Publication } from "@/components/types";
import { Avatar, Badge, Button, EmptyState, ErrorState, Field, Modal, PubMark, Select, Skeleton, Switch, TextArea, TextInput } from "@/components/ui/primitives";
import { apiDelete, apiGet, apiPatch, apiPost } from "@/components/api";
import { money, fmtDate } from "@/lib/serialize";
import {
  ChartIcon, DollarIcon, EyeIcon, FlaskIcon, LockIcon, PenIcon, PlusIcon,
  TrashIcon, UsersIcon,
} from "@/components/icons";

type Stats = {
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
type AnalyticsPoint = { day: string; views: number; opens: number; newSubs: number };
type SubscriberRow = {
  id: string; userId: string; name: string; email: string; avatarColor: string;
  tier: string; billing: string; amountCents: number; status: string; createdAt: string | null;
};
type MyPub = { id: string; name: string; slug: string; topic: string; logoColor: string; subscriberCount: number; paidSubscriberCount: number };

function AnalyticsChart({ points }: { points: AnalyticsPoint[] }) {
  const max = Math.max(1, ...points.map((p) => Math.max(p.views, p.opens)));
  const W = 640;
  const H = 180;
  const pad = 8;
  const step = (W - pad * 2) / Math.max(1, points.length);
  const barW = Math.max(3, step * 0.55);
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Views and opens over the last 30 days">
        {points.map((p, i) => {
          const x = pad + i * step + (step - barW) / 2;
          const vh = (p.views / max) * (H - 28);
          const oh = (p.opens / max) * (H - 28);
          return (
            <g key={p.day}>
              <rect x={x} y={H - 18 - vh} width={barW} height={vh} rx={2} fill="var(--accent)" opacity={0.85}>
                <title>{`${p.day}: ${p.views} views`}</title>
              </rect>
              <rect x={x + barW + 1} y={H - 18 - oh} width={barW} height={oh} rx={2} fill="var(--text-muted)" opacity={0.7}>
                <title>{`${p.day}: ${p.opens} opens`}</title>
              </rect>
            </g>
          );
        })}
        <line x1={pad} y1={H - 18} x2={W - pad} y2={H - 18} stroke="var(--border-strong)" strokeWidth={1} />
      </svg>
      <div className="mt-1 flex items-center gap-4 text-[12px] text-text-muted">
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-accent" /> Views</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-text-muted" /> Opens</span>
        <span className="ml-auto">{points[0]?.day} → {points[points.length - 1]?.day}</span>
      </div>
    </div>
  );
}

export function DashboardView({
  pubId,
  onNewPost,
  onEditPost,
  onOpenPost,
  notify,
}: {
  pubId?: string;
  onNewPost: (publicationId: string) => void;
  onEditPost: (postId: string) => void;
  onOpenPost: (postId: string) => void;
  notify: (msg: string, tone?: "success" | "error" | "info") => void;
}) {
  const [myPubs, setMyPubs] = useState<MyPub[]>([]);
  const [selected, setSelected] = useState<string>(pubId ?? "");
  const [stats, setStats] = useState<Stats | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [subscribers, setSubscribers] = useState<SubscriberRow[]>([]);
  const [series, setSeries] = useState<{ views: number; opens: number; newSubs: number }[]>([]);
  const [points, setPoints] = useState<AnalyticsPoint[]>([]);
  const [abTests, setAbTests] = useState<AbTest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<"posts" | "subscribers" | "settings" | "abtest">("posts");

  // create publication modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newTagline, setNewTagline] = useState("");
  const [newTopic, setNewTopic] = useState("General");
  const [newColor, setNewColor] = useState("#e8590c");
  const [newMonthly, setNewMonthly] = useState("8");
  const [creating, setCreating] = useState(false);

  // settings form
  const [pub, setPub] = useState<Publication | null>(null);
  const [sName, setSName] = useState("");
  const [sTagline, setSTagline] = useState("");
  const [sAbout, setSAbout] = useState("");
  const [sTopic, setSTopic] = useState("");
  const [sColor, setSColor] = useState("#e8590c");
  const [sWelcome, setSWelcome] = useState("");
  const [sMonthly, setSMonthly] = useState("8");
  const [sYearly, setSYearly] = useState("80");
  const [sFree, setSFree] = useState(true);
  const [sPaid, setSPaid] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);
  const [newSection, setNewSection] = useState("");
  const [recTarget, setRecTarget] = useState("");
  const [allPubs, setAllPubs] = useState<Publication[]>([]);
  const [recommendations, setRecommendations] = useState<Publication[]>([]);

  // A/B form
  const [headA, setHeadA] = useState("");
  const [headB, setHeadB] = useState("");
  const [abBusy, setAbBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const all = await apiGet<{ publications: Publication[] }>("/api/publications?limit=100");
      setAllPubs(all.publications);
      const mine = all.publications.filter((p) => p.id === selected || true);
      // Dashboard needs owned pubs: fetch via stats of first owned — use publications list filtered by owner through dashboard endpoint fallback.
      // We determine ownership client-side from ownerId field.
      const owned = all.publications.filter((p) => p.ownerId !== "");
      void mine;
      void owned;
      const target = selected || pubId || "";
      if (!target) {
        // Try to discover owned pubs via /api/publications and pick first owned by current user is unknown here;
        // the dashboard endpoint for a pub 404s for non-owners, so we probe with stored selection.
        setMyPubs([]);
        setLoading(false);
        return;
      }
      const data = await apiGet<{ stats: Stats; posts: Post[]; myPublications: MyPub[] }>(`/api/dashboard/${target}`);
      setStats(data.stats);
      setPosts(data.posts);
      setMyPubs(data.myPublications);
      if (!selected) setSelected(target);
      const [subsData, analyticsData, pubData, abData] = await Promise.all([
        apiGet<{ subscribers: SubscriberRow[] }>(`/api/dashboard/${target}/subscribers?limit=100`),
        apiGet<{ series: AnalyticsPoint[] }>(`/api/dashboard/${target}/analytics?days=30`),
        apiGet<{ publication: Publication; recommendations: Publication[] }>(`/api/publications/${all.publications.find((p) => p.id === target)?.slug ?? ""}`),
        apiGet<{ tests: AbTest[] }>(`/api/ab-tests?publicationId=${target}`),
      ]);
      setSubscribers(subsData.subscribers);
      setPoints(analyticsData.series);
      setSeries(analyticsData.series);
      setAbTests(abData.tests);
      const p = pubData.publication;
      setPub(p);
      setRecommendations(pubData.recommendations);
      setSName(p.name); setSTagline(p.tagline); setSAbout(p.about); setSTopic(p.topic);
      setSColor(p.logoColor); setSWelcome(p.welcomeMessage);
      setSMonthly(String(p.tiers.monthlyCents / 100)); setSYearly(String(p.tiers.yearlyCents / 100));
      setSFree(p.tiers.freeEnabled); setSPaid(p.tiers.paidEnabled);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load dashboard.");
    } finally {
      setLoading(false);
    }
  }, [selected, pubId]);

  useEffect(() => {
    const t = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(t);
  }, [load]);

  const totals = useMemo(() => ({
    views: points.reduce((a, p) => a + p.views, 0),
    opens: points.reduce((a, p) => a + p.opens, 0),
    newSubs: points.reduce((a, p) => a + p.newSubs, 0),
  }), [points]);
  void series;

  async function createPublication() {
    if (!newName.trim()) { notify("Publication name is required.", "error"); return; }
    setCreating(true);
    try {
      const data = await apiPost<{ publication: Publication }>("/api/publications", {
        name: newName.trim(), tagline: newTagline.trim(), topic: newTopic.trim() || "General",
        logoColor: newColor, monthlyCents: Math.round(Number(newMonthly || "8") * 100),
        yearlyCents: Math.round(Number(newMonthly || "8") * 10 * 100),
      });
      setCreateOpen(false);
      setNewName(""); setNewTagline("");
      notify(`Created ${data.publication.name}`);
      setSelected(data.publication.id);
    } catch (e) {
      notify(e instanceof Error ? e.message : "Could not create publication.", "error");
    } finally {
      setCreating(false);
    }
  }

  async function saveSettings() {
    if (!pub) return;
    setSavingSettings(true);
    try {
      const data = await apiPatch<{ publication: Publication }>(`/api/publications/${pub.slug}`, {
        name: sName.trim(), tagline: sTagline.trim(), about: sAbout, topic: sTopic.trim() || "General",
        logoColor: sColor, welcomeMessage: sWelcome,
        freeEnabled: sFree, paidEnabled: sPaid,
        monthlyCents: Math.round(Number(sMonthly || "0") * 100),
        yearlyCents: Math.round(Number(sYearly || "0") * 100),
      });
      setPub(data.publication);
      notify("Publication settings saved");
      void load();
    } catch (e) {
      notify(e instanceof Error ? e.message : "Could not save settings.", "error");
    } finally {
      setSavingSettings(false);
    }
  }

  async function addSection() {
    if (!pub || !newSection.trim()) return;
    try {
      await apiPost(`/api/publications/${pub.id}/sections`, { name: newSection.trim() });
      setNewSection("");
      notify("Section added");
      void load();
    } catch (e) {
      notify(e instanceof Error ? e.message : "Could not add section.", "error");
    }
  }

  async function removeSection(sectionId: string) {
    if (!pub) return;
    try {
      await apiDelete(`/api/publications/${pub.id}/sections/${sectionId}`);
      notify("Section removed", "info");
      void load();
    } catch (e) {
      notify(e instanceof Error ? e.message : "Could not remove section.", "error");
    }
  }

  async function addRecommendation() {
    if (!pub || !recTarget) return;
    try {
      const data = await apiPost<{ recommendations: Publication[] }>(`/api/publications/${pub.id}/recommendations`, { recommendedId: recTarget, note: "" });
      setRecommendations(data.recommendations);
      setRecTarget("");
      notify("Recommendation added");
    } catch (e) {
      notify(e instanceof Error ? e.message : "Could not add recommendation.", "error");
    }
  }

  async function removeRecommendation(recommendedId: string) {
    if (!pub) return;
    try {
      const data = await apiDelete<{ recommendations: Publication[] }>(`/api/publications/${pub.id}/recommendations?publicationId=${pub.id}&recommendedId=${recommendedId}`);
      setRecommendations(data.recommendations);
      notify("Recommendation removed", "info");
    } catch (e) {
      notify(e instanceof Error ? e.message : "Could not remove recommendation.", "error");
    }
  }

  async function deletePost(postId: string) {
    try {
      await apiDelete(`/api/posts/${postId}`);
      setPosts((prev) => prev.filter((p) => p.id !== postId));
      notify("Post deleted", "info");
    } catch (e) {
      notify(e instanceof Error ? e.message : "Could not delete post.", "error");
    }
  }

  async function createAbTest() {
    if (!selected || !headA.trim() || !headB.trim()) { notify("Enter both headlines.", "error"); return; }
    setAbBusy(true);
    try {
      const data = await apiPost<{ test: AbTest }>("/api/ab-tests", {
        publicationId: selected, headlineA: headA.trim(), headlineB: headB.trim(),
      });
      setAbTests((prev) => [data.test, ...prev]);
      setHeadA(""); setHeadB("");
      notify("A/B test created (simulated results)");
    } catch (e) {
      notify(e instanceof Error ? e.message : "Could not create A/B test.", "error");
    } finally {
      setAbBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-5xl px-4 py-8" aria-busy="true">
        <Skeleton className="h-8 w-56" />
        <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Skeleton className="h-24" /><Skeleton className="h-24" /><Skeleton className="h-24" /><Skeleton className="h-24" />
        </div>
        <Skeleton className="mt-6 h-48 w-full" />
      </div>
    );
  }

  if (error && !stats) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-10">
        <ErrorState message={error} onRetry={() => void load()} />
        <div className="mt-4 text-center">
          <Button onClick={() => setCreateOpen(true)}><PlusIcon size={16} /> Create publication</Button>
        </div>
        <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create publication">
          <CreatePubForm
            name={newName} setName={setNewName} tagline={newTagline} setTagline={setNewTagline}
            topic={newTopic} setTopic={setNewTopic} color={newColor} setColor={setNewColor}
            monthly={newMonthly} setMonthly={setNewMonthly} busy={creating} onSubmit={() => void createPublication()}
          />
        </Modal>
      </div>
    );
  }

  const statCards = stats ? [
    { label: "Subscribers", value: String(stats.subscriberCount), sub: `${stats.paidSubscriberCount} paid · ${stats.freeSubscriberCount} free`, icon: <UsersIcon size={18} /> },
    { label: "MRR (simulated)", value: money(stats.mrrCents), sub: "monthly recurring, test billing", icon: <DollarIcon size={18} /> },
    { label: "Total views", value: String(stats.totalViews), sub: `${stats.publishedCount} published posts`, icon: <EyeIcon size={18} /> },
    { label: "Open rate", value: `${stats.openRate}%`, sub: `${stats.totalOpens} opens`, icon: <ChartIcon size={18} /> },
  ] : [];

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-serif text-2xl font-bold">Dashboard</h1>
        {myPubs.length > 1 ? (
          <Select aria-label="Select publication" value={selected} onChange={(e) => setSelected(e.target.value)} className="w-auto">
            {myPubs.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </Select>
        ) : pub ? (
          <span className="inline-flex items-center gap-2 text-sm text-text-secondary">
            <PubMark name={pub.name} color={pub.logoColor} size={28} /> {pub.name}
          </span>
        ) : null}
        <div className="ml-auto flex gap-2">
          <Button variant="secondary" size="sm" onClick={() => setCreateOpen(true)}><PlusIcon size={15} /> New publication</Button>
          <Button size="sm" disabled={!selected} onClick={() => selected && onNewPost(selected)}><PenIcon size={15} /> New post</Button>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {statCards.map((c) => (
          <div key={c.label} className="rounded-xl border border-border-subtle bg-bg-panel px-4 py-4">
            <p className="flex items-center gap-1.5 text-[12px] font-medium tracking-wide text-text-muted uppercase">{c.icon} {c.label}</p>
            <p className="mt-1.5 font-serif text-[26px] leading-none font-bold">{c.value}</p>
            <p className="mt-1.5 text-[12px] text-text-muted">{c.sub}</p>
          </div>
        ))}
      </div>

      <div className="mt-6 rounded-xl border border-border-subtle bg-bg-panel px-4 py-4">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <h2 className="font-serif text-lg font-bold">Audience analytics</h2>
          <Badge tone="accent">Last 30 days</Badge>
          <span className="ml-auto text-[13px] text-text-muted">{totals.views} views · {totals.opens} opens · {totals.newSubs} new subs</span>
        </div>
        {points.length === 0 || totals.views === 0 ? (
          <p className="py-6 text-center text-sm text-text-muted">No analytics yet — publish a post to start collecting views.</p>
        ) : (
          <AnalyticsChart points={points} />
        )}
      </div>

      <div className="mt-6 flex gap-1 border-b border-border-subtle" role="tablist" aria-label="Dashboard sections">
        {([["posts", "Posts"], ["subscribers", "Subscribers"], ["settings", "Publication settings"], ["abtest", "A/B headlines"]] as const).map(([id, label]) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`border-b-2 px-3 py-2.5 text-sm font-medium ${tab === id ? "border-accent text-text-primary" : "border-transparent text-text-secondary hover:text-text-primary"}`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "posts" ? (
        <div className="py-4">
          {posts.length === 0 ? (
            <EmptyState icon={<PenIcon size={28} />} title="No posts yet" body="Write your first post — drafts, scheduled and published posts live here." action={<Button size="sm" disabled={!selected} onClick={() => selected && onNewPost(selected)}>New post</Button>} />
          ) : (
            <div className="overflow-hidden rounded-xl border border-border-subtle bg-bg-panel">
              {posts.map((p) => (
                <div key={p.id} className="flex items-center gap-3 border-b border-border-subtle px-4 py-3 last:border-b-0 hover:bg-bg-hover">
                  <div className="min-w-0 flex-1">
                    <button type="button" onClick={() => onOpenPost(p.id)} className="block max-w-full truncate text-left font-serif text-[16px] font-bold hover:underline">
                      {p.title}
                    </button>
                    <p className="mt-0.5 flex flex-wrap items-center gap-2 text-[12px] text-text-muted">
                      <Badge tone={p.status === "published" ? "success" : p.status === "scheduled" ? "warning" : "neutral"}>{p.status}</Badge>
                      {p.audience === "paid" ? <span className="inline-flex items-center gap-1 text-warning"><LockIcon size={11} /> Paid</span> : <span>Free</span>}
                      <span>{fmtDate(p.publishedAt ?? p.createdAt)}</span>
                      <span>{p.viewCount} views</span>
                      <span>{p.likeCount} likes</span>
                    </p>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => onEditPost(p.id)}>Edit</Button>
                  <Button variant="ghost" size="sm" className="text-danger hover:bg-danger-soft" onClick={() => void deletePost(p.id)} aria-label={`Delete ${p.title}`}>
                    <TrashIcon size={15} />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : null}

      {tab === "subscribers" ? (
        <div className="py-4">
          <p className="mb-3 text-[13px] text-text-muted">Subscriber list is simulated billing data — test cards only, no real charges.</p>
          {subscribers.length === 0 ? (
            <EmptyState icon={<UsersIcon size={28} />} title="No subscribers yet" body="When readers subscribe, they will appear here." />
          ) : (
            <div className="overflow-hidden rounded-xl border border-border-subtle bg-bg-panel">
              {subscribers.map((s) => (
                <div key={s.id} className="flex items-center gap-3 border-b border-border-subtle px-4 py-3 last:border-b-0">
                  <Avatar name={s.name} color={s.avatarColor} size={34} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{s.name}</p>
                    <p className="truncate text-[13px] text-text-muted">{s.email} · joined {fmtDate(s.createdAt)}</p>
                  </div>
                  <Badge tone={s.tier === "paid" ? "warning" : "neutral"}>{s.tier}{s.tier === "paid" ? ` · ${s.billing} · ${money(s.amountCents)}` : ""}</Badge>
                  <Badge tone={s.status === "active" ? "success" : "danger"}>{s.status}</Badge>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : null}

      {tab === "settings" && pub ? (
        <div className="grid gap-6 py-5 lg:grid-cols-2">
          <div className="space-y-4">
            <Field label="Publication name" htmlFor="set-name"><TextInput id="set-name" value={sName} onChange={(e) => setSName(e.target.value)} maxLength={100} /></Field>
            <Field label="Tagline" htmlFor="set-tagline"><TextInput id="set-tagline" value={sTagline} onChange={(e) => setSTagline(e.target.value)} maxLength={200} /></Field>
            <Field label="Topic" htmlFor="set-topic"><TextInput id="set-topic" value={sTopic} onChange={(e) => setSTopic(e.target.value)} maxLength={60} /></Field>
            <Field label="About" htmlFor="set-about"><TextArea id="set-about" value={sAbout} onChange={(e) => setSAbout(e.target.value)} rows={5} maxLength={2000} /></Field>
            <Field label="Welcome message" htmlFor="set-welcome"><TextArea id="set-welcome" value={sWelcome} onChange={(e) => setSWelcome(e.target.value)} rows={3} maxLength={1000} /></Field>
            <Field label="Logo color (hex)" htmlFor="set-color" hint="Used for the publication mark and accents.">
              <div className="flex items-center gap-2">
                <input type="color" id="set-color-picker" value={/^#[0-9a-fA-F]{6}$/.test(sColor) ? sColor : "#e8590c"} onChange={(e) => setSColor(e.target.value)} className="h-10 w-12 cursor-pointer rounded-md border border-border-strong bg-bg-panel" aria-label="Pick logo color" />
                <TextInput id="set-color" value={sColor} onChange={(e) => setSColor(e.target.value)} className="flex-1" />
              </div>
            </Field>
            <Button loading={savingSettings} onClick={() => void saveSettings()}>Save settings</Button>
          </div>
          <div className="space-y-5">
            <div className="rounded-xl border border-border-subtle bg-bg-panel p-4">
              <h3 className="font-serif text-[16px] font-bold">Subscription tiers</h3>
              <div className="mt-3 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm">Free subscriptions</span>
                  <Switch checked={sFree} onChange={setSFree} label="Free subscriptions enabled" />
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm">Paid subscriptions</span>
                  <Switch checked={sPaid} onChange={setSPaid} label="Paid subscriptions enabled" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Monthly ($)" htmlFor="set-monthly"><TextInput id="set-monthly" type="number" min={0} step="0.01" value={sMonthly} onChange={(e) => setSMonthly(e.target.value)} /></Field>
                  <Field label="Yearly ($)" htmlFor="set-yearly"><TextInput id="set-yearly" type="number" min={0} step="0.01" value={sYearly} onChange={(e) => setSYearly(e.target.value)} /></Field>
                </div>
                <p className="text-[12px] text-text-muted">Prices are stored as integer cents. Checkout is simulated with test cards.</p>
              </div>
            </div>
            <div className="rounded-xl border border-border-subtle bg-bg-panel p-4">
              <h3 className="font-serif text-[16px] font-bold">Sections</h3>
              <div className="mt-2 space-y-1.5">
                {pub.sections.map((s) => (
                  <div key={s.id} className="flex items-center gap-2 rounded-md bg-bg-hover px-3 py-2 text-sm">
                    <span className="flex-1">{s.name}</span>
                    <button type="button" onClick={() => void removeSection(s.id)} className="text-text-muted hover:text-danger" aria-label={`Remove section ${s.name}`}>
                      <TrashIcon size={15} />
                    </button>
                  </div>
                ))}
              </div>
              <div className="mt-3 flex gap-2">
                <TextInput aria-label="New section name" value={newSection} onChange={(e) => setNewSection(e.target.value)} placeholder="New section…" maxLength={60} className="flex-1" />
                <Button variant="secondary" size="sm" onClick={() => void addSection()}>Add</Button>
              </div>
            </div>
            <div className="rounded-xl border border-border-subtle bg-bg-panel p-4">
              <h3 className="font-serif text-[16px] font-bold">Recommendations</h3>
              <p className="mt-1 text-[13px] text-text-muted">Publications you recommend appear on your publication page.</p>
              <div className="mt-2 space-y-1.5">
                {recommendations.map((r) => (
                  <div key={r.id} className="flex items-center gap-2 rounded-md bg-bg-hover px-3 py-2 text-sm">
                    <PubMark name={r.name} color={r.logoColor} size={24} />
                    <span className="flex-1 truncate">{r.name}</span>
                    <button type="button" onClick={() => void removeRecommendation(r.id)} className="text-text-muted hover:text-danger" aria-label={`Remove recommendation ${r.name}`}>
                      <TrashIcon size={15} />
                    </button>
                  </div>
                ))}
                {recommendations.length === 0 ? <p className="text-sm text-text-muted">No recommendations yet.</p> : null}
              </div>
              <div className="mt-3 flex gap-2">
                <Select aria-label="Publication to recommend" value={recTarget} onChange={(e) => setRecTarget(e.target.value)} className="flex-1">
                  <option value="">Choose a publication…</option>
                  {allPubs.filter((p) => p.id !== pub.id).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </Select>
                <Button variant="secondary" size="sm" disabled={!recTarget} onClick={() => void addRecommendation()}>Recommend</Button>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {tab === "abtest" ? (
        <div className="py-5">
          <div className="mb-4 flex items-center gap-2">
            <FlaskIcon size={20} className="text-accent" />
            <h2 className="font-serif text-lg font-bold">A/B headline tester</h2>
            <Badge tone="warning">Simulated results</Badge>
          </div>
          <p className="mb-4 max-w-xl text-sm text-text-secondary">
            Compare two headlines. Sends and opens are seeded simulations — the winner badge follows the higher simulated open rate.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Headline A" htmlFor="ab-a"><TextInput id="ab-a" value={headA} onChange={(e) => setHeadA(e.target.value)} maxLength={300} placeholder="First headline…" /></Field>
            <Field label="Headline B" htmlFor="ab-b"><TextInput id="ab-b" value={headB} onChange={(e) => setHeadB(e.target.value)} maxLength={300} placeholder="Second headline…" /></Field>
          </div>
          <Button className="mt-3" loading={abBusy} disabled={!headA.trim() || !headB.trim()} onClick={() => void createAbTest()}>Run test (simulated)</Button>
          <div className="mt-6 space-y-3">
            {abTests.length === 0 ? (
              <p className="text-sm text-text-muted">No A/B tests yet for this publication.</p>
            ) : abTests.map((t) => (
              <div key={t.id} className="rounded-xl border border-border-subtle bg-bg-panel p-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  {(["A", "B"] as const).map((side) => {
                    const headline = side === "A" ? t.headlineA : t.headlineB;
                    const rate = side === "A" ? t.rateA : t.rateB;
                    const opens = side === "A" ? t.opensA : t.opensB;
                    const sends = side === "A" ? t.sendsA : t.sendsB;
                    const isWinner = t.winner === side;
                    return (
                      <div key={side} className={`rounded-lg border p-3 ${isWinner ? "border-success bg-success-soft" : "border-border-subtle"}`}>
                        <p className="flex items-center gap-2 text-[12px] font-semibold tracking-wide text-text-muted uppercase">
                          Headline {side} {isWinner ? <Badge tone="success">Winner</Badge> : null}
                        </p>
                        <p className="mt-1 font-serif text-[16px] font-bold">{headline}</p>
                        <p className="mt-1 text-[13px] text-text-secondary">{opens} opens / {sends} sends · {rate}% open rate</p>
                        <div className="mt-2 h-2 overflow-hidden rounded-full bg-bg-active">
                          <div className={`h-full rounded-full ${isWinner ? "bg-success" : "bg-accent"}`} style={{ width: `${Math.min(100, rate)}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create publication">
        <CreatePubForm
          name={newName} setName={setNewName} tagline={newTagline} setTagline={setNewTagline}
          topic={newTopic} setTopic={setNewTopic} color={newColor} setColor={setNewColor}
          monthly={newMonthly} setMonthly={setNewMonthly} busy={creating} onSubmit={() => void createPublication()}
        />
      </Modal>
    </div>
  );
}

function CreatePubForm({
  name, setName, tagline, setTagline, topic, setTopic, color, setColor, monthly, setMonthly, busy, onSubmit,
}: {
  name: string; setName: (v: string) => void;
  tagline: string; setTagline: (v: string) => void;
  topic: string; setTopic: (v: string) => void;
  color: string; setColor: (v: string) => void;
  monthly: string; setMonthly: (v: string) => void;
  busy: boolean; onSubmit: () => void;
}) {
  return (
    <div className="space-y-4">
      <Field label="Publication name" htmlFor="new-pub-name"><TextInput id="new-pub-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} placeholder="e.g. The Morning Margin" /></Field>
      <Field label="Tagline" htmlFor="new-pub-tagline"><TextInput id="new-pub-tagline" value={tagline} onChange={(e) => setTagline(e.target.value)} maxLength={200} placeholder="One line about what you publish" /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Topic" htmlFor="new-pub-topic"><TextInput id="new-pub-topic" value={topic} onChange={(e) => setTopic(e.target.value)} maxLength={60} /></Field>
        <Field label="Monthly price ($)" htmlFor="new-pub-price"><TextInput id="new-pub-price" type="number" min={0} step="0.01" value={monthly} onChange={(e) => setMonthly(e.target.value)} /></Field>
      </div>
      <Field label="Logo color" htmlFor="new-pub-color">
        <div className="flex items-center gap-2">
          <input type="color" value={/^#[0-9a-fA-F]{6}$/.test(color) ? color : "#e8590c"} onChange={(e) => setColor(e.target.value)} className="h-10 w-12 cursor-pointer rounded-md border border-border-strong bg-bg-panel" aria-label="Pick logo color" />
          <TextInput id="new-pub-color" value={color} onChange={(e) => setColor(e.target.value)} className="flex-1" />
        </div>
      </Field>
      <Button className="w-full" loading={busy} disabled={!name.trim()} onClick={onSubmit}>Create publication</Button>
    </div>
  );
}
