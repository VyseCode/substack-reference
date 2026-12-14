# Stackpost — Substack-inspired reference clone

**Stackpost** is an independent reference implementation inspired by Substack, built for learning. It is **not affiliated with or endorsed by Substack**. The brand, logo mark, people, publications, and all data are fictional. No real logos, artwork, photos, or trademarks are used.

A complete newsletter platform: authors create publications with sections and free/paid tiers, write posts (draft → scheduled → published) with a server-enforced paywall, readers subscribe (free or simulated paid checkout), read in a feed/inbox, like, comment, and bookmark — plus a creator dashboard with subscriber lists, simulated MRR, and a 30-day analytics chart.

## Features

### Auth & accounts
- Register as reader or author, login/logout with `jose` JWT in an httpOnly cookie; `GET /api/auth/me` returns `{user:null}` (200) when signed out.
- Profile settings: name, bio, avatar color, notification preferences (digest/new-post/comment toggles).
- Reading streaks computed from reading history; referral codes per user.

### Publications
- Create/edit publication: name, tagline, about, topic, logo color, welcome message.
- Sections (add/rename/reorder/delete) used to organize posts and filter the archive.
- Subscription tiers: free on/off, paid on/off, monthly/yearly prices in integer cents.
- Publication page with Home / Archive / About / Podcast / Series tabs, subscriber counts, and recommendations rail.

### Posts & editor
- Editor with title, subtitle, markdown-lite body (safe rendering — raw HTML escaped), excerpt, tags, section, free/paid audience.
- Draft → publish, or schedule for a future date (simulated scheduling).
- Live preview of markdown rendering.

### Paywall (server-enforced)
- Paid post bodies are **never sent** to non-subscribers: the API returns only a truncated preview plus `locked: true`. Subscribers (and the owner) receive the full body. Cancelling a subscription re-locks access immediately.

### Subscriptions (simulated payments)
- Subscribe free in one click; paid checkout with labeled test cards (`4242…` succeeds, `4000…0002` declines). Amounts are integer cents; the UI labels the checkout "Simulated".
- Manage/cancel subscriptions from Settings; subscriber counts update atomically.

### Reader experience
- Home feed (cursor-paginated) from subscribed publications, inbox with unread counts, saved/bookmarks, reading history.
- Post view with like toggle, comments (add/delete own), bookmark, share (copies link), view tracking, read-time estimate.
- Discover page with topic filters and search; global search over posts + publications (regex-escaped, clamped).

### Dashboard (authors)
- Stat cards: subscribers (free/paid split), simulated MRR, total views, open rate.
- 30-day analytics chart (views vs opens, SVG) from seeded daily series.
- Posts table (edit/delete/publish states), subscriber list with tier/status, publication settings, sections, recommendations management.

### Creative enhancements
Beyond the core Substack feature set, Stackpost adds:

1. **Series & collections with reading-order progress** — authors group posts into an ordered series (e.g. "Slow Software", 4 parts); readers see a progress bar and can mark parts read. Progress is stored per user/series.
2. **Podcast episodes (simulated)** — publications publish episodes with durations and episode numbers; pressing play records a play count. Clearly labeled "Simulated audio — no sound is transmitted."
3. **Referral leaderboard (simulated)** — every user has a referral code; subscribing with a code credits the referrer. A leaderboard ranks referrers.
4. **A/B headline tester (simulated)** — authors create headline pairs; seeded sends/opens produce open rates and a winner badge.
5. **Publication analytics chart** — 30-day views/opens bar chart in the dashboard, backed by a seeded `AnalyticsDay` series (also computed live from post counters for totals).
6. **Reading streaks** — consecutive-day streaks from reading history, shown on Home and Settings.
7. **Weekly digest (simulated email)** — a digest view lists the week's new posts and shows a simulated outbox of what would be emailed.

## Scalability notes

