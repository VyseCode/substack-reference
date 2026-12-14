import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  registerSchema, loginSchema, createPublicationSchema, patchPublicationSchema,
  createPostSchema, subscribeSchema, commentSchema, createAbTestSchema,
} from "../src/lib/schemas";
import { renderMarkdownLite, escapeHtml, previewBody, paywallPreview, slugify, readingMinutes } from "../src/lib/markdown";
import { encodeCursor, decodeCursor, clampLimit, clampPage, escapeRegex } from "../src/lib/pagination";
import { publicUser } from "../src/lib/serialize";
import { TEST_CARDS, SimulatedPaymentAdapter } from "../src/lib/adapters/payments";

describe("schemas", () => {
  it("register accepts valid payload and lowercases email", () => {
    const v = registerSchema.parse({ email: "  USER@Test.COM ", password: "Demo1234!", name: "Test User", role: "author" });
    assert.equal(v.email, "user@test.com");
    assert.equal(v.role, "author");
  });
  it("register rejects weak password and unknown fields", () => {
    assert.throws(() => registerSchema.parse({ email: "a@b.test", password: "short", name: "X" }));
    assert.throws(() => registerSchema.parse({ email: "a@b.test", password: "Demo1234!", name: "X", admin: true }));
  });
  it("login rejects bad email", () => {
    assert.throws(() => loginSchema.parse({ email: "nope", password: "x" }));
  });
  it("createPublication defaults and slug validation", () => {
    const v = createPublicationSchema.parse({ name: "My Pub" });
    assert.equal(v.monthlyCents, 800);
    assert.equal(v.topic, "General");
    assert.throws(() => createPublicationSchema.parse({ name: "X", slug: "Bad Slug!" }));
    assert.throws(() => createPublicationSchema.parse({ name: "X", monthlyCents: -5 }));
  });
  it("patchPublication rejects empty and locked fields", () => {
    assert.throws(() => patchPublicationSchema.parse({}));
    assert.throws(() => patchPublicationSchema.parse({ ownerId: "x" }));
    assert.throws(() => patchPublicationSchema.parse({ subscriberCount: 99 }));
    const ok = patchPublicationSchema.parse({ monthlyCents: 1200 });
    assert.equal(ok.monthlyCents, 1200);
  });
  it("createPost requires title and valid publicationId", () => {
    assert.throws(() => createPostSchema.parse({ publicationId: "507f1f77bcf86cd799439011", title: "" }));
    assert.throws(() => createPostSchema.parse({ publicationId: "nope", title: "T" }));
    const ok = createPostSchema.parse({ publicationId: "507f1f77bcf86cd799439011", title: "Hello" });
    assert.equal(ok.audience, "free");
  });
  it("subscribe defaults to free monthly", () => {
    const v = subscribeSchema.parse({ publicationId: "507f1f77bcf86cd799439011" });
    assert.equal(v.tier, "free");
    assert.equal(v.billing, "monthly");
  });
  it("comment rejects empty body", () => {
    assert.throws(() => commentSchema.parse({ body: "   " }));
    assert.equal(commentSchema.parse({ body: " hi " }).body, "hi");
  });
  it("ab test requires differing headlines", () => {
    assert.throws(() => createAbTestSchema.parse({ publicationId: "507f1f77bcf86cd799439011", headlineA: "Same", headlineB: "Same" }));
  });
});

