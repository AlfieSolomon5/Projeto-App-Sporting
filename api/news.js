
const FEEDS = [
  {
    name: "Dia de Jogo",
    url: "https://diadejogo.pt/rss/sporting.xml",
    dedicated: true
  },
  {
    name: "A Bola",
    url: "https://www.abola.pt/rss-articles.xml"
  },
  {
    name: "Record",
    url: "https://www.record.pt/rss/"
  }
];

const EXCLUDED = [
  "futsal", "andebol", "basquetebol", "voleibol",
  "hóquei", "hoquei", "atletismo", "natação",
  "judo", "rugby", "modalidades"
];

const SPORTING_TERMS = [
  "sporting", "sporting cp", "leões", "leoes",
  "alvalade", "alcochete", "rui borges",
  "paulo fonseca", "equipa leonina"
];

function decode(value = "") {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

function tag(xml, name) {
  const match = xml.match(
    new RegExp(`<${name}\\b[^>]*>([\\s\\S]*?)<\\/${name}>`, "i")
  );
  return match ? decode(match[1]) : "";
}

function attribute(xml, name) {
  const match = xml.match(
    new RegExp(`${name}=["']([^"']+)["']`, "i")
  );
  return match ? match[1] : "";
}

function extractImage(xml) {
  const media = xml.match(/<media:content\b[^>]*>/i);
  if (media) {
    const url = attribute(media[0], "url");
    if (url) return url;
  }

  const thumb = xml.match(/<media:thumbnail\b[^>]*>/i);
  if (thumb) {
    const url = attribute(thumb[0], "url");
    if (url) return url;
  }

  const enclosure = xml.match(/<enclosure\b[^>]*>/i);
  if (enclosure) {
    const url = attribute(enclosure[0], "url");
    if (url) return url;
  }

  const image = xml.match(/<img\b[^>]*>/i);
  if (image) {
    const src = attribute(image[0], "src");
    if (src) return src;
  }

  return "";
}

function isSportingFootball(item, dedicated) {
  const text = `${item.title} ${item.description}`.toLowerCase();

  if (EXCLUDED.some(word => text.includes(word))) {
    return false;
  }

  if (dedicated) return true;

  return SPORTING_TERMS.some(word => text.includes(word));
}

async function readFeed(feed) {
  const response = await fetch(feed.url, {
    headers: {
      "User-Agent": "SportingCPApp/1.0"
    },
    signal: AbortSignal.timeout(10000)
  });

  if (!response.ok) {
    throw new Error(`${feed.name}: HTTP ${response.status}`);
  }

  const xml = await response.text();
  const blocks = xml.match(/<item\b[\s\S]*?<\/item>/gi) || [];

  return blocks.map(block => {
    const title = tag(block, "title");
    const link = tag(block, "link") ||
      attribute(block.match(/<link\b[^>]*>/i)?.[0] || "", "href");

    const description =
      tag(block, "description") ||
      tag(block, "content:encoded") ||
      tag(block, "summary");

    const date =
      tag(block, "pubDate") ||
      tag(block, "dc:date") ||
      tag(block, "published");

    return {
      title,
      link,
      description,
      image: extractImage(block),
      source: feed.name,
      publishedAt: date ? new Date(date).toISOString() : null
    };
  }).filter(item => {
    if (!item.title || !item.link) return false;

    try {
      const url = new URL(item.link);
      if (url.protocol !== "https:") return false;
    } catch {
      return false;
    }

    return isSportingFootball(item, feed.dedicated);
  });
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=600");

  if (req.method !== "GET") {
    return res.status(405).json({
      error: "Método não permitido."
    });
  }

  try {
    const results = await Promise.allSettled(
      FEEDS.map(readFeed)
    );

    const articles = results
      .filter(result => result.status === "fulfilled")
      .flatMap(result => result.value);

    const unique = new Map();

    for (const article of articles) {
      const key = article.link.replace(/\/$/, "");
      if (!unique.has(key)) unique.set(key, article);
    }

    const news = [...unique.values()]
      .sort((a, b) => {
        return new Date(b.publishedAt || 0) -
          new Date(a.publishedAt || 0);
      })
      .slice(0, 40);

    return res.status(200).json({
      success: true,
      updatedAt: new Date().toISOString(),
      total: news.length,
      news
    });

  } catch (error) {
    console.error("Erro nas notícias:", error);

    return res.status(500).json({
      success: false,
      error: "Não foi possível carregar as notícias."
    });
  }
};
