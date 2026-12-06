
exports.handler = async function () {
  const apiKey = process.env.DATASPORTSAPI_API_KEY;

  if (!apiKey) {
    return {
      statusCode: 500,
      body: JSON.stringify({
        error: "Chave DataSportsAPI não configurada."
      })
    };
  }

  try {
    const response = await fetch(
      "https://api.datasportsapi.com/v2/livescores?sport=football",
      {
        headers: {
          Authorization: `Bearer ${apiKey}`
        }
      }
    );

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
        error: "Não foi possível consultar os resultados."
      })
    };
  }
};

