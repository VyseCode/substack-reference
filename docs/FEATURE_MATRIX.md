# Stackpost — Feature Matrix

Fictional brand "Stackpost", inspired by Substack. Every row is a contract:
Feature | Actor | Workflow | Data/API | UI surface | Edge cases | Tier.

## Core workflows (Tier 0)

| # | Feature | Actor | Workflow | Data/API | UI | Edge cases | Tier |
|---|---|---|---|---|---|---|---|
| 1 | Register | guest | form → validate → hash → cookie | POST /api/auth/register | AuthScreen | dup email 409, weak pw 400 | 0 |
| 2 | Login / logout | user | credentials → JWT httpOnly cookie | POST /api/auth/login, /logout | AuthScreen, user menu | wrong pw 401, tampered token 401 | 0 |
| 3 | Session boot | any | GET /me returns {user:null} 200 when anon | GET /api/auth/me | AppShell | never 401 | 0 |
| 4 | Create publication | author | name/about/color → slug unique | POST /api/publications | CreatePubModal | dup slug 409, empty name 400 | 0 |
| 5 | Edit publication | owner | PATCH name/about/color/welcome | PATCH /api/publications/:id | PubSettings | non-owner 404 (hidden) | 0 |
| 6 | Sections | owner | add/rename/reorder sections | POST/PATCH /api/publications/:id/sections | PubSettings, pub page tabs | dup name 409 | 0 |
| 7 | Subscription tiers | owner | free + paid monthly/yearly cents | PATCH tiers | PubSettings, subscribe box | negative price 400 | 0 |
| 8 | Create post (draft) | owner | title/subtitle/body/tags/section | POST /api/posts | Editor | empty title 400 | 0 |
| 9 | Publish post | owner | draft → published, publishedAt | POST /api/posts/:id/publish | Editor, dashboard | already published 409 | 0 |
| 10 | Schedule post (simulated) | owner | set future date → scheduled | PATCH status scheduled | Editor | past date 400 | 0 |
| 11 | Paywall flag | owner | free vs paid-only toggle | PATCH audience | Editor | — | 0 |
| 12 | Reader post view | reader | detail, markdown-lite render | GET /api/posts/:id | PostView | draft hidden 404 | 0 |
| 13 | Paywall enforcement | server | paid body never sent to non-subscriber; preview truncated | GET post service | PostView paywall box | subscriber sees full | 0 |
| 14 | Subscribe free | reader | one click → subscription row | POST /api/subscriptions | SubscribeBox | already sub 409 | 0 |
| 15 | Subscribe paid (simulated checkout) | reader | test card → paid sub, cents | POST /api/subscriptions (tier paid) | CheckoutModal | bad card 400 | 0 |
| 16 | Manage/cancel subscription | subscriber | cancel → status cancelled, access ends | DELETE /api/subscriptions/:id | Settings, pub page | not owner 404 | 0 |
| 17 | Home feed | reader | posts from subscribed pubs, cursor | GET /api/feed | HomeView | empty → empty state | 0 |
| 18 | Inbox | reader | subscribed posts list, read/unread | GET /api/inbox, PATCH read | InboxView | — | 0 |
| 19 | Like post | reader | toggle like, count | POST /api/posts/:id/like | PostView | idempotent toggle | 0 |
| 20 | Comment | reader | add comment, list | POST/GET /api/posts/:id/comments | PostView comments | empty body 400 | 0 |
| 21 | Bookmark | reader | save/unsave, saved list | POST /api/bookmarks, GET list | PostView, SavedView | dup → toggle | 0 |
| 22 | Dashboard stats | owner | subs, MRR cents, views/opens | GET /api/dashboard/:pubId | DashboardView | non-owner 404 | 0 |
| 23 | Dashboard posts CRUD | owner | list, edit, delete, publish | GET/PATCH/DELETE posts | DashboardView | — | 0 |
| 24 | Subscriber list (simulated) | owner | list subs with tier/status | GET /api/dashboard/:pubId/subscribers | DashboardView | — | 1 |
| 25 | Analytics chart | owner | 30-day views/opens seeded series | GET analytics | DashboardView chart | — | 1 |

