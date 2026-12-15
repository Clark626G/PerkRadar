export type SourceDef = {
  id: string;
  name: string;
  url: string;
  /** Item links must stay on the source's own domain: feed content is untrusted input. */
  allowedHosts: string[];
  /** Fetch through Jina Reader (r.jina.ai) instead of directly; the feed comes back as Markdown. */
  viaJina?: boolean;
};

/**
 * Fixed sources. Callers cannot substitute URLs.
 * V2EX must be the plural `promotions.xml`. `promotion.xml` returns an empty feed.
 * 52pojie RSS is GBK-encoded; http.ts sniffs the XML declaration and decodes it.
 * 异次元 is requested at the URL that 301-redirects; the client follows it.
 * DealNews is a plain RSS 2.0 feed, hotness-sorted frontpage; titles carry prices/discounts.
 * It replaced Slickdeals (2026-12-06): Slickdeals returns HTTP 403 to the Altare egress IP,
 * and its Jina Reader fallback drops CDATA-wrapped titles, which guts a deals feed.
 */
export const SOURCE_DEFS: SourceDef[] = [
  {
    id: "wuaipojie",
    name: "吾爱破解精品软件",
    url: `http://164.152.123.70:26012/relay/wuaipojie?k=${process.env.RELAY_TOKEN ?? ""}`,
    allowedHosts: ["52pojie.cn"],
  },
  {
    id: "ozbargain",
    name: "OzBargain澳洲优惠",
    url: "https://www.ozbargain.com.au/deals/feed",
    allowedHosts: ["ozbargain.com.au"],
  },
  {
    id: "dealnews",
    name: "DealNews美国热门",
    url: "https://www.dealnews.com/?rss=1&sort=hotness",
    allowedHosts: ["dealnews.com"],
  },
  {
    id: "v2ex",
    name: "V2EX推广",
    url: "https://www.v2ex.com/feed/promotions.xml",
    allowedHosts: ["v2ex.com"],
  },
  {
    id: "epic",
    name: "Epic",
    url: "https://store-site-backend-static.ak.epicgames.com/freeGamesPromotions?locale=zh-CN&country=CN&allowCountries=CN",
    allowedHosts: ["store.epicgames.com"],
  },
  {
    id: "nodeseek",
    name: "NodeSeek",
    url: "https://rss.nodeseek.com/",
    allowedHosts: ["nodeseek.com"],
  },
  {
    id: "appinn",
    name: "小众软件",
    url: "https://www.appinn.com/feed/",
    allowedHosts: ["appinn.com"],
  },
  {
    id: "ghxi",
    name: "果核剥壳",
    url: `http://164.152.123.70:26012/relay/ghxi?k=${process.env.RELAY_TOKEN ?? ""}`,
    allowedHosts: ["ghxi.com"],
  },
  {
    id: "iplaysoft",
    name: "异次元软件世界",
    url: "https://www.iplaysoft.com/feed",
    allowedHosts: ["iplaysoft.com"],
  },
];

export function sourceName(id: string): string {
  return SOURCE_DEFS.find((source) => source.id === id)?.name ?? id;
}
