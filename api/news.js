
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
  "judo", "rugby", "modalidades", "sporting b",
  "equipa b", "sub-23", "sub-19", "sub-17",
  "feminino", "futebol feminino", "ex-sporting",
  "antigo jogador do sporting"
];

const SPORTING_TERMS = [
  "sporting", "sporting cp", "leões", "leoes",
  "alvalade", "alcochete", "rui silva",
  "kaique", "paulo fonseca", "luis suarez",
  "luís suárez", "ioannidis", "gyokeres",
  "trincão", "trincao", "pedro gonçalves",
  "pote", "nuno santos", "gonçalo inácio",
  "goncalo inacio", "morita", "hjulmand"
];

function clean(value = "") {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/gi, "$1")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#x([0-9a-f]+);/gi, (_, n) =>
      String.fromCodePoint(parseInt(n, 16))
    )
    .replace(/&#(\d+);/g, (_, n) =>
      String.fromCodePoint(Number(n))
    )
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function getTag(xml, name) {
  const escaped = name.replace(":", "\\:");
  const match = xml.match(
    new RegExp(
      `<${escaped}\\b[^>]*>([\\s\\S]*?)<\\/${escaped}>`,
      "i"
    )
  );

  return match ? clean(match[1]) : "";
}

function getAttribute(xml, name) {
  const match = xml.match(
    new RegExp(`${name}=["']([^"']+)["']`, "i")
  );

  return match ? clean(match[1]) : "";
}

function getImage(xml) {
  const patterns = [
    /<media:content\b[^>]*>/i,
    /<media:thumbnail\b[^>]*>/i,
    /<enclosure\b[^>]*>/i,
    /<img\b[^>]*>/i
  ];

  for (const pattern of patterns) {
    const match = xml.match(pattern);
    if (!match) continue;

    const url = getAttribute(
      match[0],
      match[0].startsWith("<img") ? "src" : "url"
    );

    if (url && /^https:\/\//i.test(url)) {
      return url;
    }
  }

  return "";
}

function isRelevant(item, dedicated) {
  const text = `${item.title} ${item.description}`.toLowerCase();

  if (EXCLUDED.some(word => text.includes(word))) {
    return false;
  }

  if (/\bsporting\s*b\b/i.test(text)) return false;
  if (/\bsub[- ]?(19|20|21|23)\b/i.test(text)) return false;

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

  const buffer = await response.arrayBuffer();
  const contentType = response.headers.get("content-type") || "";
  const charset = contentType.match(/charset=([^;]+)/i)?.[1]?.trim();

  let xml;

  try {
    xml = new TextDecoder(charset || "utf-8").decode(buffer);
  } catch {
    xml = new TextDecoder("utf-8").decode(buffer);
  }

  const blocks = xml.match(/<item\b[\s\S]*?<\/item>/gi) || [];

  return blocks.map(block => {
    const title = getTag(block, "title");
    const link = getTag(block, "link");
    const description =
      getTag(block, "description") ||
      getTag(block, "content:encoded") ||
      getTag(block, "summary");

    const date =
      getTag(block, "pubDate") ||
      getTag(block, "dc:date") ||
      getTag(block, "published");

    let publishedAt = null;

    if (date) {
      const parsed = new Date(date);
      if (!Number.isNaN(parsed.getTime())) {
        publishedAt = parsed.toISOString();
      }
    }

    return {
      title,
      link,
      description,
      image: getImage(block),
      source: feed.name,
      publishedAt
    };
  }).filter(item => {
    if (!item.title || !item.link) return false;

    try {
      const url = new URL(item.link);
      if (url.protocol !== "https:") return false;
    } catch {
      return false;
    }

    return isRelevant(item, feed.dedicated);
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
      if (!unique.has(key)) {
        unique.set(key, article);
      }
    }

    const news = [...unique.values()]
      .sort((a, b) =>
        new Date(b.publishedAt || 0) -
        new Date(a.publishedAt || 0)
      )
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
