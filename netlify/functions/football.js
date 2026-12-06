exports.handler = async function (event) {
  const apiKey = process.env.API_FOOTBALL_KEY;

  if (!apiKey) {
    return {
      statusCode: 500,
      body: JSON.stringify({
        error: "API key não configurada no Netlify."
      })
    };
  }

  const type = event.queryStringParameters?.type || "fixtures";

  const endpoints = {
    fixtures: ["fixtures", ["date", "team", "league", "season", "next", "last"]],
    standings: ["standings", ["league", "season"]],
    teams: ["teams", ["league", "season"]]
  };

  if (!endpoints[type]) {
    return {
      statusCode: 400,
      body: JSON.stringify({ error: "Pedido inválido." })
    };
  }

  const [endpoint, allowedParams] = endpoints[type];
  const params = new URLSearchParams();

  for (const key of allowedParams) {
    const value = event.queryStringParameters?.[key];
    if (value) params.set(key, value);
  }

  try {
    const response = await fetch(
      `https://v3.football.api-sports.io/${endpoint}?${params}`,
      {
        headers: {
          "x-apisports-key": apiKey
        }
      }
    );

    const data = await response.json();

    return {
      statusCode: response.ok ? 200 : response.status,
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
        error: "Não foi possível consultar a API de futebol."
      })
    };
  }
};