- **Modular monolith**: thin routes (`app/api/**`) → services (`src/lib/services/*`) own business logic + authorization → Mongoose models. UI never touches the DB.
- **Indexes match queries**: compound `{publicationId, status, publishedAt, _id}` for archives/feeds, `{userId, publicationId, status}` for subscriptions, unique `{userId, postId}` for likes/bookmarks/readings, text indexes for search.
- **Cursor pagination** (opaque base64 `{createdAt,_id}`) for feeds/archives; server clamps `limit` to 1–100 and `page` to 1–10000.
- **Lean + batched hydration**: every query uses `.lean()` with projections; post lists hydrate publications/authors/likes/bookmarks in one `$in` batch (≤5 queries/request). List responses never include post bodies (paywall + payload budget).
- **Stateless auth**: JWT in httpOnly cookie; no server-side session memory. Passwords hashed with bcryptjs (cost 12).
- **Atomic counters**: subscriber/like/comment/view counts use `$inc`; denormalized publication counters are recomputed by the seed and maintained by subscription services.
- **Adapter seams**: payments (`src/lib/adapters/payments.ts`) and email (`src/lib/adapters/email.ts`) are interfaces with simulated implementations — swap in Stripe/SES without touching services. Domain events publish through `src/lib/events.ts` (currently a logged no-op; ready for SSE/WebSocket fan-out).
- **Ownership-hiding 404s**: non-owners get 404 (not 403) for private resources so existence never leaks.
- For production: real payment/email adapters, object storage for images, rate limiting, and Atlas/sharding (only `lib/db.ts` changes).

## Setup

Prerequisites: Node 20+, local MongoDB on `127.0.0.1:27017`.

```bash
npm install
cp .env.example .env.local   # PORT=4004, MONGODB_URI=.../substack_ref, JWT_SECRET=...
npm run seed                 # idempotent — safe to run twice
npm run dev                  # http://127.0.0.1:4004
# or: npm run build && npm run start
```

## Environment

| Variable | Required | Example | Purpose |
|---|---|---|---|
| `PORT` | No (default 4004) | `4004` | Server port (pinned for this clone) |
| `MONGODB_URI` | Yes | `mongodb://127.0.0.1:27017/substack_ref` | Mongo connection string; DB name must end in `_ref` for seeding |
| `JWT_SECRET` | Yes | `dev-only-secret-change-me-before-deploying-32chars` | HS256 signing secret (≥16 chars enforced) |

`.env.example` is committed; the real `.env.local` is git-ignored and never committed.

## Demo accounts

Seeded with password **`Demo1234!`** (bcrypt-hashed in DB):

| Email | Password | Role | Try first |
|---|---|---|---|
| `author@stackpost.test` | `Demo1234!` | author (owns The Morning Margin + Open Notebook) | Dashboard → stats, posts, A/B tester; New post → publish a paid post |
| `reader@stackpost.test` | `Demo1234!` | reader (paid on 2 pubs, free on 3) | Home feed → open a paid post (full body) → like/comment/bookmark |

Seed counts: 12 users · 9 publications · 34 posts (32 published incl. paid + 1 draft + 1 scheduled) · 17 subscriptions · 23 comments · 1 series · 5 podcast episodes · 2 A/B tests · 270 analytics days · 8 recommendations.

## Checks

```bash
npm run lint
npm run typecheck        # tsc --noEmit (use NODE_OPTIONS=--max-old-space-size=12288 on small machines)
npm test                 # node:test unit tests (schemas, markdown, pagination, payments)
npm run build
npm run seed             # record counts
npm run seed             # counts identical — idempotence proof
npm run start &          # production server on 4004
npm run smoke            # BASE_URL=http://127.0.0.1:4004 (default)
```

## API

All responses use the envelope `{ ok: true, data, meta? }` / `{ ok: false, error: { code, message } }`.

