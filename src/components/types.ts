export type User = {
  id: string;
  email: string;
  name: string;
  bio: string;
  avatarColor: string;
  role: string;
  referralCode: string | null;
  referralCount: number;
  prefs: { emailDigest: boolean; newPostAlerts: boolean; commentAlerts: boolean };
  createdAt: string | null;
};

export type Publication = {
  id: string;
  ownerId: string;
  name: string;
  slug: string;
  about: string;
  tagline: string;
  topic: string;
  logoColor: string;
  welcomeMessage: string;
  sections: { id: string; name: string; order: number }[];
  tiers: { freeEnabled: boolean; paidEnabled: boolean; monthlyCents: number; yearlyCents: number };
  subscriberCount: number;
  paidSubscriberCount: number;
  createdAt: string | null;
};

export type Post = {
  id: string;
  publicationId: string;
  publicationName: string;
  publicationSlug: string;
  publicationColor: string;
  authorId: string;
  authorName: string;
  authorColor: string;
  title: string;
  subtitle: string;
  excerpt: string;
  body: string | null;
  previewBody: string | null;
  locked: boolean;
  status: string;
  audience: string;
  sectionName: string;
  tags: string[];
  publishedAt: string | null;
  scheduledAt: string | null;
  viewCount: number;
  likeCount: number;
  commentCount: number;
  likedByMe: boolean;
  bookmarkedByMe: boolean;
  readingMinutes: number;
  seriesId: string | null;
  seriesOrder: number;
  createdAt: string | null;
};

export type Subscription = {
  id: string;
  userId: string;
  publicationId: string;
  publicationName: string;
  publicationSlug: string;
  tier: string;
  billing: string;
  amountCents: number;
  status: string;
  testCardLast4: string;
  createdAt: string | null;
};

export type CommentItem = {
  id: string;
  postId: string;
  authorId: string;
  authorName: string;
  authorColor: string;
  body: string;
  createdAt: string | null;
};

export type Series = {
  id: string;
  publicationId: string;
  title: string;
  description: string;
  postCount: number;
  completedCount: number;
  progressPct: number;
  posts: Post[];
};

export type Episode = {
  id: string;
  publicationId: string;
  title: string;
  description: string;
  durationSec: number;
  episodeNumber: number;
  publishedAt: string | null;
  playCount: number;
  simulated: boolean;
};

export type AbTest = {
  id: string;
  publicationId: string;
  postId: string | null;
  headlineA: string;
  headlineB: string;
  opensA: number;
  sendsA: number;
  opensB: number;
  sendsB: number;
  rateA: number;
  rateB: number;
  winner: "A" | "B" | null;
  simulated: boolean;
};

export type View =
  | { kind: "home" }
  | { kind: "inbox" }
  | { kind: "discover" }
  | { kind: "saved" }
  | { kind: "history" }
  | { kind: "digest" }
  | { kind: "leaderboard" }
  | { kind: "search"; q: string }
  | { kind: "publication"; slug: string; tab?: string }
  | { kind: "post"; postId: string }
  | { kind: "editor"; postId?: string; publicationId?: string }
  | { kind: "dashboard"; pubId?: string }
  | { kind: "settings" };
