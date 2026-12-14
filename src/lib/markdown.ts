/**
 * Markdown-lite safe renderer: escapes all HTML first, then applies a small
 * allowlist of transforms (headings, bold, italic, code, links, lists,
 * blockquote, hr). No raw HTML ever reaches the output.
 */
export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function inline(s: string): string {
  let out = s;
  // code spans first (content already escaped)
  out = out.replace(/`([^`]+)`/g, "<code>$1</code>");
  // links: only http/https/mailto, href escaped
  out = out.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+|mailto:[^\s)]+)\)/g, (_m, text: string, url: string) => {
    return `<a href="${url}" rel="noopener noreferrer nofollow">${text}</a>`;
  });
  out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  out = out.replace(/\*([^*]+)\*/g, "<em>$1</em>");
  return out;
}

export function renderMarkdownLite(src: string): string {
  const escaped = escapeHtml(src);
  const lines = escaped.split("\n");
  const html: string[] = [];
  let inList = false;
  let inCode = false;
  let codeBuf: string[] = [];

  const closeList = () => {
    if (inList) { html.push("</ul>"); inList = false; }
  };

  for (const raw of lines) {
    const line = raw;
    if (line.trim().startsWith("```")) {
      if (inCode) {
        html.push(`<pre><code>${codeBuf.join("\n")}</code></pre>`);
        codeBuf = [];
        inCode = false;
      } else {
        closeList();
        inCode = true;
      }
      continue;
    }
    if (inCode) { codeBuf.push(line); continue; }

    const trimmed = line.trim();
    if (trimmed === "") { closeList(); continue; }
    if (trimmed === "---" || trimmed === "***") { closeList(); html.push("<hr />"); continue; }
    if (trimmed.startsWith("### ")) { closeList(); html.push(`<h3>${inline(trimmed.slice(4))}</h3>`); continue; }
    if (trimmed.startsWith("## ")) { closeList(); html.push(`<h2>${inline(trimmed.slice(3))}</h2>`); continue; }
    if (trimmed.startsWith("# ")) { closeList(); html.push(`<h2>${inline(trimmed.slice(2))}</h2>`); continue; }
    if (trimmed.startsWith("> ")) { closeList(); html.push(`<blockquote>${inline(trimmed.slice(2))}</blockquote>`); continue; }
    if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
      if (!inList) { html.push("<ul>"); inList = true; }
      html.push(`<li>${inline(trimmed.slice(2))}</li>`);
      continue;
    }
    closeList();
    html.push(`<p>${inline(trimmed)}</p>`);
  }
  if (inCode) html.push(`<pre><code>${codeBuf.join("\n")}</code></pre>`);
  closeList();
  return html.join("\n");
}

/** Truncate body for paywall preview: first N paragraphs / chars. */
export function previewBody(body: string, maxChars = 900): string {
  if (body.length <= maxChars) return body;
  const cut = body.slice(0, maxChars);
  const lastBreak = Math.max(cut.lastIndexOf("\n\n"), cut.lastIndexOf(". "));
  return (lastBreak > 200 ? cut.slice(0, lastBreak + 1) : cut).trimEnd();
}

export function readingMinutes(body: string): number {
  const words = body.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

export function slugify(input: string): string {
  return input.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
}
