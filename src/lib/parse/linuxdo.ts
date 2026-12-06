import { parseJinaMarkdown } from "./jina-markdown";
import type { ParsedItem } from "../types";

/**
 * Jina returns Markdown, not RSS XML. Each item looks like:
 * ### [title](https://linux.do/t/topic/<id>)
 * then a repeated link line, then an RFC822 date.
 * There is no body summary in this feed, so summary stays empty.
 */
export function parseLinuxDoMarkdown(markdown: string, now = Date.now()): ParsedItem[] {
  return parseJinaMarkdown(markdown, now, {
    marker: "linux.do/t/topic/",
    urlPattern: /^\]\((https?:\/\/linux\.do\/t\/topic\/\d+)\)/,
    notListMessage: "返回内容不是 LINUX DO 福利列表，可能被阻断",
  });
}
