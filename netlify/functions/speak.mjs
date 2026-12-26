export default async (req) => {
  if (req.method !== "POST") {
    return new Response("Method Not Allowed", { status: 405 });
  }

  try {
    const { text, lang } = await req.json();
    if (!text) {
      return new Response(JSON.stringify({ error: "Missing text" }), { status: 400 });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return new Response(JSON.stringify({ error: "Server API key not configured" }), { status: 500 });
    }

    const promptText =
      lang === "ps"
        ? `Read the following Pashto text clearly and naturally:\n${text}`
        : lang === "prs"
        ? `Read the following Dari text clearly and naturally:\n${text}`
        : `Read the following English text clearly:\n${text}`;

    const host = "generativelanguage." + "googleapis.com";
    const endpoint = `https://${host}/v1beta/models/gemini-3.8-flash-tts:generateContent`;

    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: promptText }] }],
        generationConfig: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: "Kore" }
            }
          }
        }
      })
    });

    const data = await response.json();
    if (!response.ok) {
      console.error("Gemini TTS error:", response.status, JSON.stringify(data));
      return new Response(JSON.stringify({ error: data?.error?.message || "TTS failed" }), {
        status: response.status,
        headers: { "Content-Type": "application/json" }
      });
    }

    const part = data?.candidates?.[0]?.content?.parts?.[0]?.inlineData;
    if (!part?.data) {
      return new Response(JSON.stringify({ error: "No audio returned" }), { status: 502 });
    }

    return new Response(
      JSON.stringify({ audioBase64: part.data, mimeType: part.mimeType || "audio/L16;rate=24000" }),
      { headers: { "Content-Type": "application/json" } }
    );
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), { status: 500 });
  }
};
