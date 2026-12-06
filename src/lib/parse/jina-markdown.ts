import { MAX_FEED_ITEMS } from "../config";
import { publishTime } from "../publish-time";
import { cleanTitle, excerpt } from "../text";
import type { ParsedItem } from "../types";

const DATE_PATTERN =
  /\b(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun), \d{1,2} (?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d{4} \d{2}:\d{2}:\d{2} [+-]\d{4}\b/;

export type JinaMarkdownOptions = {
  /** Required substring proving the body is this source's list, not a block page. */
  marker: string;
  /** Item links must match; the first capture group is the item URL. */
  urlPattern: RegExp;
  /** Message when the body is not this source's list. */
  notListMessage: string;
  /** Extract the paragraph between the heading and the repeated link as the summary. */
  withSummary?: boolean;
  /**
   * Jina drops titles wrapped in RSS CDATA, emitting an empty `### [](url)` heading.
   * When set, fall back to a title derived from the item URL slug (lossy: prices and
   * punctuation do not survive) instead of dropping the item.
   */
  slugTitleFallback?: boolean;
};

/** Derive a readable title from a `/f/<id>-<slug>` item URL. Lossy by design. */
function titleFromSlug(url: string): string {
  try {
    const slug = new URL(url).pathname.split("/").pop() ?? "";
    return cleanTitle(slug.replace(/^\d+-/, "").replace(/-/g, " "));
  } catch {
    return "";
  }
}

/**
 * Jina Reader returns Markdown, not RSS XML. Each item looks like:
 * ### [title](<item url>)
 * then an optional description paragraph, a repeated link line, then an RFC822 date.
 */
export function parseJinaMarkdown(markdown: string, now: number, options: JinaMarkdownOptions): ParsedItem[] {
  if (!markdown.includes(options.marker)) {
    throw new Error(options.notListMessage);
  }
  const chunks = markdown.split(/^#{2,4} \[/m).slice(1, MAX_FEED_ITEMS + 1);
  const items: ParsedItem[] = [];
  for (const chunk of chunks) {
    const titleEnd = chunk.indexOf("](");
    if (titleEnd < 0) continue;
    const urlMatch = options.urlPattern.exec(chunk.slice(titleEnd));
    const dateMatch = DATE_PATTERN.exec(chunk);
    if (!urlMatch || !dateMatch) continue;
    let title = cleanTitle(chunk.slice(0, titleEnd));
    if (!title && options.slugTitleFallback) title = titleFromSlug(urlMatch[1]);
    if (!title) continue;
    let summary = "";
    if (options.withSummary) {
      const afterUrl = chunk.slice(titleEnd + urlMatch[0].length);
      const repeatAt = afterUrl.search(/\n\[https?:\/\/[^\]]+\]\(https?:\/\/[^)\s]+\)[ \t]*\n/);
      const dateAt = afterUrl.indexOf(dateMatch[0]);
      const end = [repeatAt, dateAt].filter((at) => at >= 0).reduce((min, at) => Math.min(min, at), afterUrl.length);
      summary = excerpt(afterUrl.slice(0, end));
    }
    items.push({
      url: urlMatch[1],
      title,
      summary,
      publishedAt: publishTime(dateMatch[0], now),
      expiresAt: null,
    });
  }
  if (items.length === 0) {
    throw new Error("未能从 Markdown 解析出条目");
  }
  return items;
}
