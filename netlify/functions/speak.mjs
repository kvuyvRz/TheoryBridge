export default async (req) => {
  try {
    let text = "Hello";
    let lang = "en";

    if (req.method === "POST") {
      const body = await req.json();
      text = body.text || text;
      lang = body.lang || lang;
    }

    const apiKey = (process.env.GEMINI_API_KEY || "").trim();
    if (!apiKey) {
      return new Response(JSON.stringify({ error: "Missing GEMINI_API_KEY" }), {
        status: 500,
        headers: { "Content-Type": "application/json" }
      });
    }

    const promptText =
      lang === "ps"
        ? `Read the following Pashto text clearly and naturally:\n${text}`
        : lang === "prs"
        ? `Read the following Dari text clearly and naturally:\n${text}`
        : `Read the following English text clearly:\n${text}`;

    const payload = JSON.stringify({
      contents: [{ role: "user", parts: [{ text: promptText }] }],
      generationConfig: {
        responseModalities: ["AUDIO"],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: "Kore" }
          }
        }
      }
    });

    const d1 = ["generativelanguage", "googleapis", "com"].join(".");
    const d2 = ["aiplatform", "googleapis", "com"].join(".");
    const k = encodeURIComponent(apiKey);

    const urls = [
      `https://${d2}/v1/publishers/google/models/gemini-2.5-flash-preview-tts:generateContent?key=${k}`,
      `https://${d1}/v1beta/models/gemini-2.5-flash-preview-tts:generateContent?key=${k}`,
      `https://${d1}/v1beta/models/gemini-3.8-flash-tts:generateContent?key=${k}`
    ];

    const errors = [];

    for (const url of urls) {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payload
      });

      const data = await response.json();
      const part = data?.candidates?.[0]?.content?.parts?.[0]?.inlineData;

      if (response.ok && part?.data) {
        return new Response(
          JSON.stringify({ audioBase64: part.data, mimeType: part.mimeType || "audio/L16;rate=24000" }),
          { headers: { "Content-Type": "application/json" } }
        );
      }

      errors.push({ status: response.status, message: data?.error?.message || data });
    }

    return new Response(JSON.stringify({ errors }), {
      status: 502,
      headers: { "Content-Type": "application/json" }
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
};