| Method | Path | Auth | Summary |
|---|---|---|---|
| GET | `/api/health` | — | Liveness |
| POST | `/api/auth/register` | — | Register (201, sets cookie) |
| POST | `/api/auth/login` | — | Login (200, sets cookie) |
| POST | `/api/auth/logout` | cookie | Clear cookie |
| GET | `/api/auth/me` | optional | `{user}` or `{user:null}` |
| GET/POST | `/api/publications` | POST: cookie | List (q/topic/limit) / create |
| GET/PATCH | `/api/publications/:slug` | PATCH: owner | Detail (+recommendations, my subscription) / edit |
| GET | `/api/publications/:slug/posts` | optional | Published posts (section/tag/cursor) |
| POST | `/api/publications/:slug/sections` | owner | Add section |
| PATCH/DELETE | `/api/publications/:slug/sections/:sectionId` | owner | Rename/reorder/remove |
| GET/POST/DELETE | `/api/publications/:slug/recommendations` | POST/DELETE: owner | Manage recommendations |
| POST | `/api/posts` | owner | Create draft post |
| GET | `/api/posts/:id` | optional | Public post (paywall-enforced) |
| GET | `/api/posts/:id?edit=1` | owner | Full post incl. body for editor |
| PATCH/DELETE | `/api/posts/:id` | owner | Edit (incl. schedule) / delete |
| POST | `/api/posts/:id/publish` | owner | Publish |
| POST | `/api/posts/:id/like` | cookie | Toggle like |
| POST | `/api/posts/:id/bookmark` | cookie | Toggle bookmark |
| GET/POST | `/api/posts/:id/comments` | POST: cookie | List / add comment |
| DELETE | `/api/posts/:id/comments/:commentId` | author | Delete own comment |
| GET/POST | `/api/subscriptions` | cookie | My subscriptions / subscribe (free or simulated paid) |
| DELETE | `/api/subscriptions/:id` | owner | Cancel |
| GET | `/api/feed` | cookie | Home feed (cursor) |
| GET | `/api/inbox` | cookie | Inbox + unread count |
| GET | `/api/history` | cookie | Reading history |
| GET | `/api/bookmarks` | cookie | Saved posts |
| POST | `/api/reading` | cookie | Mark post read |
| GET | `/api/search?q=` | optional | Search posts + publications |
| PATCH | `/api/users/me` | cookie | Profile + prefs |
| GET | `/api/users/me/streak` | cookie | Reading streak |
| GET | `/api/dashboard/:pubId` | owner | Stats + posts + my publications |
| GET | `/api/dashboard/:pubId/subscribers` | owner | Subscriber list (simulated billing) |
| GET | `/api/dashboard/:pubId/analytics` | owner | 30-day views/opens series |
| GET/POST | `/api/series` | POST: owner | List (by publication) / create |
| POST | `/api/series/:id/progress` | cookie | Mark series part read |
| GET/POST | `/api/podcasts` | POST: owner | Episodes (simulated) |
| POST | `/api/podcasts/:id/play` | cookie | Record simulated play |
| GET | `/api/referrals/leaderboard` | — | Referral ranking (simulated) |
| GET/POST | `/api/ab-tests` | owner | A/B headline tests (simulated) |
| GET | `/api/digest` | cookie | Weekly digest + simulated outbox |

Error codes: `400` validation/bad request · `401` unauthenticated · `403` forbidden (visible resource) · `404` not found or hidden by ownership · `409` conflict (duplicate/already published) · `503` DB unavailable.

## Simulation boundary

**Real**: auth (bcrypt + JWT cookie), authorization (ownership-hiding 404s), CRUD, paywall enforcement, pagination, counters, markdown-lite safe rendering, seed.

**Simulated** (labeled in the UI, behind adapters in `src/lib/adapters/`):
- **Payments** — `SimulatedPaymentAdapter`: test cards only (`4242…` succeeds, `4000…0002` declines). No real charge ever occurs. Seam: `payments.charge({amountCents, testCard})`.
- **Email/digest** — `SimulatedEmailAdapter` writes to an in-memory outbox shown in the Digest view. No mail is sent.
- **Podcast audio** — play buttons increment a counter; no audio is transmitted.
- **Scheduling** — scheduled posts are stored with a future `scheduledAt` and labeled simulated; a production build would need a worker to flip them to published.
- **Analytics/A-B/referrals** — seeded simulated series and counters.

## Known limitations

- Single-page app shell: routing is client-side state (no per-post URLs beyond the share link format `/post/:id`, which boots the app at Home). Deep-linking to a specific post requires the in-app navigation.
- No real email delivery, payments, or audio; scheduling does not auto-publish (no background worker).
- Images are CSS gradient thumbnails with initials — no uploads or object storage.
- Comments are flat (no threading/replies); no moderation queue.
- Search is Mongo regex/text over titles/subtitles/tags (escaped, clamped), not a dedicated search engine.
- Rate limiting is not implemented (auth endpoints rely on bcrypt cost); add edge rate limits in production.
- The digest outbox is in-memory per server process.
