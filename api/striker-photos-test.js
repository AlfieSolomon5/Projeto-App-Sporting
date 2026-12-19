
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

  const names = [
    "Kaique",
    "Luis Suarez"
  ];

  try {
    const players = await Promise.all(
      names.map(async (name) => {
        const url =
          "https://www.thesportsdb.com/api/v1/json/123/searchplayers.php?p=" +
          encodeURIComponent(name);

        const response = await fetch(url);
        const result = await response.json();

        const matches = (result.player || []).map(player => ({
          name: player.strPlayer,
          team: player.strTeam,
          cutout: player.strCutout,
          thumb: player.strThumb,
          sporting: player.strTeam === "Sporting CP"
        }));

        return {
          searched: name,
          matches
        };
      })
    );

    return res.status(200).json({
      success: true,
      source: "TheSportsDB",
      players
    });

  } catch (error) {
    return res.status(500).json({
      success: false,
      error: error.message
    });
  }
};
