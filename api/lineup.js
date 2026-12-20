
const API_URL = "https://v3.football.api-sports.io";
const SPORTING_ID = 228;

async function apiRequest(path) {
  const response = await fetch(`${API_URL}${path}`, {
    headers: {
      "x-apisports-key": process.env.API_FOOTBALL_KEY
    }
  });

  const result = await response.json();

  if (!response.ok || Object.keys(result.errors || {}).length) {
    throw new Error(
      `Pedido ${path}: ${JSON.stringify(result.errors || `Erro da API (${response.status})`)}`
    );
  }

  return result.response || [];
}


async function getLastFixture() {
  // O plano gratuito da API-Football só permite épocas até 2024.
  // Consultamos a época mais recente acessível para evitar o erro de plano.
  const accessibleSeason = 2023;
  const fixtures = await apiRequest(
    `/fixtures?team=${SPORTING_ID}&season=${accessibleSeason}&last=20`
  );

  const finished = fixtures
    .filter(f =>
      ["FT", "AET", "PEN"].includes(f.fixture?.status?.short)
    )
    .sort((a, b) =>
      new Date(b.fixture.date) - new Date(a.fixture.date)
    );

  return finished[0] || null;
}


function normalizeTeam(lineup, players, fixtureTeam) {
  const playerStats = new Map(
    (players?.players || []).map(item => [
      String(item.player?.id || ""),
      item.statistics?.[0] || {}
    ])
  );

  function normalizePlayer(item, isStarter) {
    const player = item.player || {};
    const stats = playerStats.get(String(player.id || "")) || {};

    return {
      id: player.id || null,
      name: player.name || "Jogador",
      number: player.number ?? null,
      position: player.pos || "",
      grid: player.grid || null,
      photo: player.photo || null,
      minutes: stats.games?.minutes ?? 0,
      rating: stats.games?.rating ? Number(stats.games.rating) : null,
      captain: Boolean(stats.games?.captain),
      starter: isStarter
    };
  }

  return {
    id: fixtureTeam?.id || lineup?.team?.id || null,
    name: fixtureTeam?.name || lineup?.team?.name || "Equipa",
    logo: fixtureTeam?.logo || lineup?.team?.logo || null,
    formation: lineup?.formation || null,
    coach: lineup?.coach || null,
    startingXI: (lineup?.startXI || []).map(p =>
      normalizePlayer(p, true)
    ),
    substitutes: (lineup?.substitutes || []).map(p =>
      normalizePlayer(p, false)
    )
  };
}

module.exports = async function handler(req, res) {
  // Evita que a Vercel devolva erros antigos de época guardados em cache.
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");

  if (req.method !== "GET") {
    return res.status(405).json({
      error: "Método não permitido."
    });
  }

  if (!process.env.API_FOOTBALL_KEY) {
    return res.status(500).json({
      error: "A chave da API-Football não está configurada."
    });
  }

  try {
    const fixture = await getLastFixture();

    if (!fixture) {
      return res.status(200).json({
        available: false,
        message: "Ainda não foi encontrado um jogo terminado do Sporting."
      });
    }

    const fixtureId = fixture.fixture.id;

    // Uma falha nas estatísticas ou nos eventos não deve bloquear toda a ficha.
    const [lineupsResult, playersResult, eventsResult] = await Promise.allSettled([
      apiRequest(`/fixtures/lineups?fixture=${fixtureId}`),
      apiRequest(`/fixtures/players?fixture=${fixtureId}`),
      apiRequest(`/fixtures/events?fixture=${fixtureId}`)
    ]);

    const lineups = lineupsResult.status === "fulfilled" ? lineupsResult.value : [];
    const playerStats = playersResult.status === "fulfilled" ? playersResult.value : [];
    const events = eventsResult.status === "fulfilled" ? eventsResult.value : [];

    if (lineupsResult.status === "rejected") {
      console.error("API-Football lineups:", lineupsResult.reason);
    }
    if (playersResult.status === "rejected") {
      console.error("API-Football player stats:", playersResult.reason);
    }
    if (eventsResult.status === "rejected") {
      console.error("API-Football events:", eventsResult.reason);
    }

    const homeLineup = lineups.find(
      item => item.team?.id === fixture.teams?.home?.id
    );

    const awayLineup = lineups.find(
      item => item.team?.id === fixture.teams?.away?.id
    );

    const homePlayers = playerStats.find(
      item => item.team?.id === fixture.teams?.home?.id
    );

    const awayPlayers = playerStats.find(
      item => item.team?.id === fixture.teams?.away?.id
    );

    const substitutions = events
      .filter(event => event.type === "subst")
      .map(event => ({
        team: event.team?.name || "",
        teamId: event.team?.id || null,
        minute: event.time?.elapsed ?? null,
        extra: event.time?.extra ?? null,
        playerOut: event.player?.name || "",
        playerIn: event.assist?.name || ""
      }));

    return res.status(200).json({
      available: true,
      fixture: {
        id: fixtureId,
        date: fixture.fixture.date,
        status: fixture.fixture.status?.long,
        competition: fixture.league?.name || "Competição",
        home: fixture.teams?.home,
        away: fixture.teams?.away,
        goals: fixture.goals
      },
      lineupsAvailable: lineups.length > 0,
      ratingsAvailable: playerStats.length > 0,
      home: normalizeTeam(
        homeLineup,
        homePlayers,
        fixture.teams?.home
      ),
      away: normalizeTeam(
        awayLineup,
        awayPlayers,
        fixture.teams?.away
      ),
      substitutions
    });

  } catch (error) {
    console.error("Erro API-Football:", error);

    return res.status(500).json({
      error: "Não foi possível carregar os dados do Dia de Jogo.",
      details: error.message
    });
  }
};
