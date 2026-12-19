
const API_URL = "https://api.football-data.org/v4";

const COMPETITIONS = {
  PPL: "Primeira Liga",
  CL: "Liga dos Campeões"
};

const SPORTING_ID = 56761;

// Cache em memória para reduzir pedidos à API.
const apiCache = new Map();

const CACHE_TIMES = {
  matches: 5 * 60 * 1000,
  standings: 30 * 60 * 1000,
  stale: 24 * 60 * 60 * 1000
};

function isSporting(team) {
  const name = (team?.name || "").trim().toLowerCase();
  const shortName = (team?.shortName || "").trim().toLowerCase();

  return (
    name === "sporting clube de portugal" ||
    name === "sporting cp" ||
    shortName === "sporting cp"
  );
}

function normalizeTeam(team) {
  return {
    id: isSporting(team) ? SPORTING_ID : team?.id,
    name: team?.name || team?.shortName || "Equipa",
    crest: team?.crest || null
  };
}

function normalizeMatch(match) {
  let status = "notstarted";

  if (match.status === "FINISHED") {
    status = "finished";
  } else if (
    ["LIVE", "IN_PLAY", "PAUSED"].includes(match.status)
  ) {
    status = "inprogress";
  } else if (
    ["POSTPONED", "CANCELLED", "SUSPENDED"].includes(match.status)
  ) {
    status = match.status.toLowerCase();
  }

  return {
    id: match.id,
    sport: "football",
    home: normalizeTeam(match.homeTeam),
    away: normalizeTeam(match.awayTeam),
    startTime: match.utcDate,
    league: {
      name: match.competition?.name || "Competição"
    },
    status: {
      type: status
    },
    homeScore: {
      current: match.score?.fullTime?.home ?? null
    },
    awayScore: {
      current: match.score?.fullTime?.away ?? null
    }
  };
}

function normalizeStanding(row, index) {
  return {
    position: row.position || index + 1,
    team: normalizeTeam(row.team),
    played: row.playedGames ?? 0,
    wins: row.won ?? 0,
    draws: row.draw ?? 0,
    losses: row.lost ?? 0,
    scoresFor: row.goalsFor ?? 0,
    scoresAgainst: row.goalsAgainst ?? 0,
    points: row.points ?? 0
  };
}

async function apiRequest(path, cacheTime = CACHE_TIMES.matches) {
  const now = Date.now();
  const cached = apiCache.get(path);

  // Se os dados ainda estiverem dentro do prazo, não chamar a API.
  if (cached && now - cached.time < cacheTime) {
    return cached.data;
  }

  // Evitar chamadas simultâneas iguais.
  if (cached?.pending) {
    return cached.pending;
  }

  const request = (async () => {
    try {
      const response = await fetch(`${API_URL}${path}`, {
        headers: {
          "X-Auth-Token": process.env.FOOTBALL_DATA_API_KEY
        }
      });

      const text = await response.text();

      let result;

      try {
        result = text ? JSON.parse(text) : {};
      } catch {
        result = {};
      }

      if (!response.ok) {
        const error = new Error(
          result.message ||
          (response.status === 429
            ? "Limite de pedidos da football-data.org atingido."
            : `Erro da API (${response.status})`)
        );

        error.status = response.status;
        throw error;
      }

      apiCache.set(path, {
        data: result,
        time: Date.now()
      });

      return result;

    } catch (error) {
      // Se a API falhar, aproveitar dados anteriores até 24 horas.
      const previous = apiCache.get(path);

      if (
        previous?.data &&
        Date.now() - previous.time < CACHE_TIMES.stale
      ) {
        console.warn(
          "A usar dados em cache devido a falha da football-data.org:",
          error.message
        );

        return previous.data;
      }

      throw error;
    }
  })();

  apiCache.set(path, {
    ...cached,
    pending: request
  });

  try {
    return await request;
  } finally {
    const current = apiCache.get(path);

    if (current?.pending === request) {
      if (current.data) {
        delete current.pending;
      } else {
        apiCache.delete(path);
      }
    }
  }
}

function dateString(date) {
  return date.toISOString().slice(0, 10);
}

async function getFixtures(type) {
  const today = new Date();
  const from = new Date(today);
  const to = new Date(today);

  if (type === "recent") {
    from.setDate(from.getDate() - 180);
  } else {
    to.setDate(to.getDate() + 180);
  }

  const dateFrom = dateString(from);
  const dateTo = dateString(to);

  const competitions = await Promise.all(
    Object.keys(COMPETITIONS).map(async code => {
      const result = await apiRequest(
        `/competitions/${code}/matches?dateFrom=${dateFrom}&dateTo=${dateTo}`,
        CACHE_TIMES.matches
      );

      return result.matches || [];
    })
  );

  const matches = competitions
    .flat()
    .filter(match =>
      isSporting(match.homeTeam) || isSporting(match.awayTeam)
    )
    .map(normalizeMatch);

  matches.sort((a, b) =>
    new Date(a.startTime) - new Date(b.startTime)
  );

  if (type === "recent") {
    matches.reverse();
  }

  return matches;
}

async function getStandings(code) {
  const result = await apiRequest(
    `/competitions/${code}/standings`,
    CACHE_TIMES.standings
  );

  const tables = result.standings || [];

  return tables.flatMap(table =>
    (table.table || []).map(normalizeStanding)
  );
}

module.exports = async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({
      error: "Método não permitido."
    });
  }

  if (!process.env.FOOTBALL_DATA_API_KEY) {
    return res.status(500).json({
      error: "A chave da football-data.org não está configurada."
    });
  }

  try {
    const { action, type } = req.query;

    if (action === "live") {
      res.setHeader("Cache-Control", "s-maxage=60, stale-while-revalidate=300");

      const matches = await getFixtures("upcoming");
      const data = matches.filter(m => m.status.type === "inprogress");

      return res.status(200).json({ data });
    }

    if (action === "fixtures") {
      res.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=600");

      const data = await getFixtures(type);
      return res.status(200).json({ data });
    }

    if (action === "standings") {
      res.setHeader("Cache-Control", "s-maxage=1800, stale-while-revalidate=3600");

      const data = await getStandings("PPL");
      return res.status(200).json({ data });
    }

    if (action === "champions") {
      res.setHeader("Cache-Control", "s-maxage=1800, stale-while-revalidate=3600");

      const data = await getStandings("CL");
      return res.status(200).json({ data });
    }

    return res.status(400).json({
      error: "Ação não reconhecida."
    });

  } catch (error) {
    console.error("Erro football-data.org:", error);

    const status = error.status === 429 ? 429 : 500;

    return res.status(status).json({
      error: error.message || "Não foi possível carregar os dados."
    });
  }
};
