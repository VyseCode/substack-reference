"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Publication, User, View } from "@/components/types";
import { Avatar, Button, IconButton, Menu, MenuItem, Skeleton, Toasts, useToasts } from "@/components/ui/primitives";
import { AuthScreen } from "@/components/AuthScreen";
import { PostView } from "@/components/PostView";
import { PublicationView } from "@/components/PublicationView";
import { EditorView } from "@/components/EditorView";
import { DashboardView } from "@/components/DashboardView";
import { DiscoverView, DigestView, HistoryView, HomeView, InboxView, LeaderboardView, SavedView, SearchView, SettingsView } from "@/components/ReaderViews";
import { apiGet, apiPost } from "@/components/api";
import {
  BookmarkIcon, ChartIcon, ChevronDownIcon, CompassIcon, FlameIcon, HeadphonesIcon,
  HistoryIcon, HomeIcon, InboxIcon, LayersIcon, LogOutIcon, MailIcon, PenIcon,
  SearchIcon, SettingsIcon, TrophyIcon,
} from "@/components/icons";

function Wordmark({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex items-center gap-2" aria-label="Stackpost home">
      <span className="flex h-8 w-8 items-center justify-center rounded-md bg-accent font-serif text-lg font-bold text-white" aria-hidden>S</span>
      <span className="font-serif text-[20px] font-bold tracking-tight">Stackpost</span>
    </button>
  );
}

