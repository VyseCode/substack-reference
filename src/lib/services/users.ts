import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { User } from "@/lib/models";
import { ApiError } from "@/lib/errors";
import { publicUser, type PublicUser } from "@/lib/serialize";
import { slugify } from "@/lib/markdown";

export async function hashPassword(pw: string): Promise<string> {
  return bcrypt.hash(pw, 12);
}

export async function verifyPassword(pw: string, hash: string): Promise<boolean> {
  return bcrypt.compare(pw, hash);
}

function makeReferralCode(name: string): string {
  const base = slugify(name).replace(/-/g, "").slice(0, 8) || "reader";
  const suffix = Math.floor(Math.random() * 9000 + 1000).toString();
  return `${base}${suffix}`;
}

export async function createUser(input: {
  email: string;
  password: string;
  name: string;
  role: "reader" | "author";
}): Promise<PublicUser> {
  await connectDB();
  const existing = await User.findOne({ email: input.email }).select("_id").lean();
  if (existing) throw new ApiError("An account with that email already exists.", 409);
  const passwordHash = await hashPassword(input.password);
  let referralCode = makeReferralCode(input.name);
  for (let i = 0; i < 5; i++) {
    const clash = await User.findOne({ referralCode }).select("_id").lean();
    if (!clash) break;
    referralCode = makeReferralCode(input.name);
  }
  const doc = await User.create({
    email: input.email,
    passwordHash,
    name: input.name,
    role: input.role,
    referralCode,
  });
  return publicUser(doc.toObject() as unknown as Record<string, unknown>);
}

export async function findUserByEmail(email: string) {
  await connectDB();
  return User.findOne({ email }).select("+passwordHash").lean();
}

export async function getUserById(id: string): Promise<PublicUser | null> {
  await connectDB();
  if (!mongoose.Types.ObjectId.isValid(id)) return null;
  const u = await User.findById(id).lean();
  if (!u) return null;
  return publicUser(u as unknown as Record<string, unknown>);
}

export async function patchUser(
  userId: string,
  patch: {
    name?: string;
    bio?: string;
    avatarColor?: string;
    prefs?: { emailDigest?: boolean; newPostAlerts?: boolean; commentAlerts?: boolean };
  },
): Promise<PublicUser> {
  await connectDB();
  const set: Record<string, unknown> = {};
  if (patch.name !== undefined) set.name = patch.name;
  if (patch.bio !== undefined) set.bio = patch.bio;
  if (patch.avatarColor !== undefined) set.avatarColor = patch.avatarColor;
  if (patch.prefs) {
    for (const [k, v] of Object.entries(patch.prefs)) {
      if (v !== undefined) set[`prefs.${k}`] = v;
    }
  }
  const updated = await User.findByIdAndUpdate(userId, { $set: set }, { new: true }).lean();
  if (!updated) throw new ApiError("User not found.", 404);
  return publicUser(updated as unknown as Record<string, unknown>);
}

export async function creditReferral(code: string): Promise<void> {
  await connectDB();
  await User.updateOne({ referralCode: code }, { $inc: { referralCount: 1 } });
}
