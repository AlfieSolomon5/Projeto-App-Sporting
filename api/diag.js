const crypto = require("crypto");

const decode = value =>
  Buffer.from(String(value || "").replace(/-/g, "+").replace(/_/g, "/"), "base64");

module.exports = function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  const pub = process.env.VAPID_PUBLIC_KEY || "";
  const priv = process.env.VAPID_PRIVATE_KEY || "";
  let par = "erro";

  try {
    const ecdh = crypto.createECDH("prime256v1");
    ecdh.setPrivateKey(decode(priv));
    par = ecdh.getPublicKey().equals(decode(pub)) ? "CERTO" : "NAO_COINCIDEM";
  } catch (error) {
    par = "invalido: " + error.message;
  }

  res.status(200).json({
    publica_inicio: pub.slice(0, 8),
    publica_tamanho: pub.length,
    privada_tamanho: priv.length,
    chaves_formam_par: par,
    subject: (process.env.VAPID_SUBJECT || "").slice(0, 7)
  });
};
