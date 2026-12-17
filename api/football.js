
const API_URL = "https://api.football-data.org/v4";

const COMPETITIONS = {
  PPL: "Primeira Liga",
  CL: "Liga dos Campeões"
};

const SPORTING_ID = 56761;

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

async function apiRequest(path) {
  const response = await fetch(`${API_URL}${path}`, {
    headers: {
      "X-Auth-Token": process.env.FOOTBALL_DATA_API_KEY
    }
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(
      result.message || `Erro da API (${response.status})`
    );
  }

  return result;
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
        `/competitions/${code}/matches?dateFrom=${dateFrom}&dateTo=${dateTo}`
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
    `/competitions/${code}/standings`
  );

  const tables = result.standings || [];

  return tables.flatMap(table =>
    (table.table || []).map(normalizeStanding)
  );
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=600");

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
      res.setHeader("Cache-Control", "s-maxage=60");
      const matches = await getFixtures("upcoming");
      const data = matches.filter(m => m.status.type === "inprogress");
      return res.status(200).json({ data });
    }

    if (action === "fixtures") {
      const data = await getFixtures(type);
      return res.status(200).json({ data });
    }

    if (action === "standings") {
      const data = await getStandings("PPL");
      return res.status(200).json({ data });
    }

    if (action === "champions") {
      const data = await getStandings("CL");
      return res.status(200).json({ data });
    }

    return res.status(400).json({
      error: "Ação não reconhecida."
    });

  } catch (error) {
    console.error("Erro football-data.org:", error);

    return res.status(500).json({
      error: error.message || "Não foi possível carregar os dados."
    });
  }
};
