const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json; charset=utf-8",
};

const DAILY_REQUEST_LIMIT = 50;
const MAX_PROMPT_LENGTH = 12000;

function jsonResponse(payload: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(payload), { status, headers: corsHeaders });
}

function readDefaultKey(raw: string | undefined): string {
  if (!raw) return "";
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object") {
      const values = Object.values(parsed);
      const preferred = (parsed as Record<string, unknown>).default;
      if (typeof preferred === "string" && preferred) return preferred;
      const first = values.find((value) => typeof value === "string" && value);
      return typeof first === "string" ? first : "";
    }
  } catch {
    // Legacy Supabase environment variables contain a plain string.
  }
  return raw;
}

function adminHeaders(serviceKey: string): Headers {
  const headers = new Headers({ apikey: serviceKey });
  // A new sb_secret key is not a JWT and must be sent only in the apikey header.
  if (!serviceKey.startsWith("sb_secret_")) {
    headers.set("Authorization", "Bearer " + serviceKey);
  }
  return headers;
}

async function authenticateUser(
  supabaseUrl: string,
  publishableKey: string,
  bearerToken: string,
): Promise<{ id: string } | null> {
  const response = await fetch(supabaseUrl + "/auth/v1/user", {
    headers: {
      apikey: publishableKey,
      Authorization: "Bearer " + bearerToken,
    },
  });
  if (!response.ok) return null;
  const user = await response.json();
  return typeof user?.id === "string" ? { id: user.id } : null;
}

