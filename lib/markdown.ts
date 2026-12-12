import { Marked } from "marked";

/**
 * Markdown for CMS bodies (blog posts, products, campaigns).
 *
 * Raw HTML in the source is shown as text, never rendered, and links/images
 * may only use http(s), mailto, tel or relative URLs. So even a compromised
 * editor account cannot plant scripts that run in an admin's browser.
 */
const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const SAFE_URL = /^(https?:|mailto:|tel:|\/|#|\.\.?\/)/i;
function safeUrl(href: string | null | undefined): string {
  const h = (href ?? "").trim();
  // Collapse control chars / whitespace browsers ignore inside a scheme ("java\tscript:").
  const probe = h.replace(/[\u0000- ]/g, "");
  if (!probe) return "#";
  if (/^[a-z][a-z0-9+.-]*:/i.test(probe) && !SAFE_URL.test(probe)) return "#";
  return h;
}

const md = new Marked({ gfm: true, breaks: true });
md.use({
  renderer: {
    html({ text }) {
      return escapeHtml(text);
    },
    link({ href, title, tokens }) {
      const inner = this.parser.parseInline(tokens);
      const u = safeUrl(href);
      const external = /^https?:/i.test(u);
      const t = title ? ` title="${escapeHtml(title)}"` : "";
      const rel = external ? ` target="_blank" rel="noopener noreferrer"` : "";
      return `<a href="${escapeHtml(u)}"${t}${rel}>${inner}</a>`;
    },
    image({ href, title, text }) {
      const u = safeUrl(href);
      const t = title ? ` title="${escapeHtml(title)}"` : "";
      return `<img src="${escapeHtml(u)}" alt="${escapeHtml(text)}"${t} loading="lazy" />`;
    },
  },
});

export function renderMarkdown(src: string | null | undefined): string {
  if (!src) return "";
  return md.parse(src, { async: false }) as string;
}
