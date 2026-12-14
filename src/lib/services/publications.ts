import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { Publication, Recommendation } from "@/lib/models";
import { ApiError } from "@/lib/errors";
import { idOf, iso } from "@/lib/serialize";
import { slugify } from "@/lib/markdown";
import { escapeRegex } from "@/lib/pagination";
import { publish } from "@/lib/events";

export type PublicationDTO = {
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

export function toPublicationDTO(p: Record<string, unknown>): PublicationDTO {
  const tiers = (p.tiers ?? {}) as Record<string, unknown>;
  const sections = Array.isArray(p.sections) ? (p.sections as Record<string, unknown>[]) : [];
  return {
    id: idOf(p._id),
    ownerId: idOf(p.ownerId),
    name: String(p.name ?? ""),
    slug: String(p.slug ?? ""),
    about: String(p.about ?? ""),
    tagline: String(p.tagline ?? ""),
    topic: String(p.topic ?? "General"),
    logoColor: String(p.logoColor ?? "#e8590c"),
    welcomeMessage: String(p.welcomeMessage ?? ""),
    sections: sections.map((s) => ({ id: idOf(s._id), name: String(s.name ?? ""), order: Number(s.order ?? 0) })),
    tiers: {
      freeEnabled: Boolean(tiers.freeEnabled ?? true),
      paidEnabled: Boolean(tiers.paidEnabled ?? true),
      monthlyCents: Number(tiers.monthlyCents ?? 800),
      yearlyCents: Number(tiers.yearlyCents ?? 8000),
    },
    subscriberCount: Number(p.subscriberCount ?? 0),
    paidSubscriberCount: Number(p.paidSubscriberCount ?? 0),
    createdAt: iso(p.createdAt),
  };
}

async function uniqueSlug(base: string): Promise<string> {
  let slug = slugify(base) || "publication";
  for (let i = 0; i < 50; i++) {
    const clash = await Publication.findOne({ slug }).select("_id").lean();
    if (!clash) return slug;
    slug = `${slugify(base) || "publication"}-${i + 2}`;
  }
  return slug;
}

export async function createPublication(
  ownerId: string,
  input: {
    name: string; slug?: string; about: string; tagline: string; topic: string;
    logoColor: string; welcomeMessage: string; monthlyCents: number; yearlyCents: number;
  },
): Promise<PublicationDTO> {
  await connectDB();
  const slug = input.slug ? await uniqueSlug(input.slug) : await uniqueSlug(input.name);
  const doc = await Publication.create({
    ownerId: new mongoose.Types.ObjectId(ownerId),
    name: input.name,
    slug,
    about: input.about,
    tagline: input.tagline,
    topic: input.topic,
    logoColor: input.logoColor,
    welcomeMessage: input.welcomeMessage,
    sections: [{ name: "Latest", order: 0 }],
    tiers: { freeEnabled: true, paidEnabled: true, monthlyCents: input.monthlyCents, yearlyCents: input.yearlyCents },
  });
  publish({ type: "publication.created", entity: "publication", entityId: String(doc._id) });
  return toPublicationDTO(doc.toObject() as unknown as Record<string, unknown>);
}

export async function getPublicationBySlug(slug: string): Promise<PublicationDTO | null> {
  await connectDB();
  const p = await Publication.findOne({ slug }).lean();
  return p ? toPublicationDTO(p as unknown as Record<string, unknown>) : null;
}

export async function getPublicationById(id: string): Promise<PublicationDTO | null> {
  await connectDB();
  if (!mongoose.Types.ObjectId.isValid(id)) return null;
  const p = await Publication.findById(id).lean();
  return p ? toPublicationDTO(p as unknown as Record<string, unknown>) : null;
}

export async function listPublications(opts: { q?: string; topic?: string; limit: number }): Promise<PublicationDTO[]> {
  await connectDB();
  const filter: Record<string, unknown> = {};
  if (opts.topic) filter.topic = opts.topic;
  if (opts.q && opts.q.trim().length >= 2) {
    const rx = new RegExp(escapeRegex(opts.q.trim().slice(0, 100)), "i");
    filter.$or = [{ name: rx }, { about: rx }, { topic: rx }];
  }
  const docs = await Publication.find(filter).sort({ subscriberCount: -1, _id: -1 }).limit(opts.limit).lean();
  return docs.map((d) => toPublicationDTO(d as unknown as Record<string, unknown>));
}

export async function listTopics(): Promise<string[]> {
  await connectDB();
  const topics = await Publication.distinct("topic");
  return topics.map(String).sort();
}

export async function patchPublication(
  userId: string,
  pubId: string,
  patch: Record<string, unknown>,
): Promise<PublicationDTO> {
  await connectDB();
  const pub = await Publication.findById(pubId).lean();
  // Ownership hiding: non-owner gets 404, existence must not leak.
  if (!pub || idOf(pub.ownerId) !== userId) throw new ApiError("Publication not found.", 404);
  const set: Record<string, unknown> = {};
  const tierKeys = ["freeEnabled", "paidEnabled", "monthlyCents", "yearlyCents"];
  for (const [k, v] of Object.entries(patch)) {
    if (tierKeys.includes(k)) set[`tiers.${k}`] = v;
    else set[k] = v;
  }
  const updated = await Publication.findByIdAndUpdate(pubId, { $set: set }, { new: true }).lean();
  if (!updated) throw new ApiError("Publication not found.", 404);
  publish({ type: "publication.updated", entity: "publication", entityId: pubId });
  return toPublicationDTO(updated as unknown as Record<string, unknown>);
}

export async function addSection(userId: string, pubId: string, name: string) {
  await connectDB();
  const pub = await Publication.findById(pubId).lean();
  if (!pub || idOf(pub.ownerId) !== userId) throw new ApiError("Publication not found.", 404);
  const sections = (pub.sections ?? []) as { name: string }[];
  if (sections.some((s) => s.name.toLowerCase() === name.toLowerCase())) {
    throw new ApiError("A section with that name already exists.", 409);
  }
  const updated = await Publication.findByIdAndUpdate(
    pubId,
    { $push: { sections: { name, order: sections.length } } },
    { new: true },
  ).lean();
  return toPublicationDTO(updated as unknown as Record<string, unknown>);
}

export async function patchSection(userId: string, pubId: string, sectionId: string, patch: { name?: string; order?: number }) {
  await connectDB();
  const pub = await Publication.findById(pubId).lean();
  if (!pub || idOf(pub.ownerId) !== userId) throw new ApiError("Publication not found.", 404);
  const sections = (pub.sections ?? []) as unknown as Record<string, unknown>[];
  const idx = sections.findIndex((s) => idOf(s._id) === sectionId);
  if (idx === -1) throw new ApiError("Section not found.", 404);
  if (patch.name) {
    const clash = sections.some((s, i) => i !== idx && String(s.name).toLowerCase() === patch.name!.toLowerCase());
    if (clash) throw new ApiError("A section with that name already exists.", 409);
    sections[idx].name = patch.name;
  }
  if (patch.order !== undefined) sections[idx].order = patch.order;
  const updated = await Publication.findByIdAndUpdate(pubId, { $set: { sections } }, { new: true }).lean();
  return toPublicationDTO(updated as unknown as Record<string, unknown>);
}

export async function deleteSection(userId: string, pubId: string, sectionId: string) {
  await connectDB();
  const pub = await Publication.findById(pubId).lean();
  if (!pub || idOf(pub.ownerId) !== userId) throw new ApiError("Publication not found.", 404);
  const updated = await Publication.findByIdAndUpdate(
    pubId,
    { $pull: { sections: { _id: new mongoose.Types.ObjectId(sectionId) } } },
    { new: true },
  ).lean();
  if (!updated) throw new ApiError("Publication not found.", 404);
  return toPublicationDTO(updated as unknown as Record<string, unknown>);
}

export async function listRecommendations(pubId: string): Promise<PublicationDTO[]> {
  await connectDB();
  const recs = await Recommendation.find({ publicationId: pubId }).sort({ createdAt: -1 }).limit(20).lean();
  if (recs.length === 0) return [];
  const ids = recs.map((r) => r.recommendedId);
  const pubs = await Publication.find({ _id: { $in: ids } }).lean();
  const byId = new Map(pubs.map((p) => [idOf(p._id), p]));
  return recs
    .map((r) => byId.get(idOf(r.recommendedId)))
    .filter(Boolean)
    .map((p) => toPublicationDTO(p as unknown as Record<string, unknown>));
}

export async function addRecommendation(userId: string, pubId: string, recommendedId: string, note: string) {
  await connectDB();
  const pub = await Publication.findById(pubId).lean();
  if (!pub || idOf(pub.ownerId) !== userId) throw new ApiError("Publication not found.", 404);
  if (pubId === recommendedId) throw new ApiError("A publication cannot recommend itself.", 400);
  const target = await Publication.findById(recommendedId).select("_id").lean();
  if (!target) throw new ApiError("Recommended publication not found.", 404);
  const existing = await Recommendation.findOne({ publicationId: pubId, recommendedId }).lean();
  if (existing) throw new ApiError("Already recommended.", 409);
  await Recommendation.create({
    publicationId: new mongoose.Types.ObjectId(pubId),
    recommendedId: new mongoose.Types.ObjectId(recommendedId),
    note,
  });
  publish({ type: "recommendation.created", entity: "recommendation", entityId: pubId });
  return listRecommendations(pubId);
}

export async function removeRecommendation(userId: string, pubId: string, recommendedId: string) {
  await connectDB();
  const pub = await Publication.findById(pubId).lean();
  if (!pub || idOf(pub.ownerId) !== userId) throw new ApiError("Publication not found.", 404);
  await Recommendation.deleteOne({ publicationId: pubId, recommendedId });
  return listRecommendations(pubId);
}

export async function bumpSubscriberCounts(pubId: string, paidDelta: number) {
  await connectDB();
  await Publication.updateOne(
    { _id: pubId },
    { $inc: { subscriberCount: 1, paidSubscriberCount: paidDelta } },
  );
}

export async function dropSubscriberCounts(pubId: string, wasPaid: boolean) {
  await connectDB();
  await Publication.updateOne(
    { _id: pubId },
    { $inc: { subscriberCount: -1, paidSubscriberCount: wasPaid ? -1 : 0 } },
  );
}