async function reserveDailyUsage(
  supabaseUrl: string,
  serviceKey: string,
  userId: string,
): Promise<boolean> {
  const startOfDay = new Date();
  startOfDay.setUTCHours(0, 0, 0, 0);

  const query = new URLSearchParams({
    select: "id",
    user_id: "eq." + userId,
    created_at: "gte." + startOfDay.toISOString(),
    limit: String(DAILY_REQUEST_LIMIT),
  });
  const headers = adminHeaders(serviceKey);
  const check = await fetch(
    supabaseUrl + "/rest/v1/wat_ai_usage?" + query.toString(),
    { headers },
  );
  if (!check.ok) {
    console.error("WaT AI usage check failed:", check.status, await check.text());
    throw new Error("Не вдалося перевірити ліміт AI-запитів у Supabase.");
  }

  const rows = await check.json();
  if (!Array.isArray(rows)) {
    throw new Error("Supabase повернув некоректну відповідь щодо ліміту.");
  }
  if (rows.length >= DAILY_REQUEST_LIMIT) return false;

  headers.set("Content-Type", "application/json");
  headers.set("Prefer", "return=minimal");
  const insert = await fetch(supabaseUrl + "/rest/v1/wat_ai_usage", {
    method: "POST",
    headers,
    body: JSON.stringify({ user_id: userId }),
  });
  if (!insert.ok) {
    console.error("WaT AI usage insert failed:", insert.status, await insert.text());
    throw new Error("Не вдалося зберегти використання AI у Supabase.");
  }
  return true;
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (request.method !== "POST") {
    return jsonResponse({ error: "Метод не підтримується." }, 405);
  }

  try {
    const supabaseUrl = (Deno.env.get("SUPABASE_URL") || "").replace(/\/+$/, "");
    const publishableKey =
      readDefaultKey(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS")) ||
      Deno.env.get("SUPABASE_ANON_KEY") ||
      "";
    const serviceKey =
      readDefaultKey(Deno.env.get("SUPABASE_SECRET_KEYS")) ||
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ||
      "";
    const geminiApiKey = Deno.env.get("GEMINI_API_KEY") || "";
    const configuredModel = (Deno.env.get("GEMINI_MODEL") || "").trim();
    // Upgrade the retired default automatically; keep explicit model overrides.
    const model = !configuredModel || configuredModel === "gemini-2.5-flash"
      ? "gemini-3.5-flash-lite"
      : configuredModel;

    if (!supabaseUrl || !publishableKey || !serviceKey) {
      console.error("Missing required Supabase Edge Function environment variables.");
      return jsonResponse({ error: "Серверне підключення WaT ще не налаштоване." }, 503);
    }

    const authHeader = request.headers.get("Authorization") || "";
    const bearerMatch = authHeader.match(/^Bearer\s+(.+)$/i);
    if (!bearerMatch) {
      return jsonResponse({ error: "Потрібно увійти в акаунт WaT." }, 401);
    }
    const user = await authenticateUser(supabaseUrl, publishableKey, bearerMatch[1]);
    if (!user) {
      return jsonResponse({ error: "Сесія WaT недійсна або завершилася. Увійди знову." }, 401);
    }

    if (!geminiApiKey) {
      return jsonResponse({
        error: "На сервері ще не додано GEMINI_API_KEY. Додай його в Edge Functions → Secrets.",
      }, 503);
    }
    if (!/^[a-zA-Z0-9._-]+$/.test(model)) {
      return jsonResponse({ error: "У серверному налаштуванні GEMINI_MODEL неправильний формат." }, 500);
    }

    let body: { action?: unknown; prompt?: unknown };
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ error: "Запит має бути у форматі JSON." }, 400);
    }

    const action = body.action === "words" ? "words" : body.action === "chat" ? "chat" : null;
    const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
    if (!action) return jsonResponse({ error: "Невідомий тип AI-запиту." }, 400);
    if (!prompt || prompt.length > MAX_PROMPT_LENGTH) {
      return jsonResponse({ error: "Текст запиту порожній або завеликий." }, 400);
    }

    const allowed = await reserveDailyUsage(supabaseUrl, serviceKey, user.id);
    if (!allowed) {
      return jsonResponse({
        error: "Досягнуто денного ліміту: " + DAILY_REQUEST_LIMIT + " AI-запитів. Спробуй завтра.",
      }, 429);
    }

    const systemPrompt = action === "words"
      ? "Ти — помічник зі створення навчальних карток WaT. Відповідай лише коректним JSON у форматі, який просить користувач. Для перекладу використовуй українську."
      : "Ти — мовний репетитор WaT. Допомагай із вивченням мов, перекладом, граматикою та прикладами. За замовчуванням відповідай українською, пояснюй зрозуміло й не вигадуй мовні правила.";

    const generationConfig: Record<string, unknown> = {
      temperature: action === "words" ? 0.45 : 0.7,
      maxOutputTokens: action === "words" ? 1600 : 1200,
    };
    if (action === "words") generationConfig.responseMimeType = "application/json";

    const geminiResponse = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/" +
        encodeURIComponent(model) + ":generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": geminiApiKey,
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig,
        }),
      },
    );

    const geminiPayload = await geminiResponse.json().catch(() => ({}));
    if (!geminiResponse.ok) {
      const providerMessage = String(geminiPayload?.error?.message || "Немає додаткових деталей.")
        .replace(/\\s+/g, " ")
        .slice(0, 240);
      console.error("Gemini API request failed:", geminiResponse.status, providerMessage);
      if (geminiResponse.status === 429) {
        return jsonResponse({
          error: "Gemini тимчасово обмежив запити. Перевір квоту API-ключа та спробуй пізніше.",
        }, 429);
      }
      if (geminiResponse.status === 401 || geminiResponse.status === 403) {
        return jsonResponse({
          error: "Gemini не прийняв API-ключ. Перевір GEMINI_API_KEY у серверних Secrets.",
        }, 502);
      }
      if (geminiResponse.status === 404) {
        return jsonResponse({
          error: "Модель " + model + " недоступна: " + providerMessage,
        }, 502);
      }
      if (geminiResponse.status === 400) {
        return jsonResponse({
          error: "Gemini відхилив формат запиту: " + providerMessage,
        }, 502);
      }
      return jsonResponse({
        error: "Gemini тимчасово не зміг обробити запит. Спробуй ще раз.",
      }, 502);
    }

    const text = geminiPayload?.candidates?.[0]?.content?.parts
      ?.map((part: { text?: string }) => typeof part.text === "string" ? part.text : "")
      .join("")
      .trim();

    if (!text) {
      return jsonResponse({
        error: "Gemini повернув порожню відповідь. Спробуй переформулювати запит.",
      }, 502);
    }

    return jsonResponse({ text, model });
  } catch (error) {
    console.error("WaT Gemini Edge Function error:", error);
    return jsonResponse({
      error: error instanceof Error ? error.message : "Внутрішня помилка AI-сервера.",
    }, 500);
  }
});
