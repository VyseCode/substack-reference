/**
 * Idempotent seed for Stackpost (substack_ref).
 * Every doc carries a unique seedKey; upserts use $setOnInsert so running
 * twice is a no-op. Guard refuses any DB not ending in _ref.
 */
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import {
  AbTest, AnalyticsDay, Comment, InboxItem, Like, PodcastEpisode, Post,
  Publication, Reading, Recommendation, Series, Subscription, User,
} from "../src/lib/models";

const URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/substack_ref";
const dbName = new URL(URI).pathname.replace(/^\//, "") || "substack_ref";
if (!dbName.endsWith("_ref") || process.env.NODE_ENV === "production") {
  throw new Error(`Refusing to seed unexpected database: ${dbName}`);
}

function mulberry32(seed: number) {
  return function () {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(42);
const pick = <T,>(arr: T[]): T => arr[Math.floor(rand() * arr.length)];
const daysAgo = (n: number) => new Date(Date.now() - n * 86400000 - Math.floor(rand() * 3600000));

const DEMO_PASSWORD = "Demo1234!";

type UserSeed = { key: string; email: string; name: string; role: "reader" | "author"; color: string; bio: string; referrals: number };
const USERS: UserSeed[] = [
  { key: "u-author", email: "author@stackpost.test", name: "Maya Chen", role: "author", color: "#e8590c", bio: "Writes about craft, tools, and slow software.", referrals: 14 },
  { key: "u-reader", email: "reader@stackpost.test", name: "Jordan Rivera", role: "reader", color: "#1971c2", bio: "Reader of essays on technology and cities.", referrals: 6 },
  { key: "u-priya", email: "priya@example.test", name: "Priya Nair", role: "author", color: "#2b8a3e", bio: "Economist writing about everyday money.", referrals: 22 },
  { key: "u-tomas", email: "tomas@example.test", name: "Tomás Vega", role: "author", color: "#7048e8", bio: "Field notes from kitchens and markets.", referrals: 3 },
  { key: "u-ada", email: "ada@example.test", name: "Ada Kowalski", role: "author", color: "#c2255c", bio: "Science writer. Skeptical, curious.", referrals: 9 },
  { key: "u-sam", email: "sam@example.test", name: "Sam Okafor", role: "reader", color: "#0ca678", bio: "Weekend cyclist, weekday analyst.", referrals: 1 },
  { key: "u-lena", email: "lena@example.test", name: "Lena Fischer", role: "author", color: "#f08c00", bio: "Design systems and typography.", referrals: 17 },
  { key: "u-omar", email: "omar@example.test", name: "Omar Haddad", role: "reader", color: "#1098ad", bio: "History buff.", referrals: 0 },
  { key: "u-ines", email: "ines@example.test", name: "Inés Duarte", role: "author", color: "#862e9c", bio: "Poet and translator.", referrals: 5 },
  { key: "u-ben", email: "ben@example.test", name: "Ben Whitaker", role: "reader", color: "#e03131", bio: "Home baker.", referrals: 2 },
  { key: "u-yuki", email: "yuki@example.test", name: "Yuki Tanaka", role: "author", color: "#364fc7", bio: "Urbanism researcher in Kyoto.", referrals: 11 },
  { key: "u-noor", email: "noor@example.test", name: "Noor Alami", role: "reader", color: "#087f5b", bio: "Grad student, night owl.", referrals: 4 },
];

type PubSeed = {
  key: string; slug: string; name: string; tagline: string; topic: string; color: string;
  ownerKey: string; about: string; monthly: number; yearly: number; sections: string[];
};
const PUBS: PubSeed[] = [
  { key: "p-margin", slug: "the-morning-margin", name: "The Morning Margin", tagline: "Slow notes on craft, tools, and attention.", topic: "Technology", color: "#e8590c", ownerKey: "u-author", about: "A weekly letter about making things well: software, writing, and the tools in between. Free essays every Friday; paid deep-dives on Tuesdays.", monthly: 800, yearly: 8000, sections: ["Latest", "Craft", "Tools"] },
  { key: "p-ledger", slug: "everyday-ledger", name: "Everyday Ledger", tagline: "Money, explained like a friend would.", topic: "Finance", color: "#2b8a3e", ownerKey: "u-priya", about: "Personal finance without the hype: budgets, debt, investing basics, and the psychology of spending. New posts twice a week.", monthly: 600, yearly: 6000, sections: ["Latest", "Budgets", "Investing"] },
  { key: "p-kitchen", slug: "field-kitchen", name: "Field Kitchen", tagline: "Recipes and stories from real kitchens.", topic: "Food", color: "#c2255c", ownerKey: "u-tomas", about: "Cooking is fieldwork. Field Kitchen visits home cooks, markets, and street stalls, then brings the recipes home.", monthly: 500, yearly: 5000, sections: ["Latest", "Recipes", "Markets"] },
  { key: "p-lab", slug: "the-lab-notebook", name: "The Lab Notebook", tagline: "Science, carefully translated.", topic: "Science", color: "#1971c2", ownerKey: "u-ada", about: "Peer-reviewed results, plain-language summaries, and honest uncertainty. The Lab Notebook reads the papers so you don't have to.", monthly: 900, yearly: 9000, sections: ["Latest", "Climate", "Health"] },
  { key: "p-grid", slug: "grid-and-gutter", name: "Grid & Gutter", tagline: "Design systems, typography, and interfaces.", topic: "Design", color: "#f08c00", ownerKey: "u-lena", about: "Grid & Gutter is a letter for designers and front-end engineers about layout, type, and the systems behind good interfaces.", monthly: 700, yearly: 7000, sections: ["Latest", "Typography", "Systems"] },
  { key: "p-verse", slug: "small-verses", name: "Small Verses", tagline: "Poems and translations, twice a month.", topic: "Culture", color: "#862e9c", ownerKey: "u-ines", about: "Small Verses publishes original poems alongside translations from Portuguese and Spanish, with notes on the translator's choices.", monthly: 400, yearly: 4000, sections: ["Latest", "Poems", "Translations"] },
  { key: "p-city", slug: "walkable-hours", name: "Walkable Hours", tagline: "Cities, streets, and the people who shape them.", topic: "Cities", color: "#364fc7", ownerKey: "u-yuki", about: "Walkable Hours walks one neighborhood a week and writes about what makes streets work — or fail — for the people on them.", monthly: 650, yearly: 6500, sections: ["Latest", "Streets", "Transit"] },
  { key: "p-archive", slug: "the-weekly-archive", name: "The Weekly Archive", tagline: "History worth remembering, one week at a time.", topic: "History", color: "#1098ad", ownerKey: "u-omar", about: "Each issue revisits a week from the past — a strike, a storm, a small-town scandal — and asks what it still teaches us.", monthly: 550, yearly: 5500, sections: ["Latest", "This Week In"] },
  { key: "p-free", slug: "open-notebook", name: "Open Notebook", tagline: "Free forever. Essays on learning in public.", topic: "Technology", color: "#0ca678", ownerKey: "u-author", about: "Open Notebook is entirely free: working notes on learning programming, statistics, and writing in public.", monthly: 0, yearly: 0, sections: ["Latest", "Notes"] },
];

const BODY_SNIPPETS = [
  "The short version is this: most of the value arrives after the first draft, when you finally see what you actually meant to say.",
  "## What changed\n\nThree things shifted this month. First, the defaults got kinder. Second, the feedback loop got shorter. Third — and this matters most — we stopped optimizing for the demo and started optimizing for Tuesday.",
  "A good system is boring in the right places. It fails loudly, recovers quietly, and never asks you to remember three magic incantations before breakfast.",
  "> Attention is the scarcest resource in any workshop. Spend it like it costs money, because it does.",
  "- Start with the smallest honest version\n- Measure one thing that matters\n- Write down what surprised you\n- Repeat before you redesign",
  "People overestimate what they can do in a week and underestimate what a year of small, boring improvements compounds into. The math is not glamorous. The math is undefeated.",
  "## A note on tools\n\nTools shape thought more than we admit. Pick tools that make the right thing the easy thing, and your future self will send thank-you notes.",
  "The archive is full of confident predictions that aged poorly. What survives is not certainty but method: show your work, keep receipts, update in public.",
];

function bodyFor(i: number, paid: boolean): string {
  const parts = [BODY_SNIPPETS[i % BODY_SNIPPETS.length], BODY_SNIPPETS[(i + 3) % BODY_SNIPPETS.length]];
  if (paid) {
    parts.push("## For paid subscribers\n\nThis section goes deeper: the full dataset, the annotated bibliography, and the worksheet we promised last month. Members also get the audio walkthrough and the printable checklist.\n\n- Full dataset (CSV)\n- Annotated bibliography\n- Printable checklist\n\nThank you for funding slow, independent work.");
  }
  parts.push("Thanks for reading. If this was useful, forward it to one person who would enjoy it — that is how letters like this survive.");
  return parts.join("\n\n");
}

type PostSeed = { pubKey: string; title: string; subtitle: string; paid: boolean; daysAgo: number; section: string; tags: string[]; series?: string };
const POSTS: PostSeed[] = [
  { pubKey: "p-margin", title: "The quiet power of boring tools", subtitle: "Why the best workshop is full of unfashionable instruments.", paid: false, daysAgo: 2, section: "Craft", tags: ["craft", "tools"] },
  { pubKey: "p-margin", title: "Deep dive: designing a reading ritual", subtitle: "A paid walkthrough of my morning system, templates included.", paid: true, daysAgo: 5, section: "Craft", tags: ["rituals", "deep-dive"] },
  { pubKey: "p-margin", title: "Notes on attention, part three", subtitle: "Finishing the trilogy: guardrails that actually hold.", paid: false, daysAgo: 9, section: "Latest", tags: ["attention"] },
  { pubKey: "p-margin", title: "Series opener: the slow software manifesto", subtitle: "Part one of four on building tools that respect time.", paid: false, daysAgo: 16, section: "Latest", tags: ["series", "software"], series: "slow-software" },
  { pubKey: "p-margin", title: "Slow software, part two: defaults", subtitle: "Kind defaults are a feature, not an accident.", paid: true, daysAgo: 12, section: "Latest", tags: ["series", "software"], series: "slow-software" },
  { pubKey: "p-margin", title: "Slow software, part three: feedback loops", subtitle: "Shorten the loop between action and understanding.", paid: true, daysAgo: 7, section: "Latest", tags: ["series", "software"], series: "slow-software" },
  { pubKey: "p-margin", title: "Slow software, part four: Tuesday-proofing", subtitle: "Designing for the ordinary day, not the demo day.", paid: true, daysAgo: 3, section: "Latest", tags: ["series", "software"], series: "slow-software" },
  { pubKey: "p-ledger", title: "The 50/30/20 rule, honestly", subtitle: "A budgeting heuristic that survives contact with real life.", paid: false, daysAgo: 1, section: "Budgets", tags: ["budgets"] },
  { pubKey: "p-ledger", title: "Index funds for people who hate finance", subtitle: "Paid: the full starter portfolio and rebalancing calendar.", paid: true, daysAgo: 6, section: "Investing", tags: ["investing", "deep-dive"] },
  { pubKey: "p-ledger", title: "Emergency funds are not boring", subtitle: "They are the reason everything else can be interesting.", paid: false, daysAgo: 11, section: "Budgets", tags: ["savings"] },
  { pubKey: "p-kitchen", title: "Hand-pulled noodles, first attempt", subtitle: "Flour, water, patience — and one very forgiving teacher.", paid: false, daysAgo: 3, section: "Recipes", tags: ["recipes", "noodles"] },
  { pubKey: "p-kitchen", title: "The market at dawn", subtitle: "What 5 a.m. at the wholesale market teaches you about freshness.", paid: false, daysAgo: 8, section: "Markets", tags: ["markets"] },
  { pubKey: "p-kitchen", title: "Paid: the full spice-blend workbook", subtitle: "Twelve blends, ratios, and storage notes for paid members.", paid: true, daysAgo: 13, section: "Recipes", tags: ["recipes", "deep-dive"] },
  { pubKey: "p-lab", title: "What the new ocean study actually found", subtitle: "A careful read of a headline-grabbing result.", paid: false, daysAgo: 4, section: "Climate", tags: ["climate", "oceans"] },
  { pubKey: "p-lab", title: "Sleep science: separating signal from noise", subtitle: "Paid: annotated review of twelve recent papers.", paid: true, daysAgo: 10, section: "Health", tags: ["health", "sleep"] },
  { pubKey: "p-lab", title: "Why replication is a feature", subtitle: "Science correcting itself is science working.", paid: false, daysAgo: 18, section: "Latest", tags: ["method"] },
  { pubKey: "p-grid", title: "Type scales that scale", subtitle: "From 12px labels to 64px display, without tears.", paid: false, daysAgo: 2, section: "Typography", tags: ["typography"] },
  { pubKey: "p-grid", title: "Paid: auditing a design system in one afternoon", subtitle: "The checklist I use on client engagements.", paid: true, daysAgo: 7, section: "Systems", tags: ["systems", "deep-dive"] },
  { pubKey: "p-grid", title: "Whitespace is a layout decision", subtitle: "Margins are not empty; they are instructions.", paid: false, daysAgo: 14, section: "Latest", tags: ["layout"] },
  { pubKey: "p-verse", title: "Two poems for late summer", subtitle: "Original work with translator's notes.", paid: false, daysAgo: 5, section: "Poems", tags: ["poetry"] },
  { pubKey: "p-verse", title: "Paid: translations workshop, September", subtitle: "Members get the drafts, variants, and a live session.", paid: true, daysAgo: 12, section: "Translations", tags: ["translation", "deep-dive"] },
  { pubKey: "p-city", title: "One street, four benches", subtitle: "What a single block in Kyoto gets right about rest.", paid: false, daysAgo: 3, section: "Streets", tags: ["streets", "kyoto"] },
  { pubKey: "p-city", title: "The bus that comes every six minutes", subtitle: "Frequency is freedom, measured in minutes.", paid: false, daysAgo: 9, section: "Transit", tags: ["transit"] },
  { pubKey: "p-city", title: "Paid: mapping shade in a heatwave", subtitle: "Paid members get the full shade-map dataset.", paid: true, daysAgo: 15, section: "Streets", tags: ["data", "deep-dive"] },
  { pubKey: "p-archive", title: "This week in 1974: the night the river rose", subtitle: "A small town, a big storm, and a ledger that still exists.", paid: false, daysAgo: 6, section: "This Week In", tags: ["history"] },
  { pubKey: "p-archive", title: "The strike that built a library", subtitle: "Labor history hiding in plain sight.", paid: false, daysAgo: 13, section: "This Week In", tags: ["history", "labor"] },
  { pubKey: "p-free", title: "Learning statistics in public, week 12", subtitle: "Regression, honestly explained.", paid: false, daysAgo: 1, section: "Notes", tags: ["learning", "statistics"] },
  { pubKey: "p-free", title: "My note-taking setup, 2026 edition", subtitle: "Plain text, boring tools, zero lock-in.", paid: false, daysAgo: 8, section: "Notes", tags: ["notes", "tools"] },
  { pubKey: "p-free", title: "Drafting in the open: chapter four", subtitle: "Working notes on the book-in-progress.", paid: false, daysAgo: 20, section: "Notes", tags: ["writing"] },
  { pubKey: "p-margin", title: "Tools we reach for: a field guide", subtitle: "Editors, notebooks, and the humble index card.", paid: false, daysAgo: 21, section: "Tools", tags: ["tools"] },
  { pubKey: "p-ledger", title: "Paid: the annual money review template", subtitle: "A fill-in workbook for your year-end review.", paid: true, daysAgo: 17, section: "Budgets", tags: ["workbook", "deep-dive"] },
  { pubKey: "p-lab", title: "Microplastics: what we know, what we don't", subtitle: "A measured tour of an unsettled field.", paid: false, daysAgo: 22, section: "Climate", tags: ["climate"] },
];

const COMMENT_BODIES = [
  "This landed exactly when I needed it. Thank you for writing it so clearly.",
  "The section on defaults alone was worth the subscription. Sharing this with my team.",
  "I disagree slightly with the framing, but the method is impeccable. More of this, please.",
  "Read this twice. The checklist at the end is going straight into my notebook.",
  "Beautifully argued. Would love a follow-up on the edge cases you mentioned.",
  "As someone new to this topic, I appreciated how much context you included.",
];

async function upsert(model: mongoose.Model<mongoose.Document>, seedKey: string, doc: Record<string, unknown>) {
  await model.updateOne({ seedKey }, { $setOnInsert: { ...doc, seedKey } }, { upsert: true });
}

async function main() {
  await mongoose.connect(URI, { serverSelectionTimeoutMS: 5000 });
  console.log(`[seed] connected to ${dbName}`);

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);
  const userIds = new Map<string, mongoose.Types.ObjectId>();
  for (const u of USERS) {
    await upsert(User as never, u.key, {
      email: u.email, passwordHash, name: u.name, role: u.role,
      bio: u.bio, avatarColor: u.color, referralCode: `${u.key.replace("u-", "")}${1000 + Math.floor(rand() * 8000)}`,
      referralCount: u.referrals,
    });
    const found = await User.findOne({ seedKey: u.key }).select("_id").lean();
    if (found) userIds.set(u.key, found._id as mongoose.Types.ObjectId);
  }

  const pubIds = new Map<string, mongoose.Types.ObjectId>();
  const pubSectionIds = new Map<string, Map<string, mongoose.Types.ObjectId>>();
  for (const p of PUBS) {
    const sections = p.sections.map((name, i) => ({ _id: new mongoose.Types.ObjectId(), name, order: i }));
    await upsert(Publication as never, p.key, {
      ownerId: userIds.get(p.ownerKey), name: p.name, slug: p.slug, about: p.about,
      tagline: p.tagline, topic: p.topic, logoColor: p.color,
      welcomeMessage: `Welcome to ${p.name} — thanks for being here.`,
      sections,
      tiers: { freeEnabled: true, paidEnabled: p.monthly > 0, monthlyCents: p.monthly, yearlyCents: p.yearly },
      subscriberCount: 0, paidSubscriberCount: 0,
    });
    const found = await Publication.findOne({ seedKey: p.key }).lean();
    if (found) {
      pubIds.set(p.key, found._id as mongoose.Types.ObjectId);
      const map = new Map<string, mongoose.Types.ObjectId>();
      for (const s of (found.sections ?? []) as { _id: mongoose.Types.ObjectId; name: string }[]) {
        map.set(s.name, s._id);
      }
      pubSectionIds.set(p.key, map);
    }
  }

  // Series
  const seriesIds = new Map<string, mongoose.Types.ObjectId>();
  await upsert(Series as never, "series-slow-software", {
    publicationId: pubIds.get("p-margin"), title: "Slow Software",
    description: "A four-part series on building tools that respect people's time.",
  });
  const seriesDoc = await Series.findOne({ seedKey: "series-slow-software" }).select("_id").lean();
  if (seriesDoc) seriesIds.set("slow-software", seriesDoc._id as mongoose.Types.ObjectId);

  // Posts
  const postIds: mongoose.Types.ObjectId[] = [];
  const postByTitle = new Map<string, mongoose.Types.ObjectId>();
  let seriesOrder = 0;
  for (let i = 0; i < POSTS.length; i++) {
    const ps = POSTS[i];
    const pub = PUBS.find((p) => p.key === ps.pubKey)!;
    const sectionId = pubSectionIds.get(ps.pubKey)?.get(ps.section) ?? null;
    const key = `post-${ps.pubKey}-${i}`;
    const publishedAt = daysAgo(ps.daysAgo);
    if (ps.series) seriesOrder += 1;
    await upsert(Post as never, key, {
      publicationId: pubIds.get(ps.pubKey),
      authorId: userIds.get(pub.ownerKey),
      title: ps.title, subtitle: ps.subtitle,
      body: bodyFor(i, ps.paid),
      excerpt: ps.subtitle,
      status: "published",
      audience: ps.paid ? "paid" : "free",
      sectionId, sectionName: ps.section,
      tags: ps.tags,
      publishedAt,
      viewCount: 120 + Math.floor(rand() * 2400),
      openCount: 60 + Math.floor(rand() * 1200),
      likeCount: 4 + Math.floor(rand() * 180),
      commentCount: 0,
      seriesId: ps.series ? seriesIds.get(ps.series) ?? null : null,
      seriesOrder: ps.series ? seriesOrder : 0,
    });
    const found = await Post.findOne({ seedKey: key }).select("_id").lean();
    if (found) {
      postIds.push(found._id as mongoose.Types.ObjectId);
      postByTitle.set(ps.title, found._id as mongoose.Types.ObjectId);
    }
  }

  // One draft + one scheduled post on the demo author's publication (exercises editor states)
  await upsert(Post as never, "post-draft-margin", {
    publicationId: pubIds.get("p-margin"), authorId: userIds.get("u-author"),
    title: "Draft: ideas for October", subtitle: "Unfinished thoughts on slow mornings.",
    body: "## Scratchpad\n\n- Interview a bookbinder\n- Essay on marginalia\n- Reader Q&A roundup",
    excerpt: "", status: "draft", audience: "free", sectionName: "Latest", tags: ["draft"],
  });
  await upsert(Post as never, "post-scheduled-margin", {
    publicationId: pubIds.get("p-margin"), authorId: userIds.get("u-author"),
    title: "Scheduled: the autumn tools roundup", subtitle: "Goes out next week (simulated schedule).",
    body: "Our autumn roundup of tools worth your attention.",
    excerpt: "", status: "scheduled", audience: "free", sectionName: "Tools", tags: ["tools"],
    scheduledAt: new Date(Date.now() + 5 * 86400000),
  });

  // Subscriptions: demo reader subscribes free to 3 pubs, paid to 2 (simulated test cards)
  const readerId = userIds.get("u-reader")!;
  const subPlan: { pubKey: string; tier: string; billing: string; cents: number; last4: string }[] = [
    { pubKey: "p-margin", tier: "paid", billing: "monthly", cents: 800, last4: "4242" },
    { pubKey: "p-ledger", tier: "paid", billing: "yearly", cents: 6000, last4: "4242" },
    { pubKey: "p-kitchen", tier: "free", billing: "monthly", cents: 0, last4: "" },
    { pubKey: "p-lab", tier: "free", billing: "monthly", cents: 0, last4: "" },
    { pubKey: "p-free", tier: "free", billing: "monthly", cents: 0, last4: "" },
  ];
  for (const s of subPlan) {
    await upsert(Subscription as never, `sub-reader-${s.pubKey}`, {
      userId: readerId, publicationId: pubIds.get(s.pubKey), tier: s.tier,
      billing: s.billing, amountCents: s.cents, status: "active", testCardLast4: s.last4,
    });
  }
  // Other readers spread across pubs for believable counts
  const extraSubs: [string, string, string][] = [
    ["u-sam", "p-margin", "paid"], ["u-omar", "p-margin", "free"], ["u-ben", "p-ledger", "paid"],
    ["u-noor", "p-lab", "paid"], ["u-sam", "p-kitchen", "free"], ["u-ben", "p-grid", "free"],
    ["u-noor", "p-city", "paid"], ["u-omar", "p-archive", "free"], ["u-sam", "p-free", "free"],
    ["u-ben", "p-verse", "free"], ["u-noor", "p-margin", "free"], ["u-omar", "p-ledger", "free"],
  ];
  for (const [uk, pk, tier] of extraSubs) {
    const pub = PUBS.find((p) => p.key === pk)!;
    await upsert(Subscription as never, `sub-${uk}-${pk}`, {
      userId: userIds.get(uk), publicationId: pubIds.get(pk), tier,
      billing: "monthly", amountCents: tier === "paid" ? pub.monthly : 0,
      status: "active", testCardLast4: tier === "paid" ? "4242" : "",
    });
  }
  // Recompute denormalized counters from actual subscription rows
  for (const p of PUBS) {
    const pid = pubIds.get(p.key);
    const total = await Subscription.countDocuments({ publicationId: pid, status: "active" });
    const paid = await Subscription.countDocuments({ publicationId: pid, status: "active", tier: "paid" });
    await Publication.updateOne({ _id: pid }, { $set: { subscriberCount: total, paidSubscriberCount: paid } });
  }

  // Likes, bookmarks, reading, inbox for demo reader
  const readerPosts = POSTS.slice(0, 10);
  for (let i = 0; i < readerPosts.length; i++) {
    const pid = postByTitle.get(readerPosts[i].title);
    if (!pid) continue;
    await Like.updateOne({ userId: readerId, postId: pid }, { $setOnInsert: { userId: readerId, postId: pid } }, { upsert: true });
    if (i % 3 === 0) {
      await (await import("../src/lib/models")).Bookmark.updateOne(
        { userId: readerId, postId: pid }, { $setOnInsert: { userId: readerId, postId: pid } }, { upsert: true },
      );
    }
    await Reading.updateOne(
      { userId: readerId, postId: pid },
      { $setOnInsert: { userId: readerId, postId: pid, readAt: daysAgo(i) } },
      { upsert: true },
    );
    await InboxItem.updateOne(
      { userId: readerId, postId: pid },
      { $setOnInsert: { userId: readerId, postId: pid, isRead: i < 6 } },
      { upsert: true },
    );
  }

  // Comments on the first 8 posts
  for (let i = 0; i < Math.min(8, POSTS.length); i++) {
    const pid = postByTitle.get(POSTS[i].title);
    if (!pid) continue;
    const n = 2 + (i % 3);
    for (let j = 0; j < n; j++) {
      const authorKey = pick(USERS).key;
      await upsert(Comment as never, `comment-${i}-${j}`, {
        postId: pid, authorId: userIds.get(authorKey), body: COMMENT_BODIES[(i + j) % COMMENT_BODIES.length],
      });
    }
    await Post.updateOne({ _id: pid }, { $set: { commentCount: n } });
  }

  // Recommendations
  const recs: [string, string][] = [
    ["p-margin", "p-grid"], ["p-margin", "p-free"], ["p-ledger", "p-margin"],
    ["p-kitchen", "p-city"], ["p-lab", "p-archive"], ["p-grid", "p-margin"],
    ["p-city", "p-kitchen"], ["p-verse", "p-archive"],
  ];
  for (const [from, to] of recs) {
    await upsert(Recommendation as never, `rec-${from}-${to}`, {
      publicationId: pubIds.get(from), recommendedId: pubIds.get(to), note: "",
    });
  }

  // Podcast episodes (simulated) for Morning Margin + Field Kitchen
  const episodes: { pubKey: string; title: string; desc: string; dur: number; num: number; days: number }[] = [
    { pubKey: "p-margin", title: "Ep. 1 — Why boring tools win", desc: "A conversation about unfashionable instruments and durable workflows.", dur: 1840, num: 1, days: 20 },
    { pubKey: "p-margin", title: "Ep. 2 — Designing a reading ritual", desc: "Maya walks through her morning system, live.", dur: 2210, num: 2, days: 12 },
    { pubKey: "p-margin", title: "Ep. 3 — Slow software, the audio edition", desc: "Defaults, feedback loops, and Tuesday-proofing.", dur: 1980, num: 3, days: 4 },
    { pubKey: "p-kitchen", title: "Ep. 1 — Noodles with a patient teacher", desc: "Tomás learns hand-pulled noodles at a family stall.", dur: 1560, num: 1, days: 9 },
    { pubKey: "p-kitchen", title: "Ep. 2 — The 5 a.m. market", desc: "Field recording from the wholesale market at dawn.", dur: 1730, num: 2, days: 2 },
  ];
  for (const ep of episodes) {
    await upsert(PodcastEpisode as never, `ep-${ep.pubKey}-${ep.num}`, {
      publicationId: pubIds.get(ep.pubKey), title: ep.title, description: ep.desc,
      durationSec: ep.dur, episodeNumber: ep.num, publishedAt: daysAgo(ep.days),
      playCount: 40 + Math.floor(rand() * 600),
    });
  }

  // A/B tests (simulated)
  await upsert(AbTest as never, "ab-margin-1", {
    publicationId: pubIds.get("p-margin"),
    headlineA: "The quiet power of boring tools",
    headlineB: "Why unfashionable tools beat shiny ones",
    sendsA: 2400, opensA: 816, sendsB: 2400, opensB: 624,
  });
  await upsert(AbTest as never, "ab-ledger-1", {
    publicationId: pubIds.get("p-ledger"),
    headlineA: "The 50/30/20 rule, honestly",
    headlineB: "Budgeting that survives real life",
    sendsA: 1800, opensA: 522, sendsB: 1800, opensB: 558,
  });

  // Analytics days: 30 days per publication (seeded series)
  for (const p of PUBS) {
    const pid = pubIds.get(p.key);
    const base = 40 + Math.floor(rand() * 160);
    for (let d = 29; d >= 0; d--) {
      const day = new Date(Date.now() - d * 86400000).toISOString().slice(0, 10);
      const wave = 1 + 0.35 * Math.sin((29 - d) / 4.5);
      const views = Math.max(0, Math.round(base * wave * (0.7 + rand() * 0.6)));
      const opens = Math.round(views * (0.28 + rand() * 0.18));
      await upsert(AnalyticsDay as never, `analytics-${p.key}-${day}`, {
        publicationId: pid, day, views, opens, newSubs: Math.floor(rand() * 6),
      });
    }
  }

  const counts: [string, number][] = [
    ["users", await User.countDocuments({})],
    ["publications", await Publication.countDocuments({})],
    ["posts", await Post.countDocuments({})],
    ["subscriptions", await Subscription.countDocuments({})],
    ["comments", await Comment.countDocuments({})],
    ["series", await Series.countDocuments({})],
    ["podcastEpisodes", await PodcastEpisode.countDocuments({})],
    ["abTests", await AbTest.countDocuments({})],
    ["analyticsDays", await AnalyticsDay.countDocuments({})],
    ["recommendations", await Recommendation.countDocuments({})],
  ];
  console.log("[seed] counts:");
  for (const [name, n] of counts) console.log(`  ${name}: ${n}`);
  console.log(`[seed] demo accounts (password ${DEMO_PASSWORD}): author@stackpost.test (author), reader@stackpost.test (reader)`);
  await mongoose.disconnect();
}

main().catch(async (e) => {
  console.error("[seed] failed:", e);
  await mongoose.disconnect().catch(() => undefined);
  process.exit(1);
});
