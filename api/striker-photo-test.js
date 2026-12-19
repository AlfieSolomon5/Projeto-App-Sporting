
module.exports = async function handler(req, res) {
  res.setHeader(
    "Cache-Control",
    "s-maxage=86400, stale-while-revalidate=86400"
  );

  if (req.method !== "GET") {
    return res.status(405).json({
      error: "Método não permitido."
    });
  }

  try {
    const url =
      "https://www.thesportsdb.com/api/v1/json/123/searchplayers.php?p=Rodrigo_Zalazar";

    const response = await fetch(url);

    if (!response.ok) {
      throw new Error(`Erro ${response.status}`);
    }

    const result = await response.json();

    const player = result.player?.[0];

    return res.status(200).json({
      success: true,
      source: "TheSportsDB",
      found: !!player,
      player: player ? {
        name: player.strPlayer,
        team: player.strTeam,
        cutout: player.strCutout,
        thumb: player.strThumb
      } : null
    });

  } catch (error) {
    return res.status(500).json({
      success: false,
      error: error.message
    });
  }
};