export function AppShell() {
  const [user, setUser] = useState<User | null>(null);
  const [booting, setBooting] = useState(true);
  const [view, setView] = useState<View>({ kind: "home" });
  const [, setHistory] = useState<View[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQ, setSearchQ] = useState("");
  const [myPubs, setMyPubs] = useState<Publication[]>([]);
  const { toasts, push } = useToasts();
  const searchRef = useRef<HTMLInputElement>(null);

  const notify = useCallback((msg: string, tone: "success" | "error" | "info" = "success") => push(msg, tone), [push]);

  const navigate = useCallback((next: View) => {
    setView((prev) => {
      setHistory((h) => [...h.slice(-19), prev]);
      return next;
    });
    window.scrollTo({ top: 0 });
  }, []);

  const goBack = useCallback(() => {
    setHistory((h) => {
      const prev = h[h.length - 1];
      if (prev) {
        setView(prev);
        return h.slice(0, -1);
      }
      setView({ kind: "home" });
      return h;
    });
    window.scrollTo({ top: 0 });
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await apiGet<{ user: User | null }>("/api/auth/me");
        if (!cancelled) setUser(data.user);
      } catch {
        if (!cancelled) setUser(null);
      } finally {
        if (!cancelled) setBooting(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      try {
        const data = await apiGet<{ publications: Publication[] }>("/api/publications?limit=100");
        if (!cancelled) setMyPubs(data.publications.filter((p) => p.ownerId === user.id));
      } catch { /* non-fatal */ }
    })();
    return () => { cancelled = true; };
  }, [user]);

  useEffect(() => {
    if (searchOpen) searchRef.current?.focus();
  }, [searchOpen]);

  async function logout() {
    try { await apiPost("/api/auth/logout"); } catch { /* ignore */ }
    setUser(null);
    setView({ kind: "home" });
    setHistory([]);
    notify("Signed out", "info");
  }

  function submitSearch() {
    const q = searchQ.trim();
    if (q.length < 2) { notify("Type at least 2 characters to search.", "error"); return; }
    setSearchOpen(false);
    navigate({ kind: "search", q });
  }

  const navItems: { id: string; label: string; icon: React.ReactNode; view: View }[] = [
    { id: "home", label: "Home", icon: <HomeIcon size={19} />, view: { kind: "home" } },
    { id: "inbox", label: "Inbox", icon: <InboxIcon size={19} />, view: { kind: "inbox" } },
    { id: "discover", label: "Discover", icon: <CompassIcon size={19} />, view: { kind: "discover" } },
    { id: "saved", label: "Saved", icon: <BookmarkIcon size={19} />, view: { kind: "saved" } },
  ];

  const activeNav = view.kind === "home" ? "home" : view.kind === "inbox" ? "inbox" : view.kind === "discover" ? "discover" : view.kind === "saved" ? "saved" : "";

  if (booting) {
    return (
      <div className="min-h-screen bg-bg-app">
        <header className="border-b border-border-subtle">
          <div className="mx-auto flex h-14 max-w-6xl items-center gap-4 px-4">
            <Skeleton className="h-8 w-36" />
            <Skeleton className="ml-auto h-8 w-24" />
          </div>
        </header>
        <main className="mx-auto max-w-[680px] px-4 py-8" aria-busy="true">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="mt-6 h-24 w-full" />
          <Skeleton className="mt-4 h-24 w-full" />
        </main>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-bg-app">
        <header className="border-b border-border-subtle">
          <div className="mx-auto flex h-14 max-w-6xl items-center px-4">
            <Wordmark onClick={() => undefined} />
            <span className="ml-auto hidden text-[13px] text-text-muted sm:block">Independent newsletters, fictional data</span>
          </div>
        </header>
        <main>
          <AuthScreen onAuthed={(u) => { setUser(u); setView({ kind: "home" }); }} notify={notify} />
        </main>
        <Toasts toasts={toasts} />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-bg-app">
      <header className="sticky top-0 z-40 border-b border-border-subtle bg-bg-app/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-2 px-4">
          <Wordmark onClick={() => navigate({ kind: "home" })} />
          <nav className="ml-4 hidden items-center gap-1 md:flex" aria-label="Primary">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.view)}
                aria-current={activeNav === item.id ? "page" : undefined}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${
                  activeNav === item.id ? "bg-bg-active text-text-primary" : "text-text-secondary hover:bg-bg-hover hover:text-text-primary"
                }`}
              >
                {item.icon}
                <span className="hidden lg:inline">{item.label}</span>
              </button>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-1.5">
            <IconButton label="Search" onClick={() => setSearchOpen((v) => !v)}>
              <SearchIcon size={20} />
            </IconButton>
            {myPubs.length > 0 ? (
              <Button size="sm" className="hidden sm:inline-flex" onClick={() => navigate({ kind: "editor", publicationId: myPubs[0].id })}>
                <PenIcon size={15} /> New post
              </Button>
            ) : null}
            <Menu
              trigger={
                <button type="button" className="flex items-center gap-1.5 rounded-full py-1 pr-1.5 pl-1 transition-colors hover:bg-bg-hover" aria-label={`Account menu for ${user.name}`} aria-haspopup="menu">
                  <Avatar name={user.name} color={user.avatarColor} size={32} />
                  <ChevronDownIcon size={15} className="text-text-muted" />
                </button>
              }
            >
              <div className="border-b border-border-subtle px-3.5 py-2.5">
                <p className="text-sm font-semibold">{user.name}</p>
                <p className="text-[13px] text-text-muted">{user.email}</p>
              </div>
              <MenuItem onClick={() => navigate({ kind: "dashboard", pubId: myPubs[0]?.id })}><ChartIcon size={16} /> Dashboard</MenuItem>
              <MenuItem onClick={() => navigate({ kind: "history" })}><HistoryIcon size={16} /> Reading history</MenuItem>
              <MenuItem onClick={() => navigate({ kind: "digest" })}><MailIcon size={16} /> Weekly digest</MenuItem>
              <MenuItem onClick={() => navigate({ kind: "leaderboard" })}><TrophyIcon size={16} /> Referral leaderboard</MenuItem>
              <MenuItem onClick={() => navigate({ kind: "settings" })}><SettingsIcon size={16} /> Settings</MenuItem>
              <MenuItem onClick={() => void logout()} danger><LogOutIcon size={16} /> Sign out</MenuItem>
            </Menu>
          </div>
        </div>
        {searchOpen ? (
          <div className="border-t border-border-subtle">
            <form
              className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-2.5"
              onSubmit={(e) => { e.preventDefault(); submitSearch(); }}
            >
              <SearchIcon size={18} className="shrink-0 text-text-muted" />
              <label htmlFor="global-search" className="sr-only">Search posts and publications</label>
              <input
                ref={searchRef}
                id="global-search"
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                placeholder="Search posts and publications…"
                className="w-full bg-transparent text-[15px] placeholder:text-text-muted focus:outline-none"
              />
              <Button type="submit" size="sm">Search</Button>
            </form>
          </div>
        ) : null}
      </header>

      <main className="pb-20 md:pb-10">
        {view.kind === "home" ? (
          <HomeView user={user} onOpenPost={(id) => navigate({ kind: "post", postId: id })} onDiscover={() => navigate({ kind: "discover" })} />
        ) : view.kind === "inbox" ? (
          <InboxView onOpenPost={(id) => navigate({ kind: "post", postId: id })} />
        ) : view.kind === "discover" ? (
          <DiscoverView onOpenPublication={(slug) => navigate({ kind: "publication", slug })} />
        ) : view.kind === "saved" ? (
          <SavedView onOpenPost={(id) => navigate({ kind: "post", postId: id })} />
        ) : view.kind === "history" ? (
          <HistoryView onOpenPost={(id) => navigate({ kind: "post", postId: id })} />
        ) : view.kind === "digest" ? (
          <DigestView onOpenPost={(id) => navigate({ kind: "post", postId: id })} />
        ) : view.kind === "leaderboard" ? (
          <LeaderboardView user={user} />
        ) : view.kind === "search" ? (
          <SearchView q={view.q} onOpenPost={(id) => navigate({ kind: "post", postId: id })} onOpenPublication={(slug) => navigate({ kind: "publication", slug })} />
        ) : view.kind === "publication" ? (
          <PublicationView
            slug={view.slug}
            user={user}
            initialTab={view.tab}
            onOpenPost={(id) => navigate({ kind: "post", postId: id })}
            onOpenPublication={(slug) => navigate({ kind: "publication", slug })}
            onEditPublication={(pubId) => navigate({ kind: "dashboard", pubId })}
            notify={notify}
          />
        ) : view.kind === "post" ? (
          <PostView
            postId={view.postId}
            user={user}
            onBack={goBack}
            onOpenPublication={(slug) => navigate({ kind: "publication", slug })}
            notify={notify}
          />
        ) : view.kind === "editor" ? (
          <EditorView
            postId={view.postId}
            publicationId={view.publicationId}
            userId={user.id}
            onDone={(id) => navigate({ kind: "post", postId: id })}
            notify={notify}
          />
        ) : view.kind === "dashboard" ? (
          <DashboardView
            pubId={view.pubId ?? myPubs[0]?.id}
            onNewPost={(publicationId) => navigate({ kind: "editor", publicationId })}
            onEditPost={(postId) => navigate({ kind: "editor", postId })}
            onOpenPost={(id) => navigate({ kind: "post", postId: id })}
            notify={notify}
          />
        ) : view.kind === "settings" ? (
          <SettingsView user={user} onUpdated={setUser} notify={notify} />
        ) : null}
      </main>

      <footer className="border-t border-border-subtle">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-1 px-4 py-4 text-[12px] text-text-muted">
          <span className="font-serif font-bold text-text-secondary">Stackpost</span>
          <span>Fictional reference brand inspired by Substack — not affiliated.</span>
          <span className="ml-auto hidden items-center gap-3 sm:flex">
            <span className="inline-flex items-center gap-1"><FlameIcon size={12} /> Streaks</span>
            <span className="inline-flex items-center gap-1"><HeadphonesIcon size={12} /> Podcast (simulated)</span>
            <span className="inline-flex items-center gap-1"><LayersIcon size={12} /> Series</span>
          </span>
        </div>
      </footer>

      <nav className="fixed right-0 bottom-0 left-0 z-40 border-t border-border-subtle bg-bg-panel md:hidden" aria-label="Mobile">
        <div className="grid grid-cols-5">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => navigate(item.view)}
              aria-current={activeNav === item.id ? "page" : undefined}
              className={`flex min-h-[52px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${activeNav === item.id ? "text-accent" : "text-text-secondary"}`}
            >
              {item.icon}
              {item.label}
            </button>
          ))}
          <button type="button" onClick={() => navigate({ kind: "settings" })} className="flex min-h-[52px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-text-secondary">
            <SettingsIcon size={19} />
            Settings
          </button>
        </div>
      </nav>

      <Toasts toasts={toasts} />
    </div>
  );
}
