const MODEL = process.env.GEMINI_MODEL || "gemini-3.8-flash";
const DAILY_LIMIT = Math.max(1, Math.min(100, Number(process.env.WAT_AI_DAILY_REQUEST_LIMIT || 40)));
const MAX_PROMPT_LENGTH = 7000;

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
});

async function getAuthenticatedUser(request, supabaseUrl, publishableKey) {
  const authorization = request.headers.get("authorization") || "";
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (!match) return null;

  const response = await fetch(new URL("/auth/v1/user", supabaseUrl), {
    headers: { apikey: publishableKey, Authorization: `Bearer ${match[1]}` }
  });
  if (!response.ok) return null;
  const user = await response.json();
  return user?.id ? user : null;
}

async function reserveDailyUsage(supabaseUrl, serviceKey, userId) {
  const dayStart = new Date();
  dayStart.setUTCHours(0, 0, 0, 0);
  const query = new URL("/rest/v1/wat_ai_usage", supabaseUrl);
  query.searchParams.set("select", "id");
  query.searchParams.set("user_id", `eq.${userId}`);
  query.searchParams.set("created_at", `gte.${dayStart.toISOString()}`);
  query.searchParams.set("limit", String(DAILY_LIMIT));

  const headers = { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` };
  const countResponse = await fetch(query, { headers });
  if (!countResponse.ok) throw new Error("Не вдалося перевірити денний ліміт Gemini.");
  const rows = await countResponse.json();
  if (!Array.isArray(rows)) throw new Error("Некоректна відповідь лічильника Gemini.");
  if (rows.length >= DAILY_LIMIT) return false;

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
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;
  const geminiKey = process.env.GEMINI_API_KEY;

  if (!supabaseUrl || !publishableKey || !serviceKey || !geminiKey) {
    return json({ error: "Gemini ще не налаштовано на сервері Netlify. Перевір Environment variables." }, 503);
  }

  try {
    const user = await getAuthenticatedUser(request, supabaseUrl, publishableKey);
    if (!user) return json({ error: "Спочатку увійди до WaT." }, 401);

    let body;
    try { body = await request.json(); }
    catch { return json({ error: "Не вдалося прочитати запит." }, 400); }

    const prompt = typeof body?.prompt === "string" ? body.prompt.trim() : "";
    if (!prompt) return json({ error: "Запит для Gemini порожній." }, 400);
    if (prompt.length > MAX_PROMPT_LENGTH) return json({ error: "Запит завеликий. Скороти його." }, 413);

    const allowed = await reserveDailyUsage(supabaseUrl, serviceKey, user.id);
    if (!allowed) return json({ error: `Досягнуто денного ліміту WaT: ${DAILY_LIMIT} запитів Gemini. Спробуй завтра.` }, 429);

    const googleResponse = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(MODEL)}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": geminiKey },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{
              text: [
                "Ти — мовний помічник у WaT. Відповідай українською, якщо користувач не просить іншу мову.",
                "Будь точним і не вигадуй переклади чи правила.",
                "Коли запит просить створити словникові записи, повертай лише валідний JSON-масив об'єктів з полями term, translit, meaning, example, exampleTrans. Не додавай Markdown-обгортку.",
                "Для звичайних запитань відповідай звичайним текстом.",
                "Для білоруської використовуй нормативну кирилицю та літеру ў, де вона потрібна."
              ].join("\n")
            }]
          },
          contents: [{ role: "user", parts: [{ text: prompt }] }]
        })
      }
    );

    const googleData = await googleResponse.json().catch(() => ({}));
    if (!googleResponse.ok) {
      const message = googleData?.error?.message || "Gemini тимчасово не відповідає.";
      return json({ error: String(message).slice(0, 400) }, 502);
    }

    const answer = (googleData?.candidates?.[0]?.content?.parts || [])
      .map(part => typeof part.text === "string" ? part.text : "")
      .join("").trim();
    if (!answer) return json({ error: "Gemini повернув порожню відповідь." }, 502);
    return json({ text: answer });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Внутрішня помилка Gemini." }, 500);
  }
};
