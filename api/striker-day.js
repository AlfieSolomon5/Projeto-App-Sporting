
const API_URL = "https://mcp.strikerapi.com/v1";

async function strikerRequest(endpoint, params) {
  const response = await fetch(`${API_URL}/${endpoint}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": process.env.STRIKER_API_KEY
    },
    body: JSON.stringify(params)
  });

  const result = await response.json();

  if (!response.ok || result.error) {
    throw new Error(
      result.message || result.error || `Erro ${response.status}`
    );
  }

  return result.data ?? result;
}

module.exports = async function handler(req, res) {
  res.setHeader(
    "Cache-Control",
    "s-maxage=21600, stale-while-revalidate=21600"
  );

  if (req.method !== "GET") {
    return res.status(405).json({
      success: false,
      error: "Método não permitido."
    });
  }

  if (!process.env.STRIKER_API_KEY) {
    return res.status(500).json({
      success: false,
      error: "STRIKER_API_KEY não está configurada."
    });
  }

  try {
    // Procurar os últimos jogos terminados do Sporting.
    const gamesResult = await strikerRequest("list_games", {
      team: "Sporting CP",
      league: "primeira",
      season: 2026,
      status: "final",
      limit: 10
    });

    const games = gamesResult.games || [];

    const finishedGames = games
      .filter(game =>
        game.game_id &&
        String(game.status || "").toLowerCase() === "final"
      )
      .sort((a, b) =>
        new Date(b.date || b.starts_at) -
        new Date(a.date || a.starts_at)
      );

    if (!finishedGames.length) {
      return res.status(200).json({
        success: true,
        available: false,
        message: "Ainda não há jogos terminados disponíveis."
      });
    }

    const latestGame = finishedGames[0];

    // Obter formação e estatísticas do mesmo encontro.
    const [lineups, statistics] = await Promise.all([
      strikerRequest("get_lineups", {
        game_id: String(latestGame.game_id),
        league: "primeira"
      }),
      strikerRequest("get_game", {
        game_id: String(latestGame.game_id),
        league: "primeira"
      })
    ]);

    return res.status(200).json({
      success: true,
      available: true,
      source: "StrikerAPI",
      competition: "Primeira Liga",
      season: "2026/27",
      game: latestGame,
      lineups,
      statistics
    });

  } catch (error) {
    console.error("Erro StrikerAPI Dia de Jogo:", error);

    return res.status(500).json({
      success: false,
      error: error.message || "Não foi possível carregar os dados do jogo."
    });
  }
};
