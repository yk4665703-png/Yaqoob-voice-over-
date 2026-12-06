const ALLOWED_ORIGIN = "https://yk4665703-png.github.io";
const MODEL = "gemini-3.8-flash-lite-tts";
const MAX_TEXT_LENGTH = 4000;
const VOICES = new Set(["Kore", "Puck"]);

function corsHeaders(origin) {
  return {
    "Access-Control-Allow-Origin": origin === ALLOWED_ORIGIN ? origin : "null",
    "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  };
}

function jsonResponse(data, status, origin) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...corsHeaders(origin) },
  });
}

function findAudioData(result) {
  if (typeof result.output_audio?.data === "string") return result.output_audio.data;
  for (const step of result.steps ?? []) {
    for (const part of step.content ?? []) {
      if (part.type === "audio" && typeof part.data === "string") return part.data;
    }
  }
  return null;
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") ?? "";
    const headers = corsHeaders(origin);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers });
    }

    const url = new URL(request.url);
    if (request.method === "GET" && url.pathname === "/") {
      return new Response("Yaqoob Voice API is running.", {
        headers: { "Content-Type": "text/plain; charset=utf-8", ...headers },
      });
    }

    if (request.method !== "POST" || url.pathname !== "/api/tts") {
      return jsonResponse({ error: "یہ راستہ دستیاب نہیں۔" }, 404, origin);
    }
    if (origin !== ALLOWED_ORIGIN) {
      return jsonResponse({ error: "اس ویب سائٹ کو اجازت نہیں۔" }, 403, origin);
    }
    if (!env.GEMINI_API_KEY) {
      return jsonResponse({ error: "سرور کی چابی ابھی محفوظ نہیں کی گئی۔" }, 503, origin);
    }

    const length = Number(request.headers.get("Content-Length") || 0);
    if (length > 20000) {
      return jsonResponse({ error: "درخواست بہت بڑی ہے۔" }, 413, origin);
    }

    let input;
    try {
      input = await request.json();
    } catch {
      return jsonResponse({ error: "درخواست پڑھ نہیں سکا۔" }, 400, origin);
    }

    const text = typeof input.text === "string" ? input.text.trim() : "";
    const voice = VOICES.has(input.voice) ? input.voice : "Kore";
    const style = typeof input.style === "string" ? input.style.slice(0, 120) : "صاف، قدرتی پاکستانی اردو، درمیانی رفتار سے پڑھیں۔";

    if (!text) return jsonResponse({ error: "پہلے متن لکھیں۔" }, 400, origin);
    if (text.length > MAX_TEXT_LENGTH) {
      return jsonResponse({ error: "ایک بار میں زیادہ سے زیادہ 4000 حروف بنائیں۔" }, 413, origin);
    }

    let googleResponse;
    try {
      googleResponse = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": env.GEMINI_API_KEY,
        },
        body: JSON.stringify({
          model: MODEL,
          input: [{
            type: "user_input",
            content: [{
              type: "text",
              text,
              annotations: [{ type: "speech_metadata", style }],
            }],
          }],
          response_format: { type: "audio" },
          generation_config: { speech_config: [{ voice }] },
        }),
      });
    } catch {
      return jsonResponse({ error: "آواز کی سروس سے رابطہ نہیں ہو سکا۔ دوبارہ کوشش کریں۔" }, 502, origin);
    }

    if (!googleResponse.ok) {
      const status = googleResponse.status === 429 ? 429 : 502;
      const message = googleResponse.status === 429
        ? "مفت استعمال کی حد پوری ہو گئی ہے۔ کچھ دیر بعد دوبارہ کوشش کریں۔"
        : "گوگل کی آواز سروس نے درخواست قبول نہیں کی۔";
      return jsonResponse({ error: message }, status, origin);
    }

    let result;
    try {
      result = await googleResponse.json();
    } catch {
      return jsonResponse({ error: "آواز کا جواب پڑھ نہیں سکا۔" }, 502, origin);
    }

    const encoded = findAudioData(result);
    if (!encoded) {
      return jsonResponse({ error: "آڈیو جواب میں موجود نہیں۔" }, 502, origin);
    }

    const binary = atob(encoded);
    const audio = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index++) audio[index] = binary.charCodeAt(index);

    return new Response(audio, {
      headers: {
        "Content-Type": "audio/wav",
        "Content-Disposition": 'inline; filename="yaqoob-voice.wav"',
        "Cache-Control": "no-store",
        ...headers,
      },
    });
  },
};
