import type { Types } from "mongoose";

export function idOf(v: unknown): string {
  if (v == null) return "";
  if (typeof v === "string") return v;
  if (typeof v === "object" && "_bsontype" in (v as Record<string, unknown>)) {
    return String(v);
  }
  if (typeof v === "object" && "toString" in (v as Record<string, unknown>)) {
    return String(v);
  }
  return String(v);
}

export function iso(v: unknown): string | null {
  if (v == null) return null;
  const d = v instanceof Date ? v : new Date(String(v));
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export function isObjectIdLike(v: string): boolean {
  return /^[a-f\d]{24}$/i.test(v);
}

export type PublicUser = {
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

export function publicUser(u: Record<string, unknown>): PublicUser {
  const prefs = (u.prefs ?? {}) as Record<string, unknown>;
  return {
    id: idOf(u._id),
    email: String(u.email ?? ""),
    name: String(u.name ?? ""),
    bio: String(u.bio ?? ""),
    avatarColor: String(u.avatarColor ?? "#e8590c"),
    role: String(u.role ?? "reader"),
    referralCode: typeof u.referralCode === "string" ? u.referralCode : null,
    referralCount: Number(u.referralCount ?? 0),
    prefs: {
      emailDigest: Boolean(prefs.emailDigest ?? true),
      newPostAlerts: Boolean(prefs.newPostAlerts ?? true),
      commentAlerts: Boolean(prefs.commentAlerts ?? true),
    },
    createdAt: iso(u.createdAt),
  };
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function money(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

export function fmtDate(isoStr: string | null): string {
  if (!isoStr) return "";
  const d = new Date(isoStr);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export function timeAgo(isoStr: string | null): string {
  if (!isoStr) return "";
  const diff = Date.now() - new Date(isoStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return fmtDate(isoStr);
}

export type ObjectIdLike = Types.ObjectId;
