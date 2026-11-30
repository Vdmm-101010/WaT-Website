# WaT — Windows 7 Aero

Основний сайт WaT використовує оригінальний інтерфейс **WaT-Aero-Preview-v3.html**. Реєстрація та вхід працюють через Supabase Auth; словники й прогрес синхронізуються окремо для кожного користувача в `wat_user_data`.

## Netlify

Підключи репозиторій до Netlify. Збірка виконується командою `node scripts/build.mjs`, директорія публікації — `dist`; серверна функція Gemini розміщена в `netlify/functions/gemini.mjs` і не потрапляє до публічної збірки.

Додай у Netlify → Project configuration → Environment variables (для Functions):

- `GEMINI_API_KEY` — секретний ключ Google Gemini.
- `SUPABASE_URL` — `https://slranxzyjmihrbnijbad.supabase.co`.
- `SUPABASE_PUBLISHABLE_KEY` — publishable key цього Supabase-проєкту.
- `SUPABASE_SERVICE_ROLE_KEY` або `SUPABASE_SECRET_KEY` — серверний секретний ключ Supabase; ніколи не додавай його до фронтенду чи GitHub.
- `GEMINI_MODEL` — необов'язково, за замовчуванням `gemini-3.8-flash`.
- `WAT_AI_DAILY_REQUEST_LIMIT` — необов'язково, за замовчуванням 40.

Після додавання або зміни змінних виконай новий deploy. API-ключ Gemini не зберігається в браузері й не потрібен кожному користувачу окремо.

## Supabase

Основний проєкт: `language-dictionary` (`slranxzyjmihrbnijbad`).

Міграція `supabase/migrations/20261130_create_wat_user_data.sql` створює приватне сховище JSONB для стану WaT з RLS-політиками: користувач може читати та змінювати лише власний запис. Цю міграцію вже застосовано до основного проєкту.

У Supabase → Authentication → URL Configuration потрібно додати URL Netlify-сайту до Redirect URLs. Після цього користувач може зареєструватися через email і пароль; за ввімкненого підтвердження пошти треба перейти за посиланням із листа.

## Gemini та словники

AI чат і генератор слів надсилають запити через Netlify Function. Запит перевіряє сесію Supabase, має денний ліміт і повертає Gemini-відповідь до інтерфейсу Aero v3. Генератор очікує поля `term`, `translit`, `meaning`, `example`, `exampleTrans`; згенеровані записи можна додавати безпосередньо до вибраного словника.

Озвучення залишене системним через Web Speech API. Окрема адмін-панель аудіобібліотеки до основного сайту не підключається.
