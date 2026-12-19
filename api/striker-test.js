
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
    "s-maxage=3600, stale-while-revalidate=3600"
  );

  if (req.method !== "GET") {
    return res.status(405).json({
      error: "Método não permitido."
    });
  }

  if (!process.env.STRIKER_API_KEY) {
    return res.status(500).json({
      error: "A chave da StrikerAPI não está configurada."
    });
  }

  try {
    const data = await strikerRequest("list_games", {
      team: "Sporting CP",
      league: "primeira",
      season: 2026,
      status: "final",
      limit: 10
    });

    return res.status(200).json({
      success: true,
      source: "StrikerAPI",
      competition: "Primeira Liga",
      season: "2026/27",
      games: data.games || [],
      creditsRemaining: null
    });

  } catch (error) {
    console.error("Erro StrikerAPI:", error);

    return res.status(500).json({
      success: false,
      error: error.message || "Não foi possível consultar a StrikerAPI."
    });
  }
};
