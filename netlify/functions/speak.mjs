const ALLOWED_LANGS = new Set(["en", "ps", "prs"]);
const MAX_CHARS = 800;

export default async (req) => {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { "Content-Type": "application/json" }
    });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const lang = ALLOWED_LANGS.has(body?.lang) ? body.lang : "en";
    const text = String(body?.text ?? "").trim().slice(0, MAX_CHARS);

    if (!text) {
      return new Response(JSON.stringify({ error: "Missing text" }), {
        status: 400,
        headers: { "Content-Type": "application/json" }
      });
    }

    const apiKey = (process.env.GEMINI_API_KEY || "").trim();
    if (!apiKey) {
      return new Response(JSON.stringify({ error: "Missing GEMINI_API_KEY" }), {
        status: 500,
        headers: { "Content-Type": "application/json" }
      });
    }

    const label = lang === "ps" ? "Pashto" : lang === "prs" ? "Dari" : "English";
    const payload = JSON.stringify({
      contents: [
        {
          role: "user",
          parts: [{ text: `Read the following ${label} text clearly and naturally:\n${text}` }]
        }
      ],
      generationConfig: {
        responseModalities: ["AUDIO"],
        speechConfig: {
          voiceConfig: { prebuiltVoiceConfig: { voiceName: "Kore" } }
        }
      }
    });

    const models = [
      "gemini-3.8-flash-tts",
      "gemini-3.8-flash-lite-tts",
      "gemini-2.5-flash-preview-tts"
    ];

    const errors = [];

    for (const model of models) {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payload,
        signal: AbortSignal.timeout(15000)
      });

      const raw = await res.text();
      let data = null;
      try {
        data = JSON.parse(raw);
      } catch {
        data = null;
      }

      const part = data?.candidates?.[0]?.content?.parts?.[0]?.inlineData;
      if (res.ok && part?.data) {
        return new Response(
          JSON.stringify({
            audioBase64: part.data,
            mimeType: part.mimeType || "audio/L16;rate=24000"
          }),
          { headers: { "Content-Type": "application/json" } }
        );
      }

      errors.push({ model, status: res.status, message: data?.error?.message || raw.slice(0, 200) });
    }

    return new Response(JSON.stringify({ error: "TTS failed", errors }), {
      status: 502,
      headers: { "Content-Type": "application/json" }
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err?.message || "Internal error" }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
};
