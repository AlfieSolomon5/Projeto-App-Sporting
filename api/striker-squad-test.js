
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
    return res.status(500).json({
      success: false,
      error: "STRIKER_API_KEY não está configurada."
    });
  }

  try {
    const response = await fetch(
      "https://mcp.strikerapi.com/v1/get_squad",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": process.env.STRIKER_API_KEY
        },
        body: JSON.stringify({
          team: "Sporting CP",
          league: "primeira"
        })
      }
    );

    const result = await response.json();

    if (!response.ok || result.error) {
      throw new Error(
        result.message || result.error || "Erro na StrikerAPI."
      );
    }

    return res.status(200).json({
      success: true,
      source: "StrikerAPI",
      data: result.data ?? result
    });

  } catch (error) {
    console.error("Erro ao consultar plantel:", error);

    return res.status(500).json({
      success: false,
      error: error.message
    });
  }
};
