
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

        const dbUrl = process.env.DATABASE_URL || process.env.POSTGRES_URL;

    if (!dbUrl) {
      throw new Error("Sem ligação à base de dados (" + process.env.VERCEL_ENV + ")");
    }

    const sql = neon(dbUrl);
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
