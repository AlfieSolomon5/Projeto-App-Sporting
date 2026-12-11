module.exports = function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.status(200).json({
    ambiente: process.env.VERCEL_ENV || null,
    projeto: process.env.VERCEL_PROJECT_PRODUCTION_URL || null,
    versao: (process.env.VERCEL_GIT_COMMIT_SHA || "").slice(0, 7),
    variaveis: Object.keys(process.env).filter(name =>
      /FOOTBALL|DATABASE_URL|POSTGRES_URL|VAPID|CRON/i.test(name)
    )
  });
};
