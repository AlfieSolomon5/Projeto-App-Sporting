const pdfParse = require("pdf-parse");

const MAX_PDF_BYTES = 4 * 1024 * 1024;
const MAX_TEXT_LENGTH = 30000;

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "POST") {
    return res.status(405).json({
      success: false,
      error: "Método não permitido."
    });
  }

  try {
    const body = req.body || {};
    const encoded = typeof body.pdfBase64 === "string"
      ? body.pdfBase64.replace(/^data:application\/pdf;base64,/i, "")
      : "";

    if (!encoded) {
      return res.status(400).json({
        success: false,
        error: "Envie o documento PDF no campo pdfBase64."
      });
    }

    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) {
      return res.status(400).json({
        success: false,
        error: "O conteúdo enviado não é um Base64 válido."
      });
    }

    const pdfBuffer = Buffer.from(encoded, "base64");

    if (!pdfBuffer.length || pdfBuffer.length > MAX_PDF_BYTES) {
      return res.status(413).json({
        success: false,
        error: "O PDF deve ter até 4 MB."
      });
    }

    if (pdfBuffer.subarray(0, 5).toString("ascii") !== "%PDF-") {
      return res.status(400).json({
        success: false,
        error: "O ficheiro enviado não tem uma assinatura PDF válida."
      });
    }

    const parsed = await pdfParse(pdfBuffer);
    const extractedText = String(parsed.text || "")
      .replace(/\u0000/g, "")
      .replace(/[ \t]+/g, " ")
      .replace(/\n{3,}/g, "\n\n")
      .trim()
      .slice(0, MAX_TEXT_LENGTH);

    if (!extractedText) {
      return res.status(422).json({
        success: false,
        error: "Não foi possível extrair texto. O PDF pode ser uma digitalização sem camada de texto.",
        pages: parsed.numpages || 0
      });
    }

    return res.status(200).json({
      success: true,
      source: "uploaded-pdf",
      pages: parsed.numpages || 0,
      textLength: extractedText.length,
      truncated: String(parsed.text || "").length > MAX_TEXT_LENGTH,
      extractedText
    });
  } catch (error) {
    console.error("Erro ao ler ficha PDF:", error);

    return res.status(422).json({
      success: false,
      error: "Não foi possível interpretar o documento PDF."
    });
  }
};
