/**
 * Serialise structured data for a <script type="application/ld+json"> tag.
 * Escapes "<" so text from the CMS (e.g. "</script>") can never close the tag.
 */
export function jsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
