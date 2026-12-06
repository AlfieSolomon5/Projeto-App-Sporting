
exports.handler = async function (event) {
  const apiKey = process.env.DATASPORTSAPI_API_KEY;
  const query = event.queryStringParameters || {};
  const action = query.action || "search";

  if (!apiKey) {
    return {
      statusCode: 500,
      body: JSON.stringify({ error: "Chave API não configurada." })
    };
  }

  let url;

  if (action === "search") {
    const q = query.q || "Sporting";
    url = `https://api.datasportsapi.com/v2/search?q=${encodeURIComponent(q)}&type=team`;

  } else if (action === "fixtures") {
    const id = query.id;

    if (!id || !/^\d+$/.test(id)) {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: "ID de equipa inválido." })
      };
    }

    const type = query.type === "recent" ? "recent" : "upcoming";
    url = `https://api.datasportsapi.com/v2/teams/${id}/fixtures?type=${type}`;

  } else if (action === "live") {
    url = "https://api.datasportsapi.com/v2/livescores?sport=football";

  } else if (action === "standings") {
    // Classificação da Liga Portugal
    url = "https://api.datasportsapi.com/v2/leagues/132903/standings?season=132930";

  } else if (action === "champions") {
    // Classificação da Liga dos Campeões
    url = "https://api.datasportsapi.com/v2/leagues/4409/standings?season=73310";

  } else {
    return {
      statusCode: 400,
      body: JSON.stringify({ error: "Ação inválida." })
    };
  }

  try {
    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${apiKey}`
      }
    });

    const data = await response.json();

    return {
      statusCode: response.status,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store"
      },
      body: JSON.stringify(data)
    };

  } catch (error) {
    return {
      statusCode: 502,
      body: JSON.stringify({
        error: "Erro ao consultar a DataSportsAPI."
      })
    };
  }
};


