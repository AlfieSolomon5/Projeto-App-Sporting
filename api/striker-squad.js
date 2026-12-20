const API_URL = "https://mcp.strikerapi.com/v1";

module.exports = async function handler(req, res) {
  res.setHeader(
    "Cache-Control",
    "s-maxage=86400, stale-while-revalidate=86400"
  );

  if (req.method !== "GET") {
    return res.status(405).json({
      success: false,
      error: "Método não permitido."
    });
  }

  if (!process.env.STRIKER_API_KEY) {
    return res.status(503).json({
      success: false,
      error: "Serviço de plantel temporariamente indisponível."
    });
  }

  try {
    const response = await fetch(`${API_URL}/get_squad`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": process.env.STRIKER_API_KEY
      },
      body: JSON.stringify({
        team: "Sporting CP",
        league: "primeira"
      })
    });

    const raw = await response.text();
    let result;

    try {
      result = raw ? JSON.parse(raw) : {};
    } catch {
      throw new Error("Resposta inválida da fonte de dados.");
    }

    if (!response.ok || result.error) {
      console.error("StrikerAPI plantel:", response.status);
      return res.status(502).json({
        success: false,
        error: "Não foi possível obter o plantel neste momento."
      });
    }

    const data = result.data ?? result;

    return res.status(200).json({
      success: true,
      source: "StrikerAPI",
      data
    });
  } catch (error) {
    console.error("Erro ao consultar plantel:", error.message);

    return res.status(502).json({
      success: false,
      error: "Não foi possível obter o plantel neste momento."
    });
  }
};
