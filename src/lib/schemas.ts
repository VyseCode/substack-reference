import { z } from "zod";

export const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");
export const slugSchema = z.string().trim().toLowerCase().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must be lowercase letters, numbers and hyphens").min(2).max(60);
export const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Color must be a hex value like #e8590c");

export const registerSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email").max(254),
  password: z.string().min(8, "Password must be at least 8 characters").max(128),
  name: z.string().trim().min(1, "Name is required").max(80),
  role: z.enum(["reader", "author"]).default("reader"),
}).strict();

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email").max(254),
  password: z.string().min(1, "Password is required").max(128),
}).strict();

export const createPublicationSchema = z.object({
  name: z.string().trim().min(1, "Publication name is required").max(100),
  slug: slugSchema.optional(),
  about: z.string().trim().max(2000).default(""),
  tagline: z.string().trim().max(200).default(""),
  topic: z.string().trim().min(1).max(60).default("General"),
  logoColor: hexColor.default("#e8590c"),
  welcomeMessage: z.string().trim().max(1000).default(""),
  monthlyCents: z.number().int().min(0).max(100000).default(800),
  yearlyCents: z.number().int().min(0).max(1000000).default(8000),
}).strict();

export const patchPublicationSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  about: z.string().trim().max(2000).optional(),
  tagline: z.string().trim().max(200).optional(),
  topic: z.string().trim().min(1).max(60).optional(),
  logoColor: hexColor.optional(),
  welcomeMessage: z.string().trim().max(1000).optional(),
  freeEnabled: z.boolean().optional(),
  paidEnabled: z.boolean().optional(),
  monthlyCents: z.number().int().min(0).max(100000).optional(),
  yearlyCents: z.number().int().min(0).max(1000000).optional(),
}).strict().refine((v) => Object.keys(v).length > 0, { message: "No changes provided" });

export const sectionSchema = z.object({
  name: z.string().trim().min(1, "Section name is required").max(60),
}).strict();

export const patchSectionSchema = z.object({
  name: z.string().trim().min(1).max(60).optional(),
  order: z.number().int().min(0).max(1000).optional(),
}).strict().refine((v) => Object.keys(v).length > 0, { message: "No changes provided" });

export const createPostSchema = z.object({
  publicationId: objectId,
  title: z.string().trim().min(1, "Title is required").max(300),
  subtitle: z.string().trim().max(300).default(""),
  body: z.string().max(100000).default(""),
  excerpt: z.string().trim().max(500).default(""),
  audience: z.enum(["free", "paid"]).default("free"),
  sectionId: z.string().nullable().optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(10).default([]),
  seriesId: z.string().nullable().optional(),
  seriesOrder: z.number().int().min(0).max(10000).default(0),
}).strict();

export const patchPostSchema = z.object({
  title: z.string().trim().min(1).max(300).optional(),
  subtitle: z.string().trim().max(300).optional(),
  body: z.string().max(100000).optional(),
  excerpt: z.string().trim().max(500).optional(),
  audience: z.enum(["free", "paid"]).optional(),
  sectionId: z.string().nullable().optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(10).optional(),
  status: z.enum(["draft", "published", "scheduled", "archived"]).optional(),
  scheduledAt: z.string().datetime().nullable().optional(),
  seriesId: z.string().nullable().optional(),
  seriesOrder: z.number().int().min(0).max(10000).optional(),
}).strict().refine((v) => Object.keys(v).length > 0, { message: "No changes provided" });

export const subscribeSchema = z.object({
  publicationId: objectId,
  tier: z.enum(["free", "paid"]).default("free"),
  billing: z.enum(["monthly", "yearly"]).default("monthly"),
  testCard: z.string().trim().max(30).optional(),
  referralCode: z.string().trim().max(40).optional(),
}).strict();

export const commentSchema = z.object({
  body: z.string().trim().min(1, "Comment cannot be empty").max(2000),
}).strict();

export const recommendationSchema = z.object({
  recommendedId: objectId,
  note: z.string().trim().max(300).default(""),
}).strict();

export const patchUserSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  bio: z.string().trim().max(500).optional(),
  avatarColor: hexColor.optional(),
  prefs: z.object({
    emailDigest: z.boolean().optional(),
    newPostAlerts: z.boolean().optional(),
    commentAlerts: z.boolean().optional(),
  }).strict().optional(),
}).strict().refine((v) => Object.keys(v).length > 0, { message: "No changes provided" });

export const createSeriesSchema = z.object({
  publicationId: objectId,
  title: z.string().trim().min(1, "Series title is required").max(200),
  description: z.string().trim().max(1000).default(""),
}).strict();

export const createEpisodeSchema = z.object({
  publicationId: objectId,
  title: z.string().trim().min(1, "Episode title is required").max(300),
  description: z.string().trim().max(2000).default(""),
  durationSec: z.number().int().min(0).max(86400).default(0),
}).strict();

export const createAbTestSchema = z.object({
  publicationId: objectId,
  postId: z.string().nullable().optional(),
  headlineA: z.string().trim().min(1).max(300),
  headlineB: z.string().trim().min(1).max(300),
}).strict().refine((v) => v.headlineA !== v.headlineB, { message: "Headlines must differ" });

export const markReadSchema = z.object({
  postId: objectId,
}).strict();
