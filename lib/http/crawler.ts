/**
 * Programs that read pages and say so: search engines, link previews,
 * monitors. They are shown the page itself, never the desktop's shell, which
 * asks not to be indexed (lib/frame/phoneFrame.ts), and are no visitors
 * (lib/analytics/track.ts).
 */
const CRAWLER =
  // Cubot makes telephones.
  /(?<!cu)bot\b|crawl|spider|slurp|google-inspectiontool|googleother|facebookexternalhit|facebookcatalog|meta-externalagent|whatsapp\/|embedly|headlesschrome|lighthouse|yeti\/|daum\//i;

export function isCrawler(userAgent: string | null | undefined): boolean {
  return Boolean(userAgent && CRAWLER.test(userAgent));
}
