import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { SOURCE_DEFS } from "../src/lib/source-defs";
import { resetCircuitsForTests } from "../src/lib/source-resilience";
import { jinaReaderUrl, loadSource } from "../src/lib/sources";
import { responseFor, slickdealsItem } from "./helpers";

const NOW = Date.parse("2026-12-06T12:00:00.000Z");
const RECENT = "Sun, 06 Dec 2026 09:51:16 +0000";

function slickdealsBody(): string {
  return (
    "Title: Slickdeals Frontpage RSS Feed\n\n" +
    "Markdown Content:\n" +
    slickdealsItem("SYNTHETIC Widget $1.50", 20476032, RECENT, "SYNTHETIC summary.")
  );
}

describe("jinaReaderUrl", () => {
  it("builds the reader URL with the feed URL encoded", () => {
    assert.equal(
      jinaReaderUrl("https://slickdeals.net/newsearch.php?firstonly=1&rss=1"),
      "https://r.jina.ai/https%3A%2F%2Fslickdeals.net%2Fnewsearch.php%3Ffirstonly%3D1%26rss%3D1",
    );
  });
});

describe("loadSource via Jina", () => {
  afterEach(() => {
    delete process.env.JINA_API_KEY;
    delete process.env.JINA_API_KEY_FILE;
  });

  it("routes slickdeals through Jina and sends the key when set", async () => {
    resetCircuitsForTests();
    process.env.JINA_API_KEY = "SYNTHETIC-KEY";
    const seen: { url: string; headers?: Record<string, string> }[] = [];
    const fetchImpl = async (input: string, init?: { headers?: Record<string, string> }) => {
      seen.push({ url: input, headers: init?.headers });
      return responseFor(slickdealsBody(), input);
    };
    const source = SOURCE_DEFS.find((item) => item.id === "slickdeals")!;
    const { items } = await loadSource(source, {
      fetchImpl,
      signal: new AbortController().signal,
      now: NOW,
    });
    assert.equal(seen.length, 1);
    assert.equal(seen[0]?.url, jinaReaderUrl(source.url));
    assert.equal(seen[0]?.headers?.Authorization, "Bearer SYNTHETIC-KEY");
    assert.equal(items.length, 1);
    assert.equal(items[0]?.title, "SYNTHETIC Widget $1.50");
    assert.equal(items[0]?.summary, "SYNTHETIC summary.");
  });

  it("still uses the Jina URL without an auth header when no key is set", async () => {
    resetCircuitsForTests();
    delete process.env.JINA_API_KEY;
    delete process.env.JINA_API_KEY_FILE;
    const seen: { url: string; headers?: Record<string, string> }[] = [];
    const fetchImpl = async (input: string, init?: { headers?: Record<string, string> }) => {
      seen.push({ url: input, headers: init?.headers });
      return responseFor(slickdealsBody(), input);
    };
    const source = SOURCE_DEFS.find((item) => item.id === "slickdeals")!;
    await loadSource(source, { fetchImpl, signal: new AbortController().signal, now: NOW });
    assert.equal(seen.length, 1);
    assert.equal(seen[0]?.url, jinaReaderUrl(source.url));
    assert.equal(seen[0]?.headers?.Authorization, undefined);
  });

  it("leaves other sources on the direct path", async () => {
    resetCircuitsForTests();
    process.env.JINA_API_KEY = "SYNTHETIC-KEY";
    const seen: string[] = [];
    const fetchImpl = async (input: string) => {
      seen.push(input);
      return responseFor(
        `<?xml version="1.0"?><rss version="2.0"><channel><title>synthetic</title>` +
          `<item><title>SYNTHETIC deal</title><link>https://www.ozbargain.com.au/node/1</link>` +
          `<pubDate>${RECENT}</pubDate></item></channel></rss>`,
        input,
      );
    };
    const source = SOURCE_DEFS.find((item) => item.id === "ozbargain")!;
    await loadSource(source, { fetchImpl, signal: new AbortController().signal, now: NOW });
    assert.deepEqual(seen, [source.url]);
  });
});
