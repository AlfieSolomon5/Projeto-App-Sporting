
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
    "Goncalo Inacio",
    "Luis Suarez"
  ];

  try {
    const players = await Promise.all(
      names.map(async (name) => {
        const url =
          "https://www.thesportsdb.com/api/v1/json/123/searchplayers.php?p=" +
          encodeURIComponent(name);

        const response = await fetch(url);

        if (!response.ok) {
          throw new Error(`Erro ao pesquisar ${name}`);
        }

        const result = await response.json();
        const player = result.player?.[0];

        return {
          searched: name,
          found: !!player,
          name: player?.strPlayer || null,
          team: player?.strTeam || null,
          cutout: player?.strCutout || null,
          thumb: player?.strThumb || null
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
