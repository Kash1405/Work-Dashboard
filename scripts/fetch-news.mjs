// Builds public/news.json for the Overview's Tech & AI Briefing carousel.
// Runs in the GitHub Pages workflow (every couple of hours and on each deploy), where RSS feeds
// can be read without the browser's cross-origin limits, so the site needs no news API or key.
// Usage: node scripts/fetch-news.mjs [output path]
//
// Tuned for agentic AI, technology and tech consulting. Each feed has a home topic, but a story is
// moved to "Agentic AI" or "Consulting" when its text is clearly about that. Stories are ranked by
// where the feed's editors placed them and by how many outlets are running the same story, with a
// nudge for enterprise relevance. Consumer noise (deals, reviews, games, gadgets) is left out.

import { writeFile } from "node:fs/promises";

const gnews = (q) => `https://news.google.com/rss/search?q=${encodeURIComponent(`${q} when:3d`)}&hl=en-US&gl=US&ceid=US:en`;

// [topic, source, feed URL]. A source of "" means the feed names each story's outlet (Google News).
const FEEDS = [
  ["Agentic AI", "", gnews('"agentic AI" OR "AI agents" OR "AI agent"')],
  ["Agentic AI", "", gnews('"multi-agent" OR "agentic workflows" OR "Model Context Protocol" OR "coding agent"')],
  ["AI", "TechCrunch", "https://techcrunch.com/category/artificial-intelligence/feed/"],
  ["AI", "The Verge", "https://www.theverge.com/rss/ai-artificial-intelligence/index.xml"],
  ["AI", "VentureBeat", "https://venturebeat.com/category/ai/feed/"],
  ["AI", "MIT Technology Review", "https://www.technologyreview.com/topic/artificial-intelligence/feed"],
  ["AI", "Ars Technica", "https://arstechnica.com/ai/feed/"],
  ["AI", "The Guardian", "https://www.theguardian.com/technology/artificialintelligenceai/rss"],
  ["Technology", "BBC News", "https://feeds.bbci.co.uk/news/technology/rss.xml"],
  ["Technology", "The New York Times", "https://rss.nytimes.com/services/xml/rss/nyt/Technology.xml"],
  ["Technology", "The Guardian", "https://www.theguardian.com/uk/technology/rss"],
  ["Technology", "TechCrunch", "https://techcrunch.com/feed/"],
  ["Technology", "Ars Technica", "https://feeds.arstechnica.com/arstechnica/index"],
  ["Technology", "The Verge", "https://www.theverge.com/rss/index.xml"],
  ["Consulting", "", gnews("(Accenture OR Deloitte OR McKinsey OR BCG OR Capgemini OR KPMG OR PwC OR EY OR Infosys OR Cognizant) AI")],
  ["Consulting", "", gnews('"consulting" ("generative AI" OR "agentic" OR "AI transformation")')],
  ["Consulting", "", gnews("Accenture")],
];

// How many stories each topic gets (about 22 in all).
const SLOTS = { "Agentic AI": 7, AI: 5, Technology: 5, Consulting: 5 };
// Only a feed's first stories are the ones its editors are leading with.
const DEPTH = 15;
const MAX_AGE_H = 72;

// Clear signals that a story is about AI agents, or about the consulting / IT services industry.
const AGENTIC = /\bagentic\b|\bAI agents?\b|\bmulti-agent\b|\bagent(?:s)? (?:that|which|can|will)\b|\bcoding agents?\b|\bcomputer[- ]use\b|\bModel Context Protocol\b|\bMCP\b|\bagent (?:platform|framework|builder|workflow)s?\b|\bautonomous agents?\b/i;
const CONSULTING = /\b(?:Accenture|Deloitte|McKinsey|Boston Consulting|BCG|KPMG|PwC|PricewaterhouseCoopers|Ernst & Young|Capgemini|Infosys|Wipro|Cognizant|Tata Consultancy|TCS|IBM Consulting|Bain & Company|HCLTech|Genpact|consultanc(?:y|ies)|consulting firms?|systems? integrators?|IT services)\b/i;
// Topics that suggest a story matters to enterprise and consulting work.
const ENTERPRISE = /\b(?:enterprise|business(?:es)?|clients?|cloud|data cent(?:er|re)s?|LLMs?|models?|OpenAI|Anthropic|Claude|Gemini|Google|Microsoft|Nvidia|AWS|Amazon|Meta|Salesforce|ServiceNow|SAP|Oracle|regulat\w*|EU AI Act|security|cyber\w*|chips?|semiconductors?|workforce|jobs|productivity|adoption|deal|acquisition|funding|revenue|earnings)\b/gi;

