import { parseJinaMarkdown } from "./jina-markdown";
import type { ParsedItem } from "../types";

/**
 * Slickdeals is fetched through Jina Reader because slickdeals.net returns
 * HTTP 403 to the Altare egress IP. Jina returns Markdown, not RSS XML.
 * Each item looks like:
 * ### [title](https://slickdeals.net/f/<id>-...)
 * then a description paragraph, a repeated link line, then an RFC822 date.
 * Caveat: Jina drops RSS titles wrapped in CDATA, emitting an empty heading.
 * Those items keep their link and date, with the title restored from the URL
 * slug (lossy — prices and punctuation do not survive) instead of being dropped.
 */
export function parseSlickdealsMarkdown(markdown: string, now = Date.now()): ParsedItem[] {
  return parseJinaMarkdown(markdown, now, {
    marker: "slickdeals.net/f/",
    urlPattern: /^\]\((https?:\/\/slickdeals\.net\/f\/[^)\s]+)\)/,
    notListMessage: "返回内容不是 Slickdeals 热门列表，可能被阻断",
    withSummary: true,
    slugTitleFallback: true,
  });
}
