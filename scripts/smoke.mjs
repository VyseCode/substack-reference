#!/usr/bin/env node
/**
 * HTTP smoke matrix for Stackpost. Manual cookie jar, asserts status + shape.
 * Run against production build: BASE_URL=http://127.0.0.1:4004 npm run smoke
 */
const BASE = process.env.BASE_URL || "http://127.0.0.1:4004";
let failures = 0;

function jar() {
  const cookies = new Map();
  return {
    async fetch(path, init = {}) {
      const cookieHeader = [...cookies.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
      const res = await fetch(`${BASE}${path}`, {
        ...init,
        headers: {
          "Content-Type": "application/json",
          ...(cookieHeader ? { Cookie: cookieHeader } : {}),
          ...(init.headers ?? {}),
        },
      });
      const setCookie = res.headers.getSetCookie?.() ?? [];
      for (const c of setCookie) {
        const [pair] = c.split(";");
        const idx = pair.indexOf("=");
        if (idx > 0) cookies.set(pair.slice(0, idx).trim(), pair.slice(idx + 1).trim());
      }
      const text = await res.text();
      let body = null;
      try { body = JSON.parse(text); } catch { body = { raw: text }; }
      return { status: res.status, body, headers: res.headers };
    },
    clear() { cookies.clear(); },
    has(name) { return cookies.has(name); },
  };
}

function check(label, cond, detail = "") {
  if (cond) {
    console.log(`  ok  ${label}`);
  } else {
    failures += 1;
    console.log(`FAIL  ${label} ${detail}`);
  }
}

function noLeak(label, body) {
  const s = JSON.stringify(body ?? {});
  check(`${label}: no secrets leaked`, !/passwordHash|JWT_SECRET|MONGODB_URI|BEGIN .*PRIVATE KEY/.test(s));
}

async function main() {
  console.log(`[smoke] base=${BASE}`);

  // Health
  const health = await fetch(`${BASE}/api/health`).then((r) => r.json()).catch(() => null);
  check("health 200", health?.data?.status === "ok", JSON.stringify(health));

  // /me unauthenticated -> 200 {user:null}
  const anon = jar();
  const meAnon = await anon.fetch("/api/auth/me");
  check("me anon 200 user null", meAnon.status === 200 && meAnon.body?.data?.user === null, `${meAnon.status}`);

  // Register author
  const author = jar();
  const email = `smoke-author-${Date.now()}@example.test`;
  const reg = await author.fetch("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({ email, password: "Demo1234!", name: "Smoke Author", role: "author" }),
  });
  check("register 201", reg.status === 201, `${reg.status} ${JSON.stringify(reg.body)}`);
  check("register sets httpOnly cookie", author.has("stackpost_session"));
  noLeak("register", reg.body);

  // Duplicate email 409
  const dup = await jar().fetch("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({ email, password: "Demo1234!", name: "Dup", role: "reader" }),
  });
  check("duplicate email 409", dup.status === 409, `${dup.status}`);

  // Weak password 400
  const weak = await jar().fetch("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({ email: "weak@example.test", password: "short", name: "W" }),
  });
  check("weak password 400", weak.status === 400, `${weak.status}`);

  // Wrong password 401
  const wrong = await jar().fetch("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password: "WrongPass1!" }),
  });
  check("wrong password 401", wrong.status === 401, `${wrong.status}`);

  // Create publication
  const pubRes = await author.fetch("/api/publications", {
    method: "POST",
    body: JSON.stringify({ name: "Smoke Weekly", tagline: "Smoke test publication", topic: "Technology", monthlyCents: 900, yearlyCents: 9000 }),
  });
  check("create publication 201", pubRes.status === 201, `${pubRes.status} ${JSON.stringify(pubRes.body)}`);
  const pub = pubRes.body?.data?.publication;
  check("publication has slug", Boolean(pub?.slug));

  // Create paid post + publish
  const postRes = await author.fetch("/api/posts", {
    method: "POST",
    body: JSON.stringify({
      publicationId: pub.id, title: "Smoke Paid Post", subtitle: "Paywalled",
      body: "Free preview paragraph that everyone can read.\n\nSECRET_PAID_BODY_MARKER this must never reach non-subscribers.",
      audience: "paid", tags: ["smoke"],
    }),
  });
  check("create post 201", postRes.status === 201, `${postRes.status}`);
  const post = postRes.body?.data?.post;
  const pubPost = await author.fetch(`/api/posts/${post.id}/publish`, { method: "POST", body: "{}" });
  check("publish post 200", pubPost.status === 200 && pubPost.body?.data?.post?.status === "published", `${pubPost.status}`);

  // Paywall: anonymous must NOT see secret marker
  const anonPost = await jar().fetch(`/api/posts/${post.id}`);
  const anonStr = JSON.stringify(anonPost.body);
  check("paywall hides paid body from anon", anonPost.status === 200 && !anonStr.includes("SECRET_PAID_BODY_MARKER"), `${anonPost.status}`);
  check("paywall locked=true for anon", anonPost.body?.data?.post?.locked === true);
  check("paywall preview present", Boolean(anonPost.body?.data?.post?.previewBody));

  // Reader registers + subscribes paid (simulated)
  const reader = jar();
  const readerEmail = `smoke-reader-${Date.now()}@example.test`;
  const rreg = await reader.fetch("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({ email: readerEmail, password: "Demo1234!", name: "Smoke Reader", role: "reader" }),
  });
  check("reader register 201", rreg.status === 201, `${rreg.status}`);

  const subRes = await reader.fetch("/api/subscriptions", {
    method: "POST",
    body: JSON.stringify({ publicationId: pub.id, tier: "paid", billing: "monthly", testCard: "4242 4242 4242 4242" }),
  });
  check("paid subscribe (simulated) 201", subRes.status === 201, `${subRes.status} ${JSON.stringify(subRes.body)}`);
  check("subscription amountCents=900", subRes.body?.data?.subscription?.amountCents === 900);

  // Duplicate subscribe 409
  const subDup = await reader.fetch("/api/subscriptions", {
    method: "POST",
    body: JSON.stringify({ publicationId: pub.id, tier: "paid", billing: "monthly", testCard: "4242 4242 4242 4242" }),
  });
  check("duplicate subscribe 409", subDup.status === 409, `${subDup.status}`);

  // Subscriber CAN see full body
  const subPost = await reader.fetch(`/api/posts/${post.id}`);
  check("subscriber sees full paid body", JSON.stringify(subPost.body).includes("SECRET_PAID_BODY_MARKER"));
  check("subscriber locked=false", subPost.body?.data?.post?.locked === false);

  // Decline card 400 (new reader)
  const reader2 = jar();
  await reader2.fetch("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({ email: `smoke-decline-${Date.now()}@example.test`, password: "Demo1234!", name: "Decline Reader" }),
  });
  const decline = await reader2.fetch("/api/subscriptions", {
    method: "POST",
    body: JSON.stringify({ publicationId: pub.id, tier: "paid", billing: "monthly", testCard: "4000 0000 0000 0002" }),
  });
  check("declined test card 400", decline.status === 400, `${decline.status}`);

  // Comment
  const commentRes = await reader.fetch(`/api/posts/${post.id}/comments`, {
    method: "POST",
    body: JSON.stringify({ body: "Great smoke-test post!" }),
  });
  check("comment 201", commentRes.status === 201, `${commentRes.status}`);
  const comments = await reader.fetch(`/api/posts/${post.id}/comments`);
  check("list comments includes new", comments.body?.data?.comments?.some((c) => c.body === "Great smoke-test post!"));

  // Like toggle
  const like1 = await reader.fetch(`/api/posts/${post.id}/like`, { method: "POST", body: "{}" });
  check("like toggles on", like1.body?.data?.liked === true, JSON.stringify(like1.body));
  const like2 = await reader.fetch(`/api/posts/${post.id}/like`, { method: "POST", body: "{}" });
  check("like toggles off", like2.body?.data?.liked === false);

  // Feed contains the post for subscriber
  const feed = await reader.fetch("/api/feed?limit=20");
  check("feed 200", feed.status === 200, `${feed.status}`);
  check("feed includes smoke post", feed.body?.data?.posts?.some((p) => p.id === post.id));

  // Dashboard stats for owner
  const dash = await author.fetch(`/api/dashboard/${pub.id}`);
  check("dashboard 200", dash.status === 200, `${dash.status}`);
  check("dashboard MRR > 0 after paid sub", dash.body?.data?.stats?.mrrCents >= 900, JSON.stringify(dash.body?.data?.stats));
  check("dashboard subscriberCount >= 1", dash.body?.data?.stats?.subscriberCount >= 1);

  // Dashboard hidden from non-owner (404)
  const dashForbidden = await reader.fetch(`/api/dashboard/${pub.id}`);
  check("dashboard non-owner 404 (hidden)", dashForbidden.status === 404, `${dashForbidden.status}`);

  // Analytics series
  const analytics = await author.fetch(`/api/dashboard/${pub.id}/analytics?days=30`);
  check("analytics 200 with 30 points", analytics.status === 200 && analytics.body?.data?.series?.length === 30, `${analytics.status}`);

  // Search
  const search = await reader.fetch("/api/search?q=Smoke");
  check("search finds post", search.body?.data?.posts?.some((p) => p.id === post.id), JSON.stringify(search.body?.data?.posts?.length));

  // Search regex safety: q=".*" must not match everything
  const evil = await reader.fetch(`/api/search?q=${encodeURIComponent(".*")}`);
  check("search q=.* is escaped (no wildcard dump)", evil.status === 200 && (evil.body?.data?.posts?.length ?? 99) < 50, `${evil.status}`);

  // Pagination clamp: limit=5000 clamped, still 200
  const clamped = await reader.fetch("/api/feed?limit=5000");
  check("limit clamp 200", clamped.status === 200);

  // Unauthenticated mutation 401
  const unauth = await jar().fetch("/api/posts", { method: "POST", body: JSON.stringify({ publicationId: pub.id, title: "x" }) });
  check("unauthenticated create post 401", unauth.status === 401, `${unauth.status}`);

  // Nonexistent post 404
  const missing = await reader.fetch("/api/posts/507f1f77bcf86cd799439011");
  check("nonexistent post 404", missing.status === 404, `${missing.status}`);

  // Error envelope shape
  check("error envelope shape", missing.body?.ok === false && typeof missing.body?.error?.message === "string" && typeof missing.body?.error?.code === "string");

  // Cancel subscription then paywall locks again
  const subId = subRes.body?.data?.subscription?.id;
  const cancel = await reader.fetch(`/api/subscriptions/${subId}`, { method: "DELETE" });
  check("cancel subscription 200", cancel.status === 200 && cancel.body?.data?.subscription?.status === "cancelled", `${cancel.status}`);
  const afterCancel = await reader.fetch(`/api/posts/${post.id}`);
  check("paywall re-locks after cancel", afterCancel.body?.data?.post?.locked === true && !JSON.stringify(afterCancel.body).includes("SECRET_PAID_BODY_MARKER"));

  // Logout then reuse -> /me user null
  await reader.fetch("/api/auth/logout", { method: "POST", body: "{}" });
  const meAfter = await reader.fetch("/api/auth/me");
  check("me after logout user null", meAfter.body?.data?.user === null);

  // Seeded demo accounts exist (if seed ran)
  const demoLogin = await jar().fetch("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email: "author@stackpost.test", password: "Demo1234!" }),
  });
  check("seeded demo author login 200", demoLogin.status === 200, `${demoLogin.status} (run npm run seed first if this fails)`);

  console.log(failures === 0 ? "\n[smoke] ALL PASS" : `\n[smoke] ${failures} FAILURE(S)`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error("[smoke] crashed:", e);
  process.exit(1);
});
