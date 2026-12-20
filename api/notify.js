const { neon } = require("@neondatabase/serverless");
const webpush = require("web-push");

const LIVE = ["IN_PLAY", "PAUSED", "EXTRA_TIME", "PENALTY_SHOOTOUT"];

const isSporting = team =>
  ["sporting clube de portugal", "sporting cp"].includes(
    (team?.name || "").toLowerCase()
  ) || (team?.shortName || "").toLowerCase() === "sporting cp";

async function sendAll(sql, title, body) {
  const rows = await sql`SELECT endpoint, subscription FROM push_subscriptions`;
  const result = { total: rows.length, sent: 0, errors: [] };

  await Promise.all(rows.map(async row => {
    try {
      await webpush.sendNotification(
        row.subscription,
        JSON.stringify({ title, body, url: "./" }),
        { TTL: 3600, urgency: "high" }
      );
      result.sent++;
    } catch (error) {
            result.errors.push(
        (error.statusCode || "") + " " + (error.body || error.message)
      );
      if (error.statusCode === 404 || error.statusCode === 410) {
        await sql`DELETE FROM push_subscriptions WHERE endpoint = ${row.endpoint}`;
      }
    }
  }));

  return result;
}

async function getMatches() {
  const day = offset =>
    new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);

  const response = await fetch(
    `https://api.football-data.org/v4/matches?competitions=PPL,CL&dateFrom=${day(-1)}&dateTo=${day(2)}`,
    { headers: { "X-Auth-Token": process.env.FOOTBALL_DATA_API_KEY } }
  );
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || `Erro ${response.status}`);

  return (data.matches || []).filter(
    m => isSporting(m.homeTeam) || isSporting(m.awayTeam)
  );
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  const authorization = req.headers?.authorization || req.headers?.Authorization;
  if (!process.env.CRON_SECRET || authorization !== `Bearer ${process.env.CRON_SECRET}`) {
    return res.status(401).json({ error: "Não autorizado." });
  }

  try {
        webpush.setVapidDetails(
      "https://sportingcpapp.vercel.app",
      process.env.VAPID_PUBLIC_KEY,
      process.env.VAPID_PRIVATE_KEY
    );
        const sql = neon(process.env.DATABASE_URL || process.env.POSTGRES_URL);

    if (req.query.test) {
      const result = await sendAll(sql, "Sporting CP 🦁", "Notificação de teste!");
      return res.status(200).json(result);
    }

    // Só usa a base de dados perto da hora de um jogo (poupa o plano gratuito).
    const matches = (await getMatches()).filter(m => {
      const minutes = (Date.now() - new Date(m.utcDate)) / 60000;
      return minutes > -15 && minutes < 360;
    });
    if (!matches.length) return res.status(200).json({ ok: true, matches: 0 });

    await sql`
      CREATE TABLE IF NOT EXISTS match_state (
        match_id BIGINT PRIMARY KEY,
        home INT NOT NULL DEFAULT 0,
        away INT NOT NULL DEFAULT 0,
        started BOOLEAN NOT NULL DEFAULT FALSE,
        finished BOOLEAN NOT NULL DEFAULT FALSE
      )`;

    const sent = [];

    for (const match of matches) {
      const done = match.status === "FINISHED";

      // Um jogo já terminado quando é visto pela primeira vez não gera avisos.
      await sql`
        INSERT INTO match_state (match_id, started, finished)
        VALUES (${match.id}, ${done}, ${done})
        ON CONFLICT (match_id) DO NOTHING`;

      const [state] = await sql`SELECT * FROM match_state WHERE match_id = ${match.id}`;
      if (state.finished || !(done || LIVE.includes(match.status))) continue;

      const homeName = match.homeTeam.shortName || match.homeTeam.name;
      const awayName = match.awayTeam.shortName || match.awayTeam.name;
      const home = match.score?.fullTime?.home ?? state.home;
      const away = match.score?.fullTime?.away ?? state.away;
      const line = `${homeName} ${home} - ${away} ${awayName}`;
      const notify = async (title, body) => {
        await sendAll(sql, title, body);
        sent.push(title);
      };

      if (!state.started && !done) {
        await notify("Começou o jogo! 🦁", `${homeName} - ${awayName}`);
      }

      const shootout = match.score?.duration === "PENALTY_SHOOTOUT";
      if (!shootout && (home > state.home || away > state.away)) {
        const ours = isSporting(match.homeTeam) ? home > state.home : away > state.away;
        await notify(ours ? "GOLO DO SPORTING! ⚽💚" : "Golo do adversário", line);
      }

      if (done) await notify("Fim do jogo", line);

      await sql`
        UPDATE match_state
        SET home = ${home}, away = ${away}, started = TRUE, finished = ${done}
        WHERE match_id = ${match.id}`;
    }

    return res.status(200).json({ ok: true, matches: matches.length, sent });
  } catch (error) {
    console.error("Erro nas notificações:", error);
    return res.status(500).json({ error: error.message });
  }
};
