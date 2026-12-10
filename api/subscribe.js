
const { neon } = require("@neondatabase/serverless");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({
      error: "Método não permitido."
    });
  }

  try {
    const subscription = req.body?.subscription;
    const endpoint = subscription?.endpoint;

    if (!endpoint || !subscription?.keys?.p256dh || !subscription?.keys?.auth) {
      return res.status(400).json({
        error: "Subscrição inválida."
      });
    }

    if (!process.env.DATABASE_URL) {
      throw new Error("A variável DATABASE_URL não está configurada.");
    }

    const sql = neon(process.env.DATABASE_URL);
        await sql`
      CREATE TABLE IF NOT EXISTS push_subscriptions (
        endpoint TEXT PRIMARY KEY,
        subscription JSONB NOT NULL
      )
    `;

    await sql`
      INSERT INTO push_subscriptions (endpoint, subscription)
      VALUES (${endpoint}, ${JSON.stringify(subscription)}::jsonb)
      ON CONFLICT (endpoint)
      DO UPDATE SET subscription = EXCLUDED.subscription
    `;

    return res.status(201).json({
      success: true
    });

  } catch (error) {
    console.error("Erro ao guardar subscrição:", error);

    return res.status(500).json({
            error: "Erro ao guardar subscrição: " + error.message,
      details: error.message
    });
  }
};