// Google News searches reach every site, so only stories from established tech, business and
// consulting outlets are kept from them (matched against the outlet name Google gives).
const TRUSTED = /^(?:Reuters|Bloomberg|The Wall Street Journal|WSJ|Financial Times|FT|CNBC|Forbes|Fortune|Business Insider|Axios|The Information|Semafor|The New York Times|The Washington Post|The Guardian|BBC|AP News|Associated Press|The Economist|Harvard Business Review|MIT Technology Review|MIT Sloan Management Review|TechCrunch|The Verge|WIRED|Wired|Ars Technica|VentureBeat|ZDNET|ZDNet|InfoWorld|CIO|CIO Dive|Computerworld|Computer Weekly|ComputerWeekly|SiliconANGLE|The Register|TechRadar Pro|IEEE Spectrum|The New Stack|InfoQ|Diginomica|Constellation Research|Fast Company|Quartz|Engadget|GeekWire|Protocol|Tech Monitor|TechTarget|SDxCentral|Network World|CRN|Channel Futures|Consultancy\.uk|Consultancy\.eu|Consulting\.us|Management Consulted|McKinsey & Company|Deloitte|Accenture|Accenture Newsroom|EY|PwC|KPMG|BCG|Boston Consulting Group|Capgemini|Bain & Company|Gartner|IDC|Forrester|IBM|IBM Newsroom|Microsoft|Google|Google Cloud|AWS|Amazon Web Services|OpenAI|Anthropic|NVIDIA|Nvidia Blog|Salesforce|ServiceNow|SAP News Center|The Economic Times|Economic Times|ETCIO|ETCIO\.com|Mint|Livemint|Business Standard|Moneycontrol|The Hindu BusinessLine|Hindustan Times|Times of India|Nikkei Asia|South China Morning Post|Barron's|MarketWatch|Investopedia|Yahoo Tech)$/i;
const TECHY = /\b(?:AI|artificial intelligence|agentic|agents?|generative|GenAI|LLMs?|models?|tech\w*|digital|cloud|data|cyber\w*|security|quantum|automation|software|platform|chips?|semiconductors?|robot\w*)\b/i;

// Soft or small pieces: live blogs, video, audio, opinion, galleries, quizzes, reviews, lifestyle,
// and consumer shopping or entertainment coverage.
const SOFT_URL = /\/(?:videos?|live|av|audio|sounds|programmes|podcasts?|commentisfree|opinion|crosswords|lifeandstyle|style|food|travel|fashion|well|gallery|picture|in-pictures|interactive|newsletters?|deals?|reviews?|gift-guide|games?|gaming|entertainment|tv|film|streaming)\//i;
const SOFT_HEADLINE = /^(?:watch|listen|quiz|video|in pictures|pictures|photos|live|opinion|letters?|review|podcast|the week in|what to watch|today in|morning|evening)\b|[–—-]\s*live$|\b(?:as it happened|live updates|quiz|crossword|newsletter|recipe|horoscope|puzzle|q&a)\b|\b\d+ (?:tips|ways|things|reasons|questions)\b|\b(?:stock price|share price|price target|quote & history|shares (?:rise|fall|jump|slide|drop)|stock (?:rises|falls|jumps|slides|drops)|buy rating|sell rating|percent off|review|deals?|black friday|cyber monday|prime day|gift guide|gifts?|coupon|discount|on sale|price drop|lowest price|% off|\$\d+ off|best [\w\s]+ (?:to buy|for 20\d\d|of 20\d\d)|hands-on|trailer|episode|season \d|Netflix|PlayStation|Xbox|Nintendo|Switch 2|Steam Deck|iPhone case|smartwatch|earbuds|headphones|robot vacuum|Grand Theft Auto|GTA VI|Fortnite)\b/i;

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", hellip: "…", mdash: "—", ndash: "–", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“" };
const decode = (s) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) =>
    e[0] === "#" ? String.fromCodePoint(e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : ENTITIES[e.toLowerCase()] ?? m,
  );
