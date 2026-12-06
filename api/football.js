
module.exports = async function handler(req, res) {
  const apiKey = process.env.DATASPORTSAPI_API_KEY;
  const query = req.query || {};
  const action = query.action || "search";

  if (!apiKey) {
    return res.status(500).json({
      error: "Chave API não configurada."
    });
  }

  let url;

  if (action === "search") {
    const q = query.q || "Sporting";
    url = `https://api.datasportsapi.com/v2/search?q=${encodeURIComponent(q)}&type=team`;

  } else if (action === "fixtures") {
    const id = query.id;

    if (!id || !/^\d+$/.test(id)) {
      return res.status(400).json({
        error: "ID de equipa inválido."
      });
    }

    const type = query.type === "recent" ? "recent" : "upcoming";
    url = `https://api.datasportsapi.com/v2/teams/${id}/fixtures?type=${type}`;

  } else if (action === "live") {
    url = "https://api.datasportsapi.com/v2/livescores?sport=football";

  } else if (action === "standings") {
    url = "https://api.datasportsapi.com/v2/leagues/132903/standings?season=132930";

  } else if (action === "champions") {
    url = "https://api.datasportsapi.com/v2/leagues/4409/standings?season=73310";

  } else {
    return res.status(400).json({
      error: "Ação inválida."
    });
  }

  try {
    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${apiKey}`
      }
    });

    const data = await response.json();

    return res.status(response.status).json(data);

  } catch (error) {
    return res.status(502).json({
      error: "Erro ao consultar a DataSportsAPI."
    });
  }
};
um 
