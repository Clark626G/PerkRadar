import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseSlickdealsMarkdown } from "../src/lib/parse/slickdeals";
import { slickdealsItem } from "./helpers";

const NOW = Date.parse("2026-12-06T12:00:00.000Z");

describe("slickdeals Jina markdown", () => {
  it("parses title, deal link, summary, and RFC822 date from Jina markdown", () => {
    const markdown =
      "Title: Slickdeals Frontpage RSS Feed\n\n" +
      "URL Source: https://slickdeals.net/newsearch.php?firstonly=1&rss=1\n\n" +
      "Markdown Content:\n" +
      slickdealsItem(
        "SYNTHETIC Widget $1.50",
        20476032,
        "Sun, 06 Dec 2026 09:51:16 +0000",
        "SYNTHETIC store has the widget on sale for $1.50.",
      ) +
      slickdealsItem("SYNTHETIC Game (PC) $2.00", 20474307, "Sun, 06 Dec 2026 08:00:00 +0000");
    const items = parseSlickdealsMarkdown(markdown, NOW);
    assert.equal(items.length, 2);
    assert.equal(items[0]?.title, "SYNTHETIC Widget $1.50");
    assert.equal(items[0]?.url, "https://slickdeals.net/f/20476032-synthetic-deal");
    assert.equal(items[0]?.summary, "SYNTHETIC store has the widget on sale for $1.50.");
    assert.equal(items[0]?.publishedAt, Date.parse("Sun, 06 Dec 2026 09:51:16 +0000"));
    assert.equal(items[0]?.expiresAt, null);
    assert.equal(items[1]?.summary, "");
  });

  it("derives a title from the URL slug when Jina drops a CDATA title", () => {
    const markdown =
      "Title: Slickdeals Frontpage RSS Feed\n\nMarkdown Content:\n" +
      "### [](https://slickdeals.net/f/20484567-18-count-mars-m-m-s-snickers-twix-full-size-chocolate-candy-variety-box-18-w-s-s-free-shipping-w-prime-or-on-35?utm_source=rss&utm_content=fp&utm_medium=RSS2)\n\n" +
      "[https://slickdeals.net/f/20484567-18-count-mars-m-m-s-snickers-twix-full-size-chocolate-candy-variety-box-18-w-s-s-free-shipping-w-prime-or-on-35?utm_source=rss&utm_content=fp&utm_medium=RSS2](https://slickdeals.net/f/20484567-18-count-mars-m-m-s-snickers-twix-full-size-chocolate-candy-variety-box-18-w-s-s-free-shipping-w-prime-or-on-35?utm_source=rss&utm_content=fp&utm_medium=RSS2)  \n" +
      "Sun, 06 Dec 2026 09:51:16 +0000\n";
    const [item] = parseSlickdealsMarkdown(markdown, NOW);
    assert.equal(
      item?.title,
      "18 count mars m m s snickers twix full size chocolate candy variety box 18 w s s free shipping w prime or on 35",
    );
    assert.equal(
      item?.url,
      "https://slickdeals.net/f/20484567-18-count-mars-m-m-s-snickers-twix-full-size-chocolate-candy-variety-box-18-w-s-s-free-shipping-w-prime-or-on-35?utm_source=rss&utm_content=fp&utm_medium=RSS2",
    );
    assert.equal(item?.publishedAt, Date.parse("Sun, 06 Dec 2026 09:51:16 +0000"));
  });

  it("fails honestly when the body is not the deals list", () => {
    assert.throws(() => parseSlickdealsMarkdown("SYNTHETIC challenge page"), /阻断|解析/);
  });

  it("fails honestly when Jina returns an error payload", () => {
    assert.throws(
      () => parseSlickdealsMarkdown(JSON.stringify({ code: 429, message: "RateLimitTriggeredError" })),
      /阻断|解析/,
    );
  });
});