describe("markdown-lite", () => {
  it("escapes raw HTML", () => {
    const out = renderMarkdownLite("<script>alert(1)</script>");
    assert.ok(!out.includes("<script>"));
    assert.ok(out.includes("&lt;script&gt;"));
  });
  it("renders headings, bold, lists, quotes, code", () => {
    const out = renderMarkdownLite("## Title\n\nSome **bold** and *italic*.\n\n- one\n- two\n\n> quoted\n\n`code`");
    assert.ok(out.includes("<h2>Title</h2>"));
    assert.ok(out.includes("<strong>bold</strong>"));
    assert.ok(out.includes("<em>italic</em>"));
    assert.ok(out.includes("<li>one</li>"));
    assert.ok(out.includes("<blockquote>quoted</blockquote>"));
    assert.ok(out.includes("<code>code</code>"));
  });
  it("only allows safe link protocols", () => {
    const out = renderMarkdownLite("[ok](https://example.test) [bad](javascript:alert(1))");
    assert.ok(out.includes('href="https://example.test"'));
    assert.ok(!out.includes("javascript:"));
  });
  it("escapeHtml escapes quotes and ampersands", () => {
    assert.equal(escapeHtml(`a & "b" <c>`), "a &amp; &quot;b&quot; &lt;c&gt;");
  });
  it("previewBody truncates long bodies", () => {
    const long = "word ".repeat(500);
    const p = previewBody(long, 200);
    assert.ok(p.length <= 210);
    assert.ok(p.length < long.length);
  });
  it("slugify normalizes", () => {
    assert.equal(slugify("The Morning Margin!"), "the-morning-margin");
    assert.equal(slugify("  Café  "), "caf");
  });
  it("paywallPreview never returns the full body", () => {
    const body = "Para one.\n\nPara two.\n\nSECRET third paragraph.";
    const p = paywallPreview(body);
    assert.ok(!p.includes("SECRET"));
    assert.ok(p.includes("Para one."));
    const short = paywallPreview("Only para.\n\nSecond para with SECRET2.");
    assert.ok(!short.includes("SECRET2"));
  });
  it("readingMinutes rounds up with minimum 1", () => {
    assert.equal(readingMinutes(""), 1);
    assert.equal(readingMinutes("word ".repeat(400)), 2);
  });
});

describe("pagination", () => {
  it("cursor round-trips", () => {
    const c = { createdAt: "2026-01-01T00:00:00.000Z", id: "507f1f77bcf86cd799439011" };
    assert.deepEqual(decodeCursor(encodeCursor(c)), c);
  });
  it("tampered cursor decodes to null", () => {
    assert.equal(decodeCursor("!!!not-base64!!!"), null);
    assert.equal(decodeCursor(Buffer.from('{"x":1}').toString("base64url")), null);
    assert.equal(decodeCursor(null), null);
  });
  it("clamps limit and page", () => {
    assert.equal(clampLimit("500"), 100);
    assert.equal(clampLimit("0"), 1);
    assert.equal(clampLimit("abc"), 20);
    assert.equal(clampLimit(null, 50), 50);
    assert.equal(clampPage("999999"), 10000);
    assert.equal(clampPage("-3"), 1);
  });
  it("escapeRegex neutralizes wildcards", () => {
    assert.equal(escapeRegex(".*"), "\\.\\*");
    assert.ok(!new RegExp(escapeRegex(".*")).test("anything"));
  });
});

describe("serialize", () => {
  it("publicUser never emits passwordHash", () => {
    const u = publicUser({
      _id: "507f1f77bcf86cd799439011", email: "a@b.test", name: "A B", bio: "",
      avatarColor: "#111111", role: "reader", passwordHash: "secret-hash",
      referralCode: "ab1234", referralCount: 3,
      prefs: { emailDigest: true, newPostAlerts: false, commentAlerts: true },
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
    });
    assert.equal(u.email, "a@b.test");
    assert.ok(!("passwordHash" in u));
    assert.equal(u.createdAt, "2026-01-01T00:00:00.000Z");
  });
});

describe("simulated payments", () => {
  it("success card charges and returns last4", async () => {
    const adapter = new SimulatedPaymentAdapter();
    const r = await adapter.charge({ amountCents: 800, testCard: TEST_CARDS.success });
    assert.ok(r.ok);
    if (r.ok) assert.equal(r.last4, "4242");
  });
  it("decline card fails", async () => {
    const adapter = new SimulatedPaymentAdapter();
    const r = await adapter.charge({ amountCents: 800, testCard: TEST_CARDS.decline });
    assert.equal(r.ok, false);
  });
  it("short card fails", async () => {
    const adapter = new SimulatedPaymentAdapter();
    const r = await adapter.charge({ amountCents: 800, testCard: "123" });
    assert.equal(r.ok, false);
  });
});