const cdata = (s = "") => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1");
// Feeds escape their HTML, so decode once to reveal the tags, strip them, then decode what is left.
const text = (s = "") => decode(decode(cdata(s)).replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
const raw = (xml, name) => new RegExp(`<${name}\\b[^>]*>([\\s\\S]*?)</${name}>`, "i").exec(xml)?.[1] ?? "";
const tag = (xml, name) => text(raw(xml, name));

function image(xml) {
  const urls = [...xml.matchAll(/<(?:media:content|media:thumbnail|enclosure)\b([^>]*)>/gi)]
    .map(([, attrs]) => ({ url: /url="([^"]+)"/.exec(attrs)?.[1], width: Number(/width="(\d+)"/.exec(attrs)?.[1] ?? 0), type: /type="([^"]+)"/.exec(attrs)?.[1] ?? "image" }))
    .filter((m) => m.url && m.type.startsWith("image"));
  urls.sort((a, b) => b.width - a.width);
  let url = urls[0]?.url ? decode(urls[0].url) : "";
  // Otherwise the first picture in the story's HTML (The Verge, TechCrunch, VentureBeat).
  if (!url) url = decode(/<img[^>]+src=["']([^"']+)["']/i.exec(decode(cdata(raw(xml, "content") || raw(xml, "content:encoded") || raw(xml, "description"))))?.[1] ?? "");
  if (!/^https:\/\//.test(url)) return "";
  // BBC thumbnails come at 240px; their image service serves the same picture larger.
  return url.replace(/ichef\.bbci\.co\.uk\/(?:news|ace\/standard)\/\d+\//, "ichef.bbci.co.uk/news/640/");
}

const clip = (s, max) => (s.length > max ? `${s.slice(0, s.lastIndexOf(" ", max)).replace(/[,;:.\s]+$/, "")}…` : s);

// The words that say what a story is about, for spotting the same story at different outlets.
const STOP = new Set(
  "about above after again against also amid among another around back been before being below between both but came come could days does down during each even every first from have here into just last like made make many more most much must need news next only other over people said says should since some still such take than that their them then there these they this those three through told under until very want week were what when where which while will with would year years your know second third four five report reports using uses used launch launches new".split(" "),
);
const words = (s) =>
  new Set(
    s
      .toLowerCase()
      .replace(/[’']s\b/g, "")
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length >= 4 && !STOP.has(w))
      .map((w) => (w.length > 5 ? w.replace(/(?:ing|ed|es|s)$/, "") : w)),
  );
const shared = (a, b) => [...a].filter((w) => b.has(w)).length;
// Same story if the headlines share a key word and the headline + summary share a few.
const sameStory = (a, b) => shared(a.titleWords, b.titleWords) >= 2 || (shared(a.titleWords, b.titleWords) >= 1 && shared(a.allWords, b.allWords) >= 4);

async function read([topic, feedSource, url], feed) {
  const response = await fetch(url, { headers: { "User-Agent": "Work-Dashboard news builder (+https://github.com/Kash1405)" }, signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error(`${response.status}`);
  const xml = await response.text();
  const now = Date.now();
  // RSS uses <item>, Atom (The Verge) uses <entry>.
  const entries = [...xml.matchAll(/<(item|entry)\b[\s\S]*?<\/\1>/gi)].map(([entry]) => entry);
  return entries
    .map((entry) => {
      const published = new Date(tag(entry, "pubDate") || tag(entry, "published") || tag(entry, "updated") || tag(entry, "dc:date"));
      const named = tag(entry, "source");
      let headline = tag(entry, "title");
      // Google News appends " - Outlet" to every headline.
      if (named && headline.endsWith(` - ${named}`)) headline = headline.slice(0, -named.length - 3).trim();
      let summary = tag(entry, "description") || tag(entry, "summary") || tag(entry, "content");
      if (!feedSource || summary.startsWith(headline.slice(0, 40))) summary = ""; // Google News "summaries" just repeat the headline
      const link = tag(entry, "link") || /<link\b[^>]*rel="alternate"[^>]*href="([^"]+)"/.exec(entry)?.[1] || /<link\b[^>]*href="([^"]+)"/.exec(entry)?.[1] || "";
      return {
        topic,
        source: feedSource || named || "Google News",
        headline,
        summary: clip(summary, 260),
        url: decode(link),
        image: image(entry),
        published: Number.isNaN(published.getTime()) ? "" : published.toISOString(),
      };
    })
    .filter((i) => i.headline && /^https?:\/\//.test(i.url))
    .slice(0, DEPTH)
    .map((i, rank) => ({ ...i, rank, feed }))
    .filter((i) => !SOFT_URL.test(i.url) && !SOFT_HEADLINE.test(i.headline))
    .filter((i) => !i.published || now - Date.parse(i.published) < MAX_AGE_H * 3600 * 1000);
}

const results = await Promise.allSettled(FEEDS.map((feed, i) => read(feed, i)));
const pool = [];
results.forEach((result, i) => {
  if (result.status === "rejected") console.warn(`Skipped ${FEEDS[i][1] || "Google News"} ${FEEDS[i][0]}: ${result.reason?.message ?? result.reason}`);
  else pool.push(...result.value);
});

for (const item of pool) {
  const body = `${item.headline} ${item.summary}`;
  // Move a story to the topic it is really about. Agentic AI wins over Consulting.
  if (item.topic !== "Agentic AI" && AGENTIC.test(body)) item.topic = "Agentic AI";
  else if (item.topic !== "Consulting" && item.topic !== "Agentic AI" && CONSULTING.test(body)) item.topic = "Consulting";
  item.titleWords = words(item.headline);
  item.allWords = words(body);
  item.enterprise = new Set((body.match(ENTERPRISE) ?? []).map((w) => w.toLowerCase())).size;
}
const kept = pool.filter((item) => {
  const body = `${item.headline} ${item.summary}`;
  if (FEEDS[item.feed][1] === "" && !TRUSTED.test(item.source.trim())) return false; // unknown outlet from a Google News search
  if (item.topic === "Agentic AI" && !AGENTIC.test(body)) return false; // only mentions agents in passing
  if (item.topic === "Consulting" && !TECHY.test(body)) return false; // consulting, but not about technology
  return true;
});

// Score: lead stories score highest, each other outlet carrying the story adds to it,
// and enterprise relevance nudges it up.
for (const item of kept) {
  const outlets = new Set(kept.filter((other) => other.feed !== item.feed && sameStory(item, other)).map((other) => other.source));
  outlets.delete(item.source);
  item.coverage = outlets.size + 1;
  item.score = 10 / (item.rank + 2) + 2.5 * Math.min(outlets.size, 4) + 0.6 * Math.min(item.enterprise, 4) + (item.image ? 0.4 : 0);
}

// Fill each topic's slots with its best stories, never the same story twice.
const picked = [];
const ranked = [...kept].sort((a, b) => b.score - a.score);
for (const [topic, slots] of Object.entries(SLOTS)) {
  for (const item of ranked) {
    if (picked.filter((p) => p.topic === topic).length === slots) break;
    if (item.topic !== topic || picked.some((p) => p.url === item.url || p.headline.toLowerCase() === item.headline.toLowerCase() || sameStory(p, item))) continue;
    picked.push(item);
  }
}

if (picked.length < 5) {
  console.error(`Only ${picked.length} stories fetched; keeping the previous news.`);
  process.exit(1);
}
const items = picked
  .sort((a, b) => b.score - a.score)
  .map(({ topic, source, headline, summary, url, image, published, coverage }) => ({ topic, source, headline, summary, url, image, published, coverage }));
const out = process.argv[2] ?? "public/news.json";
await writeFile(out, JSON.stringify({ generatedAt: new Date().toISOString(), items }, null, 1));
console.log(`Wrote ${items.length} stories across ${new Set(items.map((i) => i.topic)).size} topics to ${out}`);
