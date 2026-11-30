const MODEL = process.env.GEMINI_MODEL || "gemini-3.8-flash";
const DAILY_LIMIT = Math.max(1, Math.min(100, Number(process.env.WAT_AI_DAILY_REQUEST_LIMIT || 40)));
const MAX_CONTEXT_MESSAGES = 12;
const MAX_INPUT_CHARACTERS = 6000;

const responseSchema = {
  type: "object",
  properties: {
    answer: { type: "string", description: "A helpful Ukrainian explanation for the user." },
    words: {
      type: "array",
      description: "WaT dictionary entries. Empty unless the user asks for a word list or dictionary entries.",
      items: {
        type: "object",
        properties: {
          word: { type: "string", description: "Word or phrase in the language being studied." },
          transliteration: { type: "string", description: "Latin transliteration or pronunciation hint; empty if not useful." },
          translation: { type: "string", description: "Translation in the chosen dictionary translation language." },
          example: { type: "string", description: "A short, natural example in the language being studied." },
          note: { type: "string", description: "Short usage, grammar, register, or pronunciation note; empty if unnecessary." }
        },
        required: ["word", "transliteration", "translation", "example", "note"]
      }
    }
  },
  required: ["answer", "words"]
};

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
});

function cleanString(value, maxLength = 600) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function getDayStart() {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())).toISOString();
}

async function verifyUser(request, supabaseUrl, publishableKey) {
  const header = request.headers.get("authorization") || "";
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) return null;

  const response = await fetch(`${supabaseUrl}/auth/v1/user`, {
    headers: {
      apikey: publishableKey,
      Authorization: `Bearer ${match[1]}`
    }
  });
  if (!response.ok) return null;
  const user = await response.json();
  return user?.id ? user : null;
}

async function reserveDailyRequest(supabaseUrl, secretKey, userId) {
  const endpoint = new URL("/rest/v1/wat_ai_usage", supabaseUrl);
  endpoint.searchParams.set("user_id", `eq.${userId}`);
  endpoint.searchParams.set("created_at", `gte.${getDayStart()}`);
  endpoint.searchParams.set("select", "id");
  endpoint.searchParams.set("limit", String(DAILY_LIMIT));

  const headers = {
    apikey: secretKey,
    Authorization: `Bearer ${secretKey}`
  };
  const countResponse = await fetch(endpoint, { headers });
  if (!countResponse.ok) throw new Error("Не вдалося перевірити денний ліміт Gemini.");
  const recent = await countResponse.json();
  if (!Array.isArray(recent)) throw new Error("Сервіс обмеження запитів повернув некоректну відповідь.");
  if (recent.length >= DAILY_LIMIT) return false;

  const insertResponse = await fetch(new URL("/rest/v1/wat_ai_usage", supabaseUrl), {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/json", Prefer: "return=minimal" },
    body: JSON.stringify({ user_id: userId })
  });
  if (!insertResponse.ok) throw new Error("Не вдалося зареєструвати запит Gemini.");
  return true;
}