## Secondary (Tier 1)

| # | Feature | Actor | Workflow | Data/API | UI | Edge cases | Tier |
|---|---|---|---|---|---|---|---|
| 26 | Discover publications | any | browse all pubs, topic filter, search | GET /api/publications?q&topic | DiscoverView | empty state | 1 |
| 27 | Publication page | any | header, about, posts by section | GET /api/publications/:slug | PubPage | unknown slug 404 | 1 |
| 28 | Recommendations | owner/reader | recommend other pubs, shown on pub page | POST/GET /api/recommendations | PubPage, settings | self-recommend 400 | 1 |
| 29 | Search posts | any | q escaped, min 2 chars, limit clamp | GET /api/search | SearchView | q=".*" safe | 1 |
| 30 | Profile settings | user | name, bio, avatar color | PATCH /api/users/me | SettingsView | locked fields 400 | 1 |
| 31 | Notification prefs | user | toggles persisted | PATCH /api/users/me prefs | SettingsView | — | 1 |
| 32 | Reading history | reader | mark read on open, history list | POST /api/reading, GET | HistoryView | — | 1 |
| 33 | Post view tracking | server | increment views on detail fetch | service | dashboard | draft not counted | 1 |
| 34 | Tags | owner/reader | tags on posts, filter by tag | GET /api/posts?tag | Editor, feed filter | — | 1 |
| 35 | Author byline | any | owner name/avatar on posts | hydration | PostView, cards | — | 1 |

## Creative enhancements (Tier 2/3, beyond core)

| # | Feature | Actor | Workflow | Data/API | UI | Edge cases | Tier |
|---|---|---|---|---|---|---|---|
| 36 | **Series/collections** | owner | ordered series, reading-order progress per reader | POST /api/series, GET progress | SeriesView, post footer | dup order 409 | 2 |
| 37 | **Podcast episodes (simulated)** | owner | episode list w/ duration, play = simulated progress | POST/GET /api/podcasts | PodcastView | no audio, labeled simulated | 2 |
| 38 | **Referral leaderboard (simulated)** | reader | referral code, seeded leaderboard | GET /api/referrals/leaderboard | LeaderboardView | — | 2 |
| 39 | **A/B headline tester (simulated)** | owner | two headlines, seeded open rates, winner badge | POST/GET /api/ab-tests | ABTestView | identical headlines 400 | 2 |
| 40 | **Publication analytics chart** | owner | SVG bar/line chart of views+opens 30d | GET analytics series | DashboardView | zero data → empty | 2 |
| 41 | **Reading streaks** | reader | consecutive-day read streak computed | GET /api/users/me/streak | Profile/settings, home | timezone UTC | 3 |
| 42 | **Digest preview** | reader | weekly digest of subscribed posts (simulated email outbox) | GET /api/digest | DigestView | labeled simulated | 3 |

## Platform polish (Tier 3)

| # | Feature | Actor | Workflow | Data/API | UI | Edge cases | Tier |
|---|---|---|---|---|---|---|---|
| 43 | Health check | any | GET /api/health 200 | route | smoke | — | 3 |
| 44 | Central error envelope | server | {error:{code,message}} everywhere | lib/api | toasts | no stack leaks | 3 |
| 45 | Pagination clamp | server | limit 1..100, cursor walk | lib/pagination | lists | tampered cursor 400 | 3 |
| 46 | Empty/loading/error states | any | skeletons, empty states w/ CTA | components/ui | all views | — | 3 |
| 47 | Toasts | any | success/error feedback | ui Toast | app shell | aria-live | 3 |
| 48 | Responsive | any | phone/tablet/desktop layouts | CSS tokens | all | no h-scroll | 3 |
| 49 | Seed idempotence | ops | seedKey upserts, twice = no-op | scripts/seed.ts | CLI | wrong DB guard | 3 |
| 50 | Ownership-hiding 404s | server | non-owner private reads → 404 | services | — | existence not leaked | 3 |
