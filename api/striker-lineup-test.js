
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

  try {
    const response = await fetch(
      "https://mcp.strikerapi.com/v1/get_lineups",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": process.env.STRIKER_API_KEY
        },
        body: JSON.stringify({
          game_id: "401885372",
          league: "primeira"
        })
      }
    );

    const result = await response.json();

    if (!response.ok || result.error) {
      throw new Error(
        result.message || result.error || "Erro na StrikerAPI"
      );
    }

    return res.status(200).json({
      success: true,
      source: "StrikerAPI",
      data: result.data
    });

  } catch (error) {
    console.error("Erro ao consultar formações:", error);

    return res.status(500).json({
      success: false,
      error: error.message
    });
  }
};
