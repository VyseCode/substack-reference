import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const userSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, trim: true, lowercase: true },
    passwordHash: { type: String, required: true, select: false },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    bio: { type: String, default: "", trim: true, maxlength: 500 },
    avatarColor: { type: String, default: "#e8590c", maxlength: 20 },
    role: { type: String, enum: ["reader", "author"], default: "reader" },
    referralCode: { type: String, unique: true, sparse: true, trim: true },
    referralCount: { type: Number, default: 0, min: 0 },
    prefs: {
      emailDigest: { type: Boolean, default: true },
      newPostAlerts: { type: Boolean, default: true },
      commentAlerts: { type: Boolean, default: true },
    },
    seedKey: { type: String, unique: true, sparse: true },
  },
  { timestamps: true, strict: true },
);
userSchema.index({ createdAt: -1 });

const sectionSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    order: { type: Number, default: 0 },
  },
  { _id: true },
);

const publicationSchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    slug: { type: String, required: true, unique: true, trim: true, lowercase: true },
    about: { type: String, default: "", trim: true, maxlength: 2000 },
    tagline: { type: String, default: "", trim: true, maxlength: 200 },
    topic: { type: String, default: "General", trim: true, maxlength: 60 },
    logoColor: { type: String, default: "#e8590c", maxlength: 20 },
    welcomeMessage: { type: String, default: "", trim: true, maxlength: 1000 },
    sections: { type: [sectionSchema], default: [] },
    tiers: {
      freeEnabled: { type: Boolean, default: true },
      paidEnabled: { type: Boolean, default: true },
      monthlyCents: { type: Number, default: 800, min: 0 },
      yearlyCents: { type: Number, default: 8000, min: 0 },
    },
    subscriberCount: { type: Number, default: 0, min: 0 },
    paidSubscriberCount: { type: Number, default: 0, min: 0 },
    seedKey: { type: String, unique: true, sparse: true },
  },
  { timestamps: true, strict: true },
);
publicationSchema.index({ topic: 1, subscriberCount: -1 });
publicationSchema.index({ name: "text", about: "text", topic: "text" });

const postSchema = new Schema(
  {
    publicationId: { type: Schema.Types.ObjectId, ref: "Publication", required: true, index: true },
    authorId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 300 },
    subtitle: { type: String, default: "", trim: true, maxlength: 300 },
    body: { type: String, default: "", maxlength: 100000 },
    excerpt: { type: String, default: "", trim: true, maxlength: 500 },
    status: { type: String, enum: ["draft", "published", "scheduled", "archived"], default: "draft" },
    audience: { type: String, enum: ["free", "paid"], default: "free" },
    sectionId: { type: Schema.Types.ObjectId, default: null },
    sectionName: { type: String, default: "", trim: true },
    tags: { type: [String], default: [] },
    publishedAt: { type: Date, default: null },
    scheduledAt: { type: Date, default: null },
    viewCount: { type: Number, default: 0, min: 0 },
    openCount: { type: Number, default: 0, min: 0 },
    likeCount: { type: Number, default: 0, min: 0 },
    commentCount: { type: Number, default: 0, min: 0 },
    seriesId: { type: Schema.Types.ObjectId, ref: "Series", default: null, index: true },
    seriesOrder: { type: Number, default: 0 },
    seedKey: { type: String, unique: true, sparse: true },
  },
  { timestamps: true, strict: true },
);
postSchema.index({ publicationId: 1, status: 1, publishedAt: -1, _id: -1 });
postSchema.index({ status: 1, publishedAt: -1, _id: -1 });
postSchema.index({ title: "text", subtitle: "text", body: "text", tags: "text" });

const subscriptionSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    publicationId: { type: Schema.Types.ObjectId, ref: "Publication", required: true, index: true },
    tier: { type: String, enum: ["free", "paid"], required: true },
    billing: { type: String, enum: ["monthly", "yearly"], default: "monthly" },
    amountCents: { type: Number, default: 0, min: 0 },
    status: { type: String, enum: ["active", "cancelled"], default: "active" },
    testCardLast4: { type: String, default: "" },
    seedKey: { type: String, unique: true, sparse: true },
  },
  { timestamps: true, strict: true },
);
subscriptionSchema.index({ userId: 1, publicationId: 1, status: 1 });
subscriptionSchema.index({ publicationId: 1, status: 1, createdAt: -1 });

const likeSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    postId: { type: Schema.Types.ObjectId, ref: "Post", required: true },
  },
  { timestamps: true, strict: true },
);
likeSchema.index({ userId: 1, postId: 1 }, { unique: true });
likeSchema.index({ postId: 1 });

const commentSchema = new Schema(
  {
    postId: { type: Schema.Types.ObjectId, ref: "Post", required: true, index: true },
    authorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    body: { type: String, required: true, trim: true, maxlength: 2000 },
    seedKey: { type: String, unique: true, sparse: true },
  },
  { timestamps: true, strict: true },
);
commentSchema.index({ postId: 1, createdAt: 1, _id: 1 });

const bookmarkSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    postId: { type: Schema.Types.ObjectId, ref: "Post", required: true },
  },
  { timestamps: true, strict: true },
);
bookmarkSchema.index({ userId: 1, postId: 1 }, { unique: true });
bookmarkSchema.index({ userId: 1, createdAt: -1 });

const readingSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    postId: { type: Schema.Types.ObjectId, ref: "Post", required: true },
    readAt: { type: Date, default: Date.now },
  },
  { timestamps: true, strict: true },
);
readingSchema.index({ userId: 1, postId: 1 }, { unique: true });
readingSchema.index({ userId: 1, readAt: -1 });

const inboxSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    postId: { type: Schema.Types.ObjectId, ref: "Post", required: true },
    isRead: { type: Boolean, default: false },
  },
  { timestamps: true, strict: true },
);
inboxSchema.index({ userId: 1, postId: 1 }, { unique: true });
inboxSchema.index({ userId: 1, isRead: 1, createdAt: -1 });

const recommendationSchema = new Schema(
  {
    publicationId: { type: Schema.Types.ObjectId, ref: "Publication", required: true, index: true },
    recommendedId: { type: Schema.Types.ObjectId, ref: "Publication", required: true },
    note: { type: String, default: "", trim: true, maxlength: 300 },
    seedKey: { type: String, unique: true, sparse: true },
  },
  { timestamps: true, strict: true },
);
recommendationSchema.index({ publicationId: 1, recommendedId: 1 }, { unique: true });

const seriesSchema = new Schema(
  {
    publicationId: { type: Schema.Types.ObjectId, ref: "Publication", required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, default: "", trim: true, maxlength: 1000 },
    seedKey: { type: String, unique: true, sparse: true },
  },
  { timestamps: true, strict: true },
);

const seriesProgressSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    seriesId: { type: Schema.Types.ObjectId, ref: "Series", required: true },
    completedPostIds: { type: [Schema.Types.ObjectId], default: [] },
  },
  { timestamps: true, strict: true },
);
seriesProgressSchema.index({ userId: 1, seriesId: 1 }, { unique: true });

const podcastEpisodeSchema = new Schema(
  {
    publicationId: { type: Schema.Types.ObjectId, ref: "Publication", required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 300 },
    description: { type: String, default: "", trim: true, maxlength: 2000 },
    durationSec: { type: Number, default: 0, min: 0 },
    episodeNumber: { type: Number, default: 0, min: 0 },
    publishedAt: { type: Date, default: Date.now },
    playCount: { type: Number, default: 0, min: 0 },
    seedKey: { type: String, unique: true, sparse: true },
  },
  { timestamps: true, strict: true },
);
podcastEpisodeSchema.index({ publicationId: 1, publishedAt: -1, _id: -1 });

const abTestSchema = new Schema(
  {
    publicationId: { type: Schema.Types.ObjectId, ref: "Publication", required: true, index: true },
    postId: { type: Schema.Types.ObjectId, ref: "Post", default: null },
    headlineA: { type: String, required: true, trim: true, maxlength: 300 },
    headlineB: { type: String, required: true, trim: true, maxlength: 300 },
    opensA: { type: Number, default: 0, min: 0 },
    sendsA: { type: Number, default: 0, min: 0 },
    opensB: { type: Number, default: 0, min: 0 },
    sendsB: { type: Number, default: 0, min: 0 },
    seedKey: { type: String, unique: true, sparse: true },
  },
  { timestamps: true, strict: true },
);

const analyticsDaySchema = new Schema(
  {
    publicationId: { type: Schema.Types.ObjectId, ref: "Publication", required: true },
    day: { type: String, required: true }, // YYYY-MM-DD UTC
    views: { type: Number, default: 0, min: 0 },
    opens: { type: Number, default: 0, min: 0 },
    newSubs: { type: Number, default: 0, min: 0 },
    seedKey: { type: String, unique: true, sparse: true },
  },
  { timestamps: true, strict: true },
);
analyticsDaySchema.index({ publicationId: 1, day: 1 }, { unique: true });

export type UserDoc = InferSchemaType<typeof userSchema>;
export type PublicationDoc = InferSchemaType<typeof publicationSchema>;
export type PostDoc = InferSchemaType<typeof postSchema>;
export type SubscriptionDoc = InferSchemaType<typeof subscriptionSchema>;
export type CommentDoc = InferSchemaType<typeof commentSchema>;
export type SeriesDoc = InferSchemaType<typeof seriesSchema>;
export type PodcastEpisodeDoc = InferSchemaType<typeof podcastEpisodeSchema>;
export type AbTestDoc = InferSchemaType<typeof abTestSchema>;
export type AnalyticsDayDoc = InferSchemaType<typeof analyticsDaySchema>;

function getModel<T>(name: string, schema: Schema): Model<T> {
  const existing = (mongoose.models[name] as Model<T> | undefined);
  return existing ?? mongoose.model<T>(name, schema);
}

export const User = getModel<UserDoc>("User", userSchema);
export const Publication = getModel<PublicationDoc>("Publication", publicationSchema);
export const Post = getModel<PostDoc>("Post", postSchema);
export const Subscription = getModel<SubscriptionDoc>("Subscription", subscriptionSchema);
export const Like = getModel("Like", likeSchema);
export const Comment = getModel<CommentDoc>("Comment", commentSchema);
export const Bookmark = getModel("Bookmark", bookmarkSchema);
export const Reading = getModel("Reading", readingSchema);
export const InboxItem = getModel("InboxItem", inboxSchema);
export const Recommendation = getModel("Recommendation", recommendationSchema);
export const Series = getModel<SeriesDoc>("Series", seriesSchema);
export const SeriesProgress = getModel("SeriesProgress", seriesProgressSchema);
export const PodcastEpisode = getModel<PodcastEpisodeDoc>("PodcastEpisode", podcastEpisodeSchema);
export const AbTest = getModel<AbTestDoc>("AbTest", abTestSchema);
export const AnalyticsDay = getModel<AnalyticsDayDoc>("AnalyticsDay", analyticsDaySchema);
