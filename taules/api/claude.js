// Servidor de l'app: rep el text i les fotos, els envia a Claude i retorna el JSON.
// Variables d'entorn a Vercel:
//   ANTHROPIC_API_KEY  (obligatòria) la clau de console.anthropic.com
//   APP_PASSWORD       (recomanada)  contrasenya per fer servir l'app
//   ANTHROPIC_MODEL    (opcional)    per defecte claude-sonnet-5-5



async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Només POST" });

  const pass = process.env.APP_PASSWORD;
  if (pass && req.headers["x-app-password"] !== pass) {
    return res.status(401).json({ error: "Contrasenya incorrecta" });
  }
  if (!process.env.ANTHROPIC_API_KEY) {
    return res.status(500).json({ error: "Falta ANTHROPIC_API_KEY a Vercel" });
  }

  const { prompt, images = [] } = req.body || {};
  if (!prompt) return res.status(400).json({ error: "Falta el text" });

  const content = [
    ...images.slice(0, 10).map((data) => ({
      type: "image",
      source: { type: "base64", media_type: "image/jpeg", data },
    })),
    { type: "text", text: prompt },
  ];

  try {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": process.env.ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5",
        max_tokens: 8000,
        messages: [{ role: "user", content }],
      }),
    });
    const data = await r.json();
    if (!r.ok) {
      return res.status(r.status).json({ error: data?.error?.message || "Error de l'API" });
    }
    const text = (data.content || []).filter((c) => c.type === "text").map((c) => c.text).join("");
    const m = text.match(/\{[\s\S]*\}/);
    if (!m) return res.status(502).json({ error: "Claude no ha retornat dades" });
    return res.status(200).json(JSON.parse(m[0]));
  } catch (e) {
    return res.status(502).json({ error: "Error: " + (e?.message || e) });
  }
}

module.exports = handler;
module.exports.config = { maxDuration: 60 };