export default async (request) => {
  if (request.method !== "POST") return json({ error: "Дозволені лише POST-запити." }, 405);

  const supabaseUrl = process.env.SUPABASE_URL;
  const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY;
  const secretKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const geminiKey = process.env.GEMINI_API_KEY;

  if (!supabaseUrl || !publishableKey || !secretKey || !geminiKey) {
    return json({ error: "Gemini ще не налаштовано на сервері. Перевір змінні середовища Netlify." }, 503);
  }

  try {
    const user = await verifyUser(request, supabaseUrl, publishableKey);
    if (!user) return json({ error: "Сесія WaT недійсна. Увійди ще раз." }, 401);

    let body;
    try { body = await request.json(); }
    catch { return json({ error: "Не вдалося прочитати запит." }, 400); }

    const messages = Array.isArray(body.messages) ? body.messages.slice(-MAX_CONTEXT_MESSAGES) : [];
    if (!messages.length) return json({ error: "Напиши запитання для Gemini." }, 400);

    const safeMessages = messages.map(item => ({
      role: item?.role === "assistant" ? "assistant" : "user",
      text: cleanString(item?.text, 2200),
      words: Array.isArray(item?.words) ? item.words.slice(0, 20).map(word => ({
        word: cleanString(word?.word, 120),
        translation: cleanString(word?.translation, 200)
      })) : []
    })).filter(item => item.text || item.words.length);

    const inputText = safeMessages.map(item => {
      const label = item.role === "assistant" ? "WaT AI" : "Користувач";
      const words = item.words.length ? `\nСтруктуровані записи: ${JSON.stringify(item.words)}` : "";
      return `${label}: ${item.text}${words}`;
    }).join("\n\n");

    if (!inputText || inputText.length > MAX_INPUT_CHARACTERS) {
      return json({ error: "Діалог завеликий. Почни нову розмову або скороти запит." }, 413);
    }

    let dictionaries = Array.isArray(body.dictionaries) ? body.dictionaries.slice(0, 20) : [];
    dictionaries = dictionaries.map(item => ({
      name: cleanString(item?.name, 80),
      language: cleanString(item?.language, 50),
      language_code: cleanString(item?.language_code, 8),
      translation_language: cleanString(item?.translation_language, 50)
    }));

    const allowed = await reserveDailyRequest(supabaseUrl, secretKey, user.id);
    if (!allowed) return json({ error: `Досягнуто денного ліміту WaT: ${DAILY_LIMIT} запитів Gemini на акаунт. Спробуй завтра.` }, 429);

    const systemInstruction = [
      "Ти — мовний помічник у застосунку WaT. Відповідай українською, якщо користувач не просить іншу мову.",
      "Будь точним. Не вигадуй переклади, транслітерацію або правила. Якщо є сумнів, коротко познач його у відповіді.",
      "Якщо користувач просить створити список слів, словник, добірку фраз або записи для імпорту, заповни масив words структурованими записами.",
      "Для кожного запису використовуй поля word, transliteration, translation, example, note. word має бути мовою, яку вивчають; transliteration — латиницею, якщо вона корисна; translation — мовою перекладу відповідного словника; example — коротке природне речення мовою, яку вивчають; note — коротка примітка або порожній рядок.",
      "Якщо запит не про створення словникових записів, поверни порожній масив words.",
      "Не обгортуй JSON у Markdown. Формат відповіді визначає схема.",
      "Для білоруської використовуй сучасну нормативну білоруську кирилицю та правильну літеру ў, де вона потрібна.",
      "Доступні словники користувача: " + JSON.stringify(dictionaries)
    ].join("\n");

    const geminiResponse = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": geminiKey },
      body: JSON.stringify({
        model: MODEL,
        input: inputText,
        system_instruction: systemInstruction,
        response_format: { type: "text", mime_type: "application/json", schema: responseSchema },
        generation_config: { thinking_level: "low", max_output_tokens: 1800 }
      })
    });

    let geminiBody = {};
    try { geminiBody = await geminiResponse.json(); } catch {}
    if (!geminiResponse.ok) {
      const message = geminiBody?.error?.message || "Gemini тимчасово не відповідає.";
      return json({ error: cleanString(message, 300) }, geminiResponse.status >= 400 && geminiResponse.status < 500 ? 502 : 503);
    }

    const outputText = typeof geminiBody.output_text === "string" ? geminiBody.output_text : "";
    if (!outputText) return json({ error: "Gemini повернув порожню відповідь. Спробуй сформулювати запит інакше." }, 502);

    let result;
    try { result = JSON.parse(outputText); }
    catch { return json({ error: "Gemini повернув відповідь у неочікуваному форматі. Спробуй ще раз." }, 502); }

    const answer = cleanString(result.answer, 5000);
    const seen = new Set();
    const words = (Array.isArray(result.words) ? result.words : []).slice(0, 50).map(item => ({
      word: cleanString(item?.word, 120),
      transliteration: cleanString(item?.transliteration, 120),
      translation: cleanString(item?.translation, 200),
      example: cleanString(item?.example, 600),
      note: cleanString(item?.note, 300)
    })).filter(item => {
      const key = item.word.toLocaleLowerCase();
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    return json({ answer, words });
  } catch (error) {
    console.error("WaT Gemini function error:", error instanceof Error ? error.message : "Unknown error");
    return json({ error: error instanceof Error ? error.message.slice(0, 300) : "Внутрішня помилка Gemini." }, 500);
  }
};
