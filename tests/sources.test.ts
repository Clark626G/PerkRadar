import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { SOURCE_DEFS, type SourceDef } from "../src/lib/source-defs";
import { resetCircuitsForTests } from "../src/lib/source-resilience";
import { jinaReaderUrl, loadSource } from "../src/lib/sources";
import { linuxdoItem, responseFor, rssFeed } from "./helpers";

const NOW = Date.parse("2026-12-06T12:00:00.000Z");
const RECENT = "Sun, 06 Dec 2026 09:51:16 +0000";

/** Synthetic LINUX DO source: still routed through Jina Reader (see AGENTS.md). */
const LINUXDO_SOURCE: SourceDef = {
  id: "linuxdo",
  name: "LINUX DO 福利羊毛",
  url: "https://linux.do/c/welfare/36.rss",
  allowedHosts: ["linux.do"],
  viaJina: true,
};

function linuxdoBody(): string {
  return (
    "Title: LINUX DO 福利\n\n" +
    "Markdown Content:\n" +
    linuxdoItem("SYNTHETIC 免费领取测试", 123456, RECENT)
  );
}

describe("jinaReaderUrl", () => {
  it("builds the reader URL with the feed URL encoded", () => {
    assert.equal(
      jinaReaderUrl("https://linux.do/c/welfare/36.rss"),
      "https://r.jina.ai/https%3A%2F%2Flinux.do%2Fc%2Fwelfare%2F36.rss",
    );
  });
});

describe("loadSource via Jina", () => {
  afterEach(() => {
    delete process.env.JINA_API_KEY;
    delete process.env.JINA_API_KEY_FILE;
  });

  it("routes a viaJina source through Jina and sends the key when set", async () => {
    resetCircuitsForTests();
    process.env.JINA_API_KEY = "SYNTHETIC-KEY";
    const seen: { url: string; headers?: Record<string, string> }[] = [];
    const fetchImpl = async (input: string, init?: { headers?: Record<string, string> }) => {
      seen.push({ url: input, headers: init?.headers });
      return responseFor(linuxdoBody(), input);
    };
    const { items } = await loadSource(LINUXDO_SOURCE, {
      fetchImpl,
      signal: new AbortController().signal,
      now: NOW,
    });
    assert.equal(seen.length, 1);
    assert.equal(seen[0]?.url, jinaReaderUrl(LINUXDO_SOURCE.url));
    assert.equal(seen[0]?.headers?.Authorization, "Bearer SYNTHETIC-KEY");
    assert.equal(items.length, 1);
    assert.equal(items[0]?.title, "SYNTHETIC 免费领取测试");
  });

  it("still uses the Jina URL without an auth header when no key is set", async () => {
    resetCircuitsForTests();
    delete process.env.JINA_API_KEY;
    delete process.env.JINA_API_KEY_FILE;
    const seen: { url: string; headers?: Record<string, string> }[] = [];
    const fetchImpl = async (input: string, init?: { headers?: Record<string, string> }) => {
      seen.push({ url: input, headers: init?.headers });
      return responseFor(linuxdoBody(), input);
    };
    await loadSource(LINUXDO_SOURCE, { fetchImpl, signal: new AbortController().signal, now: NOW });
    assert.equal(seen.length, 1);
    assert.equal(seen[0]?.url, jinaReaderUrl(LINUXDO_SOURCE.url));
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

describe("loadSource dealnews", () => {
  it("fetches DealNews directly and keeps the price in the title", async () => {
    resetCircuitsForTests();
    const seen: { url: string; headers?: Record<string, string> }[] = [];
    const fetchImpl = async (input: string, init?: { headers?: Record<string, string> }) => {
      seen.push({ url: input, headers: init?.headers });
      return responseFor(
        rssFeed([
          {
            title: "SYNTHETIC Widget for $8 + free shipping",
            link: "https://www.dealnews.com/synthetic-widget-for-8-free-shipping/12345678.html",
            pubDate: RECENT,
            description: "SYNTHETIC summary.",
          },
        ]),
        input,
      );
    };
    const source = SOURCE_DEFS.find((item) => item.id === "dealnews")!;
    assert.equal(source.url, "https://www.dealnews.com/?rss=1&sort=hotness");
    const { items } = await loadSource(source, {
      fetchImpl,
      signal: new AbortController().signal,
      now: NOW,
    });
    assert.deepEqual(
      seen.map((entry) => entry.url),
      [source.url],
    );
    assert.equal(seen[0]?.headers?.Authorization, undefined);
    assert.equal(items.length, 1);
    assert.equal(items[0]?.title, "SYNTHETIC Widget for $8 + free shipping");
    assert.equal(items[0]?.summary, "SYNTHETIC summary.");
  });
});
