import { SUPABASE_URL, SUPABASE_ANON_KEY, GEMINI_DEFAULT_MODEL } from './config.js';

const root = document.querySelector('#app');
const LANGUAGES = {
  Serbian:    { label: 'Сербська', native: 'Српски', code: 'sr', locale: 'sr-RS', flag: '🇷🇸', accent: 'rose' },
  Belarusian: { label: 'Білоруська', native: 'Беларуская', code: 'be', locale: 'be-BY', flag: 'by', accent: 'green' },
  English:    { label: 'Англійська', native: 'English', code: 'en', locale: 'en-GB', flag: '🇬🇧', accent: 'blue' },
  Ukrainian:  { label: 'Українська', native: 'Українська', code: 'uk', locale: 'uk-UA', flag: '🇺🇦', accent: 'blue' },
  Polish:     { label: 'Польська', native: 'Polski', code: 'pl', locale: 'pl-PL', flag: '🇵🇱', accent: 'rose' },
  German:     { label: 'Німецька', native: 'Deutsch', code: 'de', locale: 'de-DE', flag: '🇩🇪', accent: 'amber' },
  French:     { label: 'Французька', native: 'Français', code: 'fr', locale: 'fr-FR', flag: '🇫🇷', accent: 'blue' },
  Spanish:    { label: 'Іспанська', native: 'Español', code: 'es', locale: 'es-ES', flag: '🇪🇸', accent: 'amber' },
  Italian:    { label: 'Італійська', native: 'Italiano', code: 'it', locale: 'it-IT', flag: '🇮🇹', accent: 'green' },
  Portuguese: { label: 'Португальська', native: 'Português', code: 'pt', locale: 'pt-PT', flag: '🇵🇹', accent: 'green' },
  Czech:      { label: 'Чеська', native: 'Čeština', code: 'cs', locale: 'cs-CZ', flag: '🇨🇿', accent: 'blue' },
  Slovak:     { label: 'Словацька', native: 'Slovenčina', code: 'sk', locale: 'sk-SK', flag: '🇸🇰', accent: 'blue' },
  Croatian:   { label: 'Хорватська', native: 'Hrvatski', code: 'hr', locale: 'hr-HR', flag: '🇭🇷', accent: 'rose' },
  Bosnian:    { label: 'Боснійська', native: 'Bosanski', code: 'bs', locale: 'bs-BA', flag: '🇧🇦', accent: 'blue' },
  Bulgarian:  { label: 'Болгарська', native: 'Български', code: 'bg', locale: 'bg-BG', flag: '🇧🇬', accent: 'green' },
  Greek:      { label: 'Грецька', native: 'Ελληνικά', code: 'el', locale: 'el-GR', flag: '🇬🇷', accent: 'blue' },
  Turkish:    { label: 'Турецька', native: 'Türkçe', code: 'tr', locale: 'tr-TR', flag: '🇹🇷', accent: 'rose' },
  Japanese:   { label: 'Японська', native: '日本語', code: 'ja', locale: 'ja-JP', flag: '🇯🇵', accent: 'rose' },
  Korean:     { label: 'Корейська', native: '한국어', code: 'ko', locale: 'ko-KR', flag: '🇰🇷', accent: 'blue' },
  Chinese:    { label: 'Китайська', native: '中文', code: 'zh', locale: 'zh-CN', flag: '🇨🇳', accent: 'rose' },
};
const PRIMARY_LANGUAGES = ['Serbian', 'Belarusian', 'English'];
const DEFAULT_TRANSLATION_LANGUAGE = 'Ukrainian';
const PAGE_LABELS = {
  home: 'Головна', dictionaries: 'Мої словники', review: 'Повторення',
  progress: 'Мій прогрес', achievements: 'Досягнення', ai: 'AI-помічник', settings: 'Налаштування'
};
const DEMO_KEY = 'wat-demo-v1';
const THEME_KEY = 'wat-theme';
const IS_CONFIGURED = SUPABASE_URL.startsWith('https://') && !SUPABASE_URL.includes('YOUR_') && SUPABASE_ANON_KEY.length > 20 && !SUPABASE_ANON_KEY.includes('YOUR_');

let supabase = null;
let sessionUser = null;
let demoMode = false;
let state = {
  page: 'home', theme: localStorage.getItem(THEME_KEY) || 'light',
  dictionaries: [], words: [], activities: [], activeDictionaryId: null,
  search: '', aiMessages: [], reviewWordId: null, answerShown: false,
  aiBusy: false, toast: '',
};

const DEMO_DICTIONARIES = [
  { id: 'demo-sr', user_id: 'demo', name: 'Сербська', language: 'Serbian', language_code: 'sr', translation_language: 'Ukrainian', translation_language_code: 'uk', created_at: new Date().toISOString() },
  { id: 'demo-be', user_id: 'demo', name: 'Білоруська', language: 'Belarusian', language_code: 'be', translation_language: 'Ukrainian', translation_language_code: 'uk', created_at: new Date().toISOString() },
  { id: 'demo-en', user_id: 'demo', name: 'Англійська', language: 'English', language_code: 'en', translation_language: 'Ukrainian', translation_language_code: 'uk', created_at: new Date().toISOString() },
];
const DEMO_WORDS = [
  ['demo-sr','Здраво','Zdravo','Привіт','Zdravo, kako si?','Неформальне привітання.','Serbian'],
  ['demo-sr','Хвала','Hvala','Дякую','Хвала на помоћи.','','Serbian'],
  ['demo-sr','Молим','Molim','Будь ласка / прошу','Молим те, понови.','','Serbian'],
  ['demo-sr','Добро','Dobro','Добре','Све је добро.','','Serbian'],
  ['demo-be','Дзякуй','Dziakuj','Дякую','Дзякуй за дапамогу.','','Belarusian'],
  ['demo-be','Прывітанне','Pryvitannie','Привітання','Прывітанне, як справы?','','Belarusian'],
  ['demo-be','Калі ласка','Kali łaska','Будь ласка','Калі ласка, дапамажы мне.','','Belarusian'],
  ['demo-be','Вада','Vada','Вода','Я п’ю ваду.','','Belarusian'],
  ['demo-en','Hello','/həˈləʊ/','Привіт','Hello, how are you?','','English'],
  ['demo-en','Thank you','/ˈθæŋk juː/','Дякую','Thank you for your help.','','English'],
  ['demo-en','Please','/pliːz/','Будь ласка','Please, come in.','','English'],
  ['demo-en','Book','/bʊk/','Книжка','I am reading a book.','','English'],
].map((x, i) => ({ id: `demo-word-${i+1}`, dictionary_id: x[0], word: x[1], transliteration: x[2], translation: x[3], example: x[4], note: x[5], language: x[6], review_stage: i % 3, due_at: new Date(Date.now() - 86400000).toISOString(), created_at: new Date(Date.now() - (i + 1) * 3600000).toISOString(), last_reviewed: null }));

function esc(value = '') {
  return String(value).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
}
function uid() { return crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`; }
function langInfo(lang) { return LANGUAGES[lang] || LANGUAGES.English; }

const ICON_PATHS = {
  home: '<path d="m3 10 9-7 9 7"/><path d="M5 9v11h14V9"/><path d="M9 20v-6h6v6"/>',
  book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 1 4 17.5z"/><path d="M4 6h16M8 8h8M8 12h7"/>',
  repeat: '<path d="m17 2 4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15"/><path d="m7 22-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/>',
  chart: '<path d="M3 3v18h18"/><path d="M8 17v-3M13 17V5M18 17V9"/>',
  award: '<circle cx="12" cy="8" r="6"/><path d="m8.2 13-1 8 4.8-2.7 4.8 2.7-1-8"/>',
  sparkles: '<path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="m19 14 .9 2.1L22 17l-2.1.9L19 20l-.9-2.1L16 17l2.1-.9z"/>',
  settings: '<path d="M10.2 2.8h3.6l.7 2.1 1.7.8 2-.9 2.5 2.5-.9 2 .8 1.7 2.1.7v3.6l-2.1.7-.8 1.7.9 2-2.5 2.5-2-.9-1.7.8-.7 2.1h-3.6l-.7-2.1-1.7-.8-2 .9-2.5-2.5.9-2-.8-1.7-2.1-.7v-3.6l2.1-.7.8-1.7-.9-2 2.5-2.5 2 .9 1.7-.8z"/><circle cx="12" cy="12" r="3.1"/>',
  panel: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16M14 9l-2 3 2 3"/>',
  search: '<circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/>',
  logout: '<path d="M10 17l5-5-5-5"/><path d="M15 12H3"/><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6"/>',
  volume: '<path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>',
  edit: '<path d="m15 5 4 4"/><path d="m4 20 4-.8L19 8a2.1 2.1 0 0 0-3-3L5 16z"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6"/><path d="M10 11v5M14 11v5"/>',
  upload: '<path d="M12 16V4m-4 4 4-4 4 4"/><path d="M4 16v4h16v-4"/>',
  download: '<path d="M12 4v12m-4-4 4 4 4-4"/><path d="M4 18v2h16v-2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  flame: '<path d="M12 22c4 0 7-3 7-7 0-3-2-5-4-7 0 3-1 4-2 4 0-4-2-7-5-10 0 5-1 7-3 10-2 4 1 10 7 10Z"/><path d="M12 22c-2 0-3-1-3-3 0-1 1-3 2-4 0 2 1 3 2 3 1-1 1-2 1-3 2 2 2 5-2 7Z"/>',
  languages: '<path d="m5 8 6 6M4 14l7-7 2-3"/><path d="M2 5h12M7 2v3M12 21l5-12 5 12M14 17h6"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  moon: '<path d="M20.5 14A8.5 8.5 0 0 1 10 3.5 8.5 8.5 0 1 0 20.5 14Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'
};
function uiIcon(name, size = 20) {
  return `<svg class="ui-icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.05" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[name] || ICON_PATHS.sparkles}</svg>`;
}
function flagMarkup(lang) {
  const info = langInfo(lang);
  const vectorFlags = {
    Serbian: '<span class="language-flag language-flag-svg flag-serbia" role="img" aria-label="Прапор Сербії"><svg viewBox="0 0 36 24" xmlns="http://www.w3.org/2000/svg"><rect width="36" height="8" fill="#c6363c"/><rect y="8" width="36" height="8" fill="#0c4076"/><rect y="16" width="36" height="8" fill="#fff"/><path d="M8 6.2 12 7.4v4.2c0 2.2-1.6 3.6-4 4.8-2.4-1.2-4-2.6-4-4.8V7.4z" fill="#fff" stroke="#c6363c" stroke-width=".7"/><path d="M8 8.1v4.4M5.8 10.2h4.4" stroke="#c6363c" stroke-width=".9"/></svg></span>',
    Belarusian: '<span class="language-flag language-flag-svg flag-belarus" role="img" aria-label="Біло-червоно-білий прапор"><svg viewBox="0 0 36 24" xmlns="http://www.w3.org/2000/svg"><rect width="36" height="8" fill="#fff"/><rect y="8" width="36" height="8" fill="#e32636"/><rect y="16" width="36" height="8" fill="#fff"/></svg></span>',
    English: '<span class="language-flag language-flag-svg flag-uk" role="img" aria-label="Прапор Великої Британії"><svg viewBox="0 0 36 24" xmlns="http://www.w3.org/2000/svg"><rect width="36" height="24" fill="#012169"/><path d="M0 0 36 24M36 0 0 24" stroke="#fff" stroke-width="5"/><path d="M0 0 36 24M36 0 0 24" stroke="#c8102e" stroke-width="2"/><path d="M18 0v24M0 12h36" stroke="#fff" stroke-width="8"/><path d="M18 0v24M0 12h36" stroke="#c8102e" stroke-width="4"/></svg></span>'
  };
  if (vectorFlags[lang]) return vectorFlags[lang];
  return `<span class="language-flag flag-emoji" role="img" aria-label="Прапор: ${esc(info.label)}">${info.flag}</span>`;
}
function languageOptionsMarkup(selectedLanguage) {
  return Object.entries(LANGUAGES).map(([key, info]) => {
    const flag = info.flag === 'by' ? '◻️🟥◻️' : info.flag;
    return `<option value="${key}" ${key === selectedLanguage ? 'selected' : ''}>${flag} ${esc(info.label)}</option>`;
  }).join('');
}
function formatDate(date) {
  if (!date) return '—';
  return new Intl.DateTimeFormat('uk-UA', { day: 'numeric', month: 'short' }).format(new Date(date));
}
function todayStart() { const d = new Date(); d.setHours(0,0,0,0); return d; }
function isDue(word) { return !word.due_at || new Date(word.due_at) <= new Date(); }
function totalLearned() { return state.words.filter(w => Number(w.review_stage || 0) >= 2).length; }
function reviewedCount() { return state.activities.filter(a => a.action === 'word_reviewed' || a.action === 'word_learned').length; }
function showToast(message) {
  state.toast = message;
  const old = document.querySelector('.toast');
  if (old) old.remove();
  const node = document.createElement('div'); node.className = 'toast'; node.textContent = message; document.body.append(node);
  setTimeout(() => node.remove(), 2600);
}
function saveDemo() {
  localStorage.setItem(DEMO_KEY, JSON.stringify({ dictionaries: state.dictionaries, words: state.words, activities: state.activities }));
}
function loadDemo() {
  const saved = localStorage.getItem(DEMO_KEY);
  if (saved) {
    try {
      const data = JSON.parse(saved);
      state.dictionaries = data.dictionaries || [...DEMO_DICTIONARIES];
      state.words = data.words || [...DEMO_WORDS];
      state.activities = data.activities || [];
      return;
    } catch { /* damaged local cache: restore example data */ }
  }
  state.dictionaries = [...DEMO_DICTIONARIES];
  state.words = [...DEMO_WORDS];
  state.activities = [];
  saveDemo();
}
async function init() {
  if (IS_CONFIGURED) {
    try {
      const { createClient } = await import('https://esm.sh/@supabase/supabase-js@2');
      supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        sessionUser = session.user;
        await loadCloudData();
      }
      supabase.auth.onAuthStateChange(async (_event, session) => {
        sessionUser = session?.user || null;
        if (sessionUser) {
          demoMode = false;
          await loadCloudData();
        } else if (!demoMode) {
          state.dictionaries = []; state.words = []; state.activities = [];
        }
        render();
      });
    } catch (error) {
      console.error(error);
      showToast('Не вдалося під’єднати Supabase. Перевір інтернет і конфігурацію.');
    }
  }
  render();
}

async function loadCloudData() {
  if (!supabase || !sessionUser) return;
  const userId = sessionUser.id;
  const [dictRes, wordRes, activityRes] = await Promise.all([
    supabase.from('dictionaries').select('*').eq('user_id', userId).order('created_at'),
    supabase.from('words').select('*').eq('user_id', userId).order('created_at', { ascending: false }),
    supabase.from('activities').select('*').eq('user_id', userId).order('created_at', { ascending: false }).limit(500),
  ]);
  if (dictRes.error || wordRes.error || activityRes.error) {
    console.error(dictRes.error || wordRes.error || activityRes.error);
    showToast('Помилка читання даних. Перевір, чи виконаний schema.sql у Supabase.');
    return;
  }
  state.dictionaries = dictRes.data || [];
  state.words = wordRes.data || [];
  state.activities = activityRes.data || [];
  if (!state.dictionaries.length) {
    const defaults = PRIMARY_LANGUAGES.map(language => {
      const info = langInfo(language);
      return { user_id: userId, name: info.label, language, language_code: info.code, translation_language: DEFAULT_TRANSLATION_LANGUAGE, translation_language_code: langInfo(DEFAULT_TRANSLATION_LANGUAGE).code };
    });
    const { data, error } = await supabase.from('dictionaries').insert(defaults).select();
    if (!error) state.dictionaries = data || [];
  }
}

function setTheme(theme) {
  state.theme = theme;
  localStorage.setItem(THEME_KEY, theme);
  document.documentElement.dataset.theme = theme;
  render();
}

function loginView() {
  const configured = IS_CONFIGURED && supabase;
  return `
    <main class="auth-screen">
      <div class="auth-card">
        <div class="auth-logo"><span class="brand-mark">W</span><span>WaT</span></div>
        <div class="auth-art"><div class="orbit orbit-one"></div><div class="orbit orbit-two"></div><div class="auth-book">A<span>Я</span></div><span class="float-word float-one">Здраво</span><span class="float-word float-two">Hello</span><span class="float-word float-three">Дзякуй</span></div>
        <div class="auth-copy"><p class="eyebrow">ТВІЙ МОВНИЙ ПРОСТІР</p><h1>Слова, які залишаються з тобою.</h1><p class="muted">Збирай власні словники, повторюй вивчене та відстежуй свій прогрес в одному місці.</p></div>
        ${configured ? `<button class="btn btn-primary btn-wide" data-action="sign-in"><span class="google-g">G</span> Зареєструватися / увійти через Google</button><p class="auth-foot">Перший вхід створить акаунт автоматично. Наступні входи відкриватимуть твій особистий WaT.</p>` : `<div class="setup-notice"><strong>Потрібно підключити Supabase</strong><p>Підключення авторизації ще не налаштоване.</p></div>`}
        <button class="btn btn-secondary btn-wide" data-action="demo">Переглянути демоверсію</button>
        <p class="auth-foot">Сербська · Беларуская · English</p>
      </div>
    </main>`;
}

function navItem(key, icon) {
  return `<button class="nav-item ${state.page === key ? 'active' : ''}" data-action="navigate" data-page="${key}" title="${PAGE_LABELS[key]}"><span class="nav-glyph">${uiIcon(icon, 21)}</span><span>${PAGE_LABELS[key]}</span>${key === 'review' && dueWords().length ? `<span class="nav-count">${dueWords().length}</span>` : ''}</button>`;
}
function shellView() {
  const displayName = sessionUser?.user_metadata?.full_name || sessionUser?.email?.split('@')[0] || 'Вадиме';
  const avatar = sessionUser?.user_metadata?.avatar_url;
  const activeDict = state.dictionaries.find(d => d.id === state.activeDictionaryId);
  return `
    <div class="app-shell">
      <aside class="sidebar">
        <div class="sidebar-brand"><span class="brand-mark">W</span><span class="brand-name">WaT</span><button class="icon-btn sidebar-collapse" title="Згорнути меню" aria-label="Згорнути меню" data-action="collapse-sidebar">${uiIcon('panel', 20)}</button></div>
        <div class="side-section-label">ГОЛОВНЕ МЕНЮ</div>
        <nav class="main-nav">${navItem('home','home')}${navItem('dictionaries','book')}${navItem('review','repeat')}${navItem('progress','chart')}${navItem('achievements','award')}${navItem('ai','sparkles')}</nav>
        <div class="sidebar-bottom"><div class="side-section-label">ПЕРСОНАЛІЗАЦІЯ</div>${navItem('settings','settings')}<button class="theme-toggle" type="button" data-action="toggle-theme" aria-label="Перемкнути тему" aria-pressed="${state.theme === 'dark'}"><span class="nav-glyph">${state.theme === 'dark' ? uiIcon('sun', 19) : uiIcon('moon', 19)}</span><span>${state.theme === 'dark' ? 'Світла тема' : 'Темна тема'}</span><span class="toggle-track ${state.theme === 'dark' ? 'is-on' : ''}" aria-hidden="true"><i></i></span></button><div class="sidebar-user">${avatar ? `<img class="avatar" src="${esc(avatar)}" alt="">` : `<span class="avatar avatar-initial">${esc(displayName.slice(0,1).toUpperCase())}</span>`}<span class="user-meta"><strong>${esc(displayName)}</strong><small>${demoMode ? 'Демо-режим' : 'Особистий простір'}</small></span><button class="signout-btn" data-action="sign-out" title="${demoMode ? 'Вийти з демо' : 'Вийти'}">${uiIcon('logout', 18)}<span>Вийти</span></button></div></div>
      </aside>
      <main class="main-area">
        <header class="topbar"><div class="breadcrumbs"><span>WaT</span><span class="crumb-divider">/</span><strong>${PAGE_LABELS[state.page]}</strong>${activeDict && state.page === 'dictionaries' ? `<span class="crumb-divider">/</span><span>${esc(activeDict.name)}</span>` : ''}</div><div class="topbar-actions"><label class="global-search"><span>${uiIcon('search', 19)}</span><input type="search" id="global-search" placeholder="Пошук слова або перекладу…" value="${esc(state.search)}"></label><div class="top-avatar">${avatar ? `<img src="${esc(avatar)}" alt="">` : esc(displayName.slice(0,1).toUpperCase())}</div></div></header>
        <div class="page-wrap">${renderPage()}</div>
      </main>
    </div>
    <div id="modal-root"></div>
    ${state.toast ? `<div class="toast">${esc(state.toast)}</div>` : ''}`;
}

function pageHeader(eyebrow, title, subtitle, action = '') {
  return `<div class="page-heading"><div><p class="eyebrow">${eyebrow}</p><h1>${title}</h1><p class="muted">${subtitle}</p></div>${action}</div>`;
}
function statCard(label, value, note, glyph, variant = '') {
  const icons = { '▤':'book', '✓':'check', '◷':'clock', '✦':'flame' };
  return `<article class="stat-card"><div class="stat-top"><span>${label}</span><span class="stat-icon ${variant}">${uiIcon(icons[glyph] || 'sparkles', 22)}</span></div><div class="stat-value">${value}</div><div class="stat-note">${note}</div></article>`;
}
function dueWords() { return state.words.filter(isDue).sort((a,b) => new Date(a.due_at || 0) - new Date(b.due_at || 0)); }
function getStreak() {
  const activeDays = new Set(state.activities.map(a => new Date(a.created_at).toDateString()));
  if (!activeDays.size) return 0;
  let count = 0; const date = todayStart();
  if (!activeDays.has(date.toDateString())) date.setDate(date.getDate() - 1);
  while (activeDays.has(date.toDateString())) { count++; date.setDate(date.getDate() - 1); }
  return count;
}
function weekActivity() {
  const days = ['Нд','Пн','Вт','Ср','Чт','Пт','Сб'];
  return Array.from({ length: 7 }, (_, index) => {
    const d = new Date(); d.setHours(0,0,0,0); d.setDate(d.getDate() - (6-index));
    const value = state.activities.filter(a => new Date(a.created_at).toDateString() === d.toDateString()).length;
    return { label: days[d.getDay()], value };
  });
}
function renderHome() {
  const due = dueWords().length;
  const days = weekActivity();
  const max = Math.max(1, ...days.map(x => x.value));
  const recent = [...state.words].sort((a,b) => new Date(b.created_at) - new Date(a.created_at)).slice(0,5);
  return `${pageHeader('ГОЛОВНА', `Привіт${sessionUser?.user_metadata?.given_name ? ', ' + esc(sessionUser.user_metadata.given_name) : ''}!`, 'Продовжуй у своєму темпі. Кожне нове слово — це маленький крок уперед.', `<button class="btn btn-primary" data-action="navigate" data-page="dictionaries">＋ Додати слово</button>`)}
    <section class="stats-grid">${statCard('Усього слів', state.words.length, 'У твоїх словниках', '▤','violet')}${statCard('Вже вивчено', totalLearned(), 'Закріплені слова', '✓','green')}${statCard('До повторення', due, due ? 'Час освіжити пам’ять' : 'Поки все повторено', '◷','amber')}${statCard('Серія навчання', `${getStreak()} дн.`, 'Дні з активністю поспіль', '✦','blue')}</section>
    <section class="home-grid"><article class="panel activity-panel"><div class="panel-heading"><div><h2>Активність</h2><p class="muted">Твоя навчальна активність за останні 7 днів</p></div><span class="soft-badge">ОСТАННІЙ ТИЖДЕНЬ</span></div><div class="bar-chart">${days.map(d => `<div class="bar-col"><span class="bar-number">${d.value || ''}</span><div class="bar-track"><i style="height:${Math.max(d.value ? 14 : 4, d.value/max*100)}%"></i></div><span class="bar-label">${d.label}</span></div>`).join('')}</div><div class="chart-legend"><span><i></i> Дії у словнику та повторення</span><strong>${state.activities.length} дій загалом</strong></div></article>
    <article class="panel focus-panel"><div class="panel-heading"><div><h2>Час повторити</h2><p class="muted">Не дай словам забутися</p></div><span class="focus-icon">${uiIcon('clock', 25)}</span></div><div class="focus-number">${due}</div><p class="muted">${due ? 'слів чекають на повторення' : 'Наразі немає слів для повторення'}</p><button class="btn btn-primary btn-wide" data-action="navigate" data-page="review" ${due ? '' : 'disabled'}>Почати повторення <span>→</span></button><div class="focus-foot"><span class="dot dot-green"></span> Твій темп — твоя перевага</div></article></section>
    <section class="panel recent-panel"><div class="panel-heading"><div><h2>Нещодавно додані слова</h2><p class="muted">Останні слова у твоїх словниках</p></div><button class="text-button" data-action="navigate" data-page="dictionaries">Усі словники <span>→</span></button></div>${recent.length ? `<div class="recent-list">${recent.map(w => { const dict = state.dictionaries.find(d=>d.id===w.dictionary_id); return `<div class="recent-row"><div class="recent-word">${esc(w.word)}</div><div class="recent-translation">${esc(w.translation || 'Без перекладу')}</div><span class="language-pill">${dict ? `${flagMarkup(dict.language)} ${esc(langInfo(dict.language).label)}` : esc(w.language || '')}</span><span class="recent-date">${formatDate(w.created_at)}</span><button class="icon-btn row-speak" data-action="speak" data-word-id="${w.id}" title="Прослухати" aria-label="Прослухати">${uiIcon('volume', 20)}</button></div>`; }).join('')}</div>` : emptyState('Тут поки порожньо','Додай перше слово до свого словника.','＋ Додати слово','navigate','dictionaries')}</section>`;
}
function renderGlobalSearchResults() {
  const q = state.search.toLowerCase().trim();
  const results = state.words.filter(w => [w.word,w.transliteration,w.translation,w.example,w.note].some(v => String(v || '').toLowerCase().includes(q)));
  if (!results.length) return `<div class="panel"><div class="empty-state"><div class="empty-illustration">⌕</div><h3>Нічого не знайдено</h3><p>Спробуй інше слово або переклад.</p></div></div>`;
  return `<section class="panel dictionary-panel"><div class="dictionary-toolbar"><span class="muted">Знайдено ${results.length} ${wordWord(results.length)}</span><button class="text-button" data-action="clear-search">Очистити пошук ×</button></div><div class="table-wrap"><table class="word-table"><thead><tr><th>Слово</th><th>Мова</th><th>Транслітерація</th><th>Переклад</th><th>Словник</th></tr></thead><tbody>${results.map(w => { const d=state.dictionaries.find(x=>x.id===w.dictionary_id); return `<tr><td class="word-main"><strong>${esc(w.word)}</strong></td><td>${d?`${flagMarkup(d.language)} ${esc(langInfo(d.language).label)}`:'—'}</td><td class="translit-cell">${esc(w.transliteration||'—')}</td><td class="translation-cell">${esc(w.translation||'—')}</td><td><button class="text-button" data-action="open-dictionary" data-id="${w.dictionary_id}">${esc(d?.name||'Відкрити')} →</button></td></tr>`; }).join('')}</tbody></table></div></section>`;
}
function renderDictionaryCards() {
  if (state.search.trim()) return `${pageHeader('РЕЗУЛЬТАТИ ПОШУКУ', 'Результати пошуку', `Пошук за запитом «${esc(state.search)}»`, `<button class="btn btn-secondary" data-action="clear-search">Очистити</button>`)}<div id="global-results">${renderGlobalSearchResults()}</div>`;
  const grouped = PRIMARY_LANGUAGES.map(lang => {
    const info = langInfo(lang);
    const dictionaries = state.dictionaries.filter(d => d.language === lang);
    const count = state.words.filter(w => dictionaries.some(d => d.id === w.dictionary_id)).length;
    return `<article class="language-card"><div class="language-card-top"><div class="language-icon ${info.accent}">${flagMarkup(lang)}</div></div><div class="language-card-title"><h3>${info.label}</h3><p>${info.native}</p></div><div class="language-card-bottom"><span>${count} ${wordWord(count)}</span><span>${dictionaries.length} ${dictionaries.length === 1 ? 'словник' : 'словники'}</span></div><button class="btn btn-primary btn-wide" data-action="open-language" data-language="${lang}">Відкрити словник <span>→</span></button></article>`;
  }).join('');
  const primaryIds = PRIMARY_LANGUAGES.map(lang => state.dictionaries.find(d => d.language === lang)?.id).filter(Boolean);
  const custom = state.dictionaries.filter(d => !primaryIds.includes(d.id));
  return `${pageHeader('МОЇ СЛОВНИКИ','Мої словники','Усі твої слова зібрані в одному просторі.',`<button class="btn btn-primary" data-action="new-dictionary">＋ Створити словник</button>`)}
    <div class="language-cards">${grouped}</div>
    ${custom.length ? `<section class="panel custom-dicts"><div class="panel-heading"><h2>Інші словники</h2></div><div class="custom-dict-list">${custom.map(d=>`<button class="custom-dict-row" data-action="open-dictionary" data-id="${d.id}"><span class="custom-dict-icon">${flagMarkup(d.language)}</span><span><strong>${esc(d.name)}</strong><small>${flagMarkup(d.translation_language || DEFAULT_TRANSLATION_LANGUAGE)} Переклад: ${langInfo(d.translation_language || DEFAULT_TRANSLATION_LANGUAGE).label} · ${state.words.filter(w=>w.dictionary_id===d.id).length} слів</small></span><b>→</b></button>`).join('')}</div></section>` : ''}
    <div class="dictionary-tip"><span class="tip-icon">✦</span><div><strong>Маленька порада</strong><p>Додавай приклади до нових слів — так легше пригадувати їх у контексті.</p></div></div>`;
}
function wordWord(n) { if (n % 10 === 1 && n % 100 !== 11) return 'слово'; if ([2,3,4].includes(n%10) && ![12,13,14].includes(n%100)) return 'слова'; return 'слів'; }
function emptyState(title, body, button, action, page) { return `<div class="empty-state"><div class="empty-illustration">✧</div><h3>${title}</h3><p>${body}</p>${button ? `<button class="btn btn-primary" data-action="${action}" data-page="${page}">${button}</button>` : ''}</div>`; }
function renderDictionaryDetail(dict) {
  const info = langInfo(dict.language);
  const list = state.words.filter(w => w.dictionary_id === dict.id).filter(w => {
    const q = state.search.toLowerCase().trim();
    return !q || [w.word,w.transliteration,w.translation,w.example,w.note].some(v => String(v || '').toLowerCase().includes(q));
  });
  return `${pageHeader(`${info.label.toUpperCase()} / PERSONAL DICTIONARY`, `${flagMarkup(dict.language)} ${esc(dict.name)}`, `${info.native} · ${state.words.filter(w => w.dictionary_id === dict.id).length} слів · Переклад: ${langInfo(dict.translation_language || DEFAULT_TRANSLATION_LANGUAGE).label}`, `<div class="heading-actions"><button class="btn btn-secondary" data-action="open-import">⇧ Імпорт</button><button class="btn btn-primary" data-action="add-word">＋ Додати слово</button></div>`)}
    <section class="panel dictionary-panel"><div class="dictionary-toolbar"><div class="search-field"><span>${uiIcon('search', 19)}</span><input type="search" id="word-search" placeholder="Знайти слово або переклад…" value="${esc(state.search)}"></div><div class="toolbar-right"><select id="word-sort" class="select-control"><option value="new">Спочатку нові</option><option value="old">Спочатку старі</option><option value="az">За алфавітом</option></select><button class="icon-btn export-btn" data-action="export-csv" title="Експортувати CSV" aria-label="Експортувати CSV">${uiIcon('download', 19)}</button></div></div>
    <div class="table-wrap"><table class="word-table"><thead><tr><th>Слово</th><th>Транслітерація</th><th>Переклад</th><th>Приклад</th><th class="actions-head">Дії</th></tr></thead><tbody id="words-tbody">${renderWordRows(list)}</tbody></table></div>
    <div class="table-footer"><span>Показано ${list.length} із ${state.words.filter(w=>w.dictionary_id===dict.id).length} слів</span><span>Словник WaT <i class="footer-dot"></i></span></div></section>
    <div class="dictionary-tip"><span class="tip-icon">✦</span><div><strong>Твій словник росте</strong><p>Регулярно повторюй слова, щоб переносити їх у довготривалу пам’ять.</p></div></div>`;
}
function renderWordRows(words) {
  if (!words.length) return `<tr><td colspan="5"><div class="table-empty"><span>✧</span><strong>Слів поки немає</strong><small>Додай слово або імпортуй список із тексту.</small><button class="btn btn-primary btn-small" data-action="add-word">＋ Додати перше слово</button></div></td></tr>`;
  let sort = document.querySelector('#word-sort')?.value || 'new';
  const sorted = [...words];
  if (sort === 'old') sorted.sort((a,b)=>new Date(a.created_at)-new Date(b.created_at));
  if (sort === 'az') sorted.sort((a,b)=>a.word.localeCompare(b.word));
  return sorted.map(w => `<tr><td class="word-main"><strong>${esc(w.word)}</strong>${w.note ? `<small class="word-note">${esc(w.note)}</small>` : ''}</td><td class="translit-cell">${esc(w.transliteration || '—')}</td><td class="translation-cell">${esc(w.translation || '—')}</td><td class="example-cell">${esc(w.example || '—')}</td><td><div class="row-actions"><button class="icon-btn row-speak" title="Прослухати" aria-label="Прослухати" data-action="speak" data-word-id="${w.id}">${uiIcon('volume', 20)}</button><button class="icon-btn" title="Редагувати" aria-label="Редагувати" data-action="edit-word" data-word-id="${w.id}">${uiIcon('edit', 19)}</button><button class="icon-btn danger-hover" title="Видалити" aria-label="Видалити" data-action="delete-word" data-word-id="${w.id}">${uiIcon('trash', 19)}</button></div></td></tr>`).join('');
}
function renderDictionaries() {
  if (state.activeDictionaryId) {
    const dict = state.dictionaries.find(d => d.id === state.activeDictionaryId);
    if (dict) return `<button class="back-link" data-action="back-dictionaries">← Усі словники</button>${renderDictionaryDetail(dict)}`;
    state.activeDictionaryId = null;
  }
  return renderDictionaryCards();
}
function renderReview() {
  const due = dueWords();
  const card = due.find(w => w.id === state.reviewWordId) || due[0];
  state.reviewWordId = card?.id || null;
  if (!card) return `${pageHeader('ІНТЕРВАЛЬНЕ ПОВТОРЕННЯ','Повторення','Закріплюй слова невеликими підходами.')}${emptyState('Усе повторено!','На цей момент немає слів, які потребують повторення. Можеш додати нові слова або повернутися пізніше.', 'Перейти до словників','navigate','dictionaries')}`;
  const dict = state.dictionaries.find(d=>d.id===card.dictionary_id);
  return `${pageHeader('ІНТЕРВАЛЬНЕ ПОВТОРЕННЯ','Час пригадати','Перевір, чи пам’ятаєш значення слова. Не поспішай.')}
    <section class="review-layout"><div class="review-progress-line"><span>Слів у черзі</span><strong>${due.length}</strong></div><article class="review-card"><div class="review-card-top"><span class="language-pill">${dict ? `${flagMarkup(dict.language)} ${langInfo(dict.language).label}` : 'Словник'}</span><span class="review-index">${Math.max(1,due.findIndex(w=>w.id===card.id)+1)} / ${due.length}</span></div><div class="review-word">${esc(card.word)}</div>${card.transliteration ? `<div class="review-translit">${esc(card.transliteration)}</div>` : ''}<button class="sound-button" data-action="speak" data-word-id="${card.id}">${uiIcon('volume', 21)}<span>Прослухати</span></button>
    ${state.answerShown ? `<div class="review-answer"><div class="answer-divider"></div><span class="answer-label">ПЕРЕКЛАД</span><h2>${esc(card.translation || 'Переклад не доданий')}</h2>${card.example ? `<p class="answer-example">${esc(card.example)}</p>` : ''}${card.note ? `<p class="answer-note">${esc(card.note)}</p>` : ''}</div><div class="review-actions"><button class="btn btn-secondary" data-action="review-again" data-word-id="${card.id}">Ще раз</button><button class="btn btn-primary" data-action="review-known" data-word-id="${card.id}">Знаю слово ✓</button></div>` : `<button class="btn btn-primary btn-wide reveal-btn" data-action="reveal-answer">Показати переклад</button>`}</article><p class="review-hint">Порада: намагайся згадати переклад до того, як відкриєш відповідь.</p></section>`;
}
function renderProgress() {
  const days = weekActivity(); const max = Math.max(1,...days.map(d=>d.value));
  const activeLanguages = [...new Set(state.dictionaries.map(d => d.language))];
  const langStats = activeLanguages.map(lang => {
    const info = langInfo(lang);
    const ids = state.dictionaries.filter(d=>d.language===lang).map(d=>d.id);
    const count = state.words.filter(w=>ids.includes(w.dictionary_id)).length;
    const learned = state.words.filter(w=>ids.includes(w.dictionary_id) && Number(w.review_stage)>=2).length;
    return `<div class="language-progress-row"><div class="progress-lang-icon">${flagMarkup(lang)}</div><div class="progress-lang-info"><strong>${info.label}</strong><small>${count} ${wordWord(count)} · ${learned} вивчено</small><div class="progress-track"><i style="width:${count ? learned/count*100 : 0}%"></i></div></div><b>${count ? Math.round(learned/count*100) : 0}%</b></div>`;
  }).join('');
  return `${pageHeader('АНАЛІТИКА НАВЧАННЯ','Мій прогрес','Подивись, як змінюється твій словниковий запас.')}
    <div class="progress-stats">${statCard('Усього слів',state.words.length,'У всіх словниках','▤','violet')}${statCard('Повторень',reviewedCount(),'Зафіксовані сесії','◷','blue')}${statCard('Вивчено',totalLearned(),'Закріплені слова','✓','green')}</div>
    <div class="progress-grid"><section class="panel"><div class="panel-heading"><div><h2>Твоя активність</h2><p class="muted">Останні 7 днів</p></div></div><div class="bar-chart large-chart">${days.map(d=>`<div class="bar-col"><span class="bar-number">${d.value || ''}</span><div class="bar-track"><i style="height:${Math.max(d.value?14:4,d.value/max*100)}%"></i></div><span class="bar-label">${d.label}</span></div>`).join('')}</div></section><section class="panel"><div class="panel-heading"><div><h2>За мовами</h2><p class="muted">Розподіл вивчених слів</p></div></div><div class="language-progress-list">${langStats}</div></section></div>`;
}
function renderAchievements() {
  const checks = [
    ['first','Перший крок','Додай своє перше слово.',state.words.length>=1,'sparkles'],
    ['ten','Словниковий запас','Збери 10 слів у словниках.',state.words.length>=10,'book'],
    ['fifty','П’ятдесят слів','Додай 50 слів.',state.words.length>=50,'award'],
    ['repeat','Повернення до знань','Повтори 10 слів.',reviewedCount()>=10,'repeat'],
    ['languages','Поліглотський старт','Створи словники трьох мов.',PRIMARY_LANGUAGES.every(l=>state.dictionaries.some(d=>d.language===l)),'languages'],
    ['streak','Тиждень практики','Навчайся 7 днів поспіль.',getStreak()>=7,'flame'],
  ];
  const earned = checks.filter(c=>c[3]).length;
  return `${pageHeader('ДОСЯГНЕННЯ','Досягнення','Невеликі цілі, з яких складається великий результат.')}
    <section class="achievement-summary panel"><div class="achievement-medal">✧</div><div><p class="eyebrow">ТВОЇ РЕЗУЛЬТАТИ</p><h2>${earned} із ${checks.length} досягнень</h2><p class="muted">Продовжуй навчання, щоб відкрити наступні нагороди.</p><div class="progress-track achievement-track"><i style="width:${earned/checks.length*100}%"></i></div></div><strong>${Math.round(earned/checks.length*100)}%</strong></section>
    <div class="achievement-grid">${checks.map(c=>`<article class="achievement-card ${c[3]?'unlocked':''}"><div class="achievement-symbol">${uiIcon(c[4], 36)}</div><span class="achievement-status">${c[3]?'ВІДКРИТО':'ЩЕ ЗАКРИТЕ'}</span><h3>${c[1]}</h3><p>${c[2]}</p>${c[3]?'<span class="earned-label">✓ Отримано</span>':'<span class="locked-label">Продовжуй рухатися</span>'}</article>`).join('')}</div>`;
}
function renderAIMessage(message, index) {
  const entries = Array.isArray(message.words) ? message.words : [];
  const importBlock = message.role === 'assistant' && entries.length
    ? `<div class="ai-word-batch">
        <div class="ai-word-batch-head"><strong>${entries.length} записів для словника</strong><span>${message.imported ? 'Уже додано' : 'Можна імпортувати'}</span></div>
        <div class="ai-word-preview">${entries.slice(0, 5).map(item => `<div><strong>${esc(item.word)}</strong><span>${esc(item.translation || '')}</span></div>`).join('')}${entries.length > 5 ? `<small>І ще ${entries.length - 5} записів</small>` : ''}</div>
        <button class="btn btn-primary btn-small" data-action="import-ai-words" data-message-index="${index}" ${message.imported ? 'disabled' : ''}>${message.imported ? 'Додано до словника' : 'Додати до мого словника'}</button>
      </div>`
    : '';
  return `<div class="chat-message ${message.role}">
    <div class="message-avatar">${message.role === 'user' ? 'В' : '✦'}</div>
    <div class="message-content">
      <div class="message-bubble">${esc(message.text).replace(/\n/g, '<br>')}</div>
      ${importBlock}
    </div>
  </div>`;
}
function renderAI() {
  const aiAvailable = Boolean(sessionUser && !demoMode);
  const messages = state.aiMessages.length
    ? state.aiMessages.map(renderAIMessage).join('')
    : `<div class="ai-welcome"><div class="ai-welcome-icon">✦</div><h2>Привіт! Чим допомогти?</h2><p>Можу пояснити граматику, скласти приклади або підготувати набір слів, який можна одразу додати до твого словника.</p><div class="prompt-chips">
      <button data-action="ai-prompt" data-prompt="Поясни різницю між сербськими словами здраво та добар дан.">Поясни різницю між словами</button>
      <button data-action="ai-prompt" data-prompt="Підготуй 10 базових сербських слів для мого словника: латинська транслітерація, український переклад, короткий природний приклад і нотатка.">Створи 10 слів для словника</button>
      <button data-action="ai-prompt" data-prompt="Допоможи скласти 5 природних речень англійською зі словом learn.">Склади приклади</button>
    </div></div>`;
  return `${pageHeader('МОВНИЙ ПОМІЧНИК','AI-помічник','Пояснення, приклади та імпорт готових наборів слів.',`<span class="soft-badge ai-status">${aiAvailable ? 'GEMINI ЧЕРЕЗ СЕРВЕР' : 'ПОТРІБЕН ВХІД'}</span>`)}
    <section class="ai-layout"><div class="panel ai-chat-panel">
      <div class="ai-chat-head"><div class="ai-avatar">✦</div><div><strong>Мовний помічник WaT</strong><small><span class="dot ${aiAvailable ? 'dot-green' : 'dot-amber'}"></span> ${aiAvailable ? 'Готовий допомагати' : 'Увійди, щоб користуватися Gemini'}</small></div><span class="ai-model-tag">Gemini</span></div>
      <div class="ai-messages" id="ai-messages">${messages}</div>
      <form id="ai-form" class="ai-input-row"><textarea id="ai-prompt-input" rows="1" placeholder="${aiAvailable ? 'Напиши запитання або попроси підготувати слова…' : 'Спочатку увійди в WaT'}" ${aiAvailable && !state.aiBusy ? '' : 'disabled'}></textarea><button class="btn btn-primary ai-send" type="submit" ${aiAvailable && !state.aiBusy ? '' : 'disabled'}>${state.aiBusy ? '…' : '↑'}</button></form>
      <div class="ai-disclaimer">Коли просиш створити список слів, Gemini готує структуровані записи для WaT. Перед імпортом можна вибрати словник.</div>
    </div>
    <aside class="panel ai-side-panel"><div class="panel-heading"><h3>Що можна запитати</h3></div>
      <div class="ai-suggestion"><span>01</span><div><strong>Пояснити граматику</strong><p>Розібрати відмінки, часи та конструкції.</p></div></div>
      <div class="ai-suggestion"><span>02</span><div><strong>Знайти приклади</strong><p>Побачити слово у природних реченнях.</p></div></div>
      <div class="ai-suggestion"><span>03</span><div><strong>Підготувати словник</strong><p>Слова, транслітерація, переклад, приклади й нотатки — одразу у форматі імпорту.</p></div></div>
      <div class="ai-key-reminder"><span class="dot ${aiAvailable ? 'dot-green' : 'dot-amber'}"></span> ${aiAvailable ? 'Gemini працює через захищену серверну функцію.' : 'Увійди через Google, щоб увімкнути AI-помічника.'}<button class="text-button" data-action="navigate" data-page="settings">Налаштування →</button></div>
    </aside></section>`;
}
function renderSettings() {
  return `${pageHeader('НАЛАШТУВАННЯ','Налаштування','Налаштуй вигляд WaT та підключення.')}
    <div class="settings-layout">
      <section class="panel settings-panel"><div class="panel-heading"><div><h2>Зовнішній вигляд</h2><p class="muted">Налаштуй інтерфейс під себе.</p></div></div>
        <div class="setting-row"><div><strong>Тема інтерфейсу</strong><small>Світла або темна тема</small></div><div class="theme-options"><button class="theme-option ${state.theme==='light'?'selected':''}" data-action="set-theme" data-theme="light">${uiIcon('sun', 17)} Світла</button><button class="theme-option ${state.theme==='dark'?'selected':''}" data-action="set-theme" data-theme="dark">${uiIcon('moon', 17)} Темна</button></div></div>
        <div class="setting-row"><div><strong>Обліковий запис</strong><small>${demoMode?'Ти зараз у деморежимі. Дані зберігаються на цьому пристрої.':esc(sessionUser?.email || 'Обліковий запис Google')}</small></div><span class="connection-status ${demoMode?'offline':''}"><i></i>${demoMode?'Демо':'Підключено'}</span></div>
      </section>
      <section class="panel settings-panel"><div class="panel-heading"><div><h2>Gemini AI</h2><p class="muted">Серверне підключення без API-ключа у браузері.</p></div><span class="ai-small-icon">✦</span></div>
        <div class="ai-server-status"><strong>Модель: ${esc(GEMINI_DEFAULT_MODEL)}</strong><p>Запити проходять через Netlify Function. Ключ Gemini зберігається в секретних змінних Netlify, а не в localStorage, HTML чи GitHub.</p><p>Для обмеження зловживань потрібна авторизація WaT. Сервер також застосовує денний ліміт запитів для кожного акаунта.</p></div>
      </section>
      <section class="panel settings-panel"><div class="panel-heading"><div><h2>Дані та резервна копія</h2><p class="muted">Збережи копію своїх словників.</p></div></div><div class="setting-row"><div><strong>Експортувати всі дані</strong><small>JSON-файл зі словниками та словами.</small></div><button class="btn btn-secondary" data-action="export-json">⇩ Експортувати</button></div><div class="setting-row"><div><strong>Стан синхронізації</strong><small>${demoMode?'Поточні зміни залишаються на цьому пристрої.':'Слова та словники синхронізуються через Supabase.'}</small></div><span class="connection-status ${demoMode?'offline':''}"><i></i>${demoMode?'Локально':'Supabase'}</span></div></section>
    </div>`;
}
function renderPage() {
  switch (state.page) {
    case 'dictionaries': return renderDictionaries();
    case 'review': return renderReview();
    case 'progress': return renderProgress();
    case 'achievements': return renderAchievements();
    case 'ai': return renderAI();
    case 'settings': return renderSettings();
    default: return renderHome();
  }
}
let lastRenderedPage = null;
function render() {
  document.documentElement.dataset.theme = state.theme;
  if (!demoMode && !sessionUser) { root.innerHTML = loginView(); lastRenderedPage = null; return; }
  const oldPageWrap = document.querySelector('.page-wrap');
  const oldScrollTop = oldPageWrap?.scrollTop || 0;
  const samePage = lastRenderedPage === state.page;
  root.innerHTML = shellView();
  const newPageWrap = document.querySelector('.page-wrap');
  if (newPageWrap && samePage) newPageWrap.scrollTop = oldScrollTop;
  lastRenderedPage = state.page;
  if (state.page === 'ai') {
    const messages = document.querySelector('#ai-messages'); if (messages) messages.scrollTop = messages.scrollHeight;
  }
}

function openModal(content) {
  const holder = document.querySelector('#modal-root');
  if (!holder) return;
  holder.innerHTML = `<div class="modal-backdrop" data-action="close-modal"><section class="modal" role="dialog" aria-modal="true">${content}</section></div>`;
}
function closeModal() { const holder = document.querySelector('#modal-root'); if(holder) holder.innerHTML=''; }
function wordModal(word = null) {
  const dict = state.dictionaries.find(d=>d.id===state.activeDictionaryId) || state.dictionaries.find(d=>d.id===word?.dictionary_id) || state.dictionaries[0];
  const currentDictionaryId = word?.dictionary_id || state.activeDictionaryId || dict?.id;
  const selectedDictionary = state.dictionaries.find(d => d.id === currentDictionaryId) || dict;
  const translationLanguageLabel = langInfo(selectedDictionary?.translation_language || DEFAULT_TRANSLATION_LANGUAGE).label.toLowerCase();
  const edit = Boolean(word);
  const dictionaryOptions = state.dictionaries.map(d => `<option value="${esc(d.id)}" ${d.id === currentDictionaryId ? 'selected' : ''}>${esc(d.name)} · ${esc(langInfo(d.language).label)}</option>`).join('');
  openModal(`<div class="modal-header"><div><p class="eyebrow">${edit?'РЕДАГУВАННЯ СЛОВА':'НОВЕ СЛОВО'}</p><h2>${edit?'Редагувати слово':'Додати слово'}</h2><p class="modal-subtitle">Заповни інформацію про слово. Переклад і приклад можна додати пізніше.</p></div><button class="icon-btn" data-action="close-modal" title="Закрити" aria-label="Закрити">×</button></div>
    <form id="word-form">
      <input type="hidden" name="id" value="${word?.id||''}">
      <label class="field-label">Словник<select name="dictionary_id" required>${dictionaryOptions}</select><small class="field-hint">Вибери, до якого словника додати слово.</small></label>
      <label class="field-label">Слово <span>*</span><input name="word" required maxlength="120" placeholder="Наприклад, Здраво" value="${esc(word?.word||'')}"></label>
      <label class="field-label">Транслітерація<input name="transliteration" maxlength="120" placeholder="Наприклад, Zdravo" value="${esc(word?.transliteration||'')}"></label>
      <label class="field-label">Переклад (${esc(translationLanguageLabel)})<input name="translation" maxlength="200" placeholder="Переклад слова" value="${esc(word?.translation||'')}"></label>
      <label class="field-label">Приклад речення<textarea name="example" rows="2" placeholder="Речення, у якому вживається слово">${esc(word?.example||'')}</textarea></label>
      <label class="field-label">Нотатка<textarea name="note" rows="2" placeholder="Додаткова інформація (необов’язково)">${esc(word?.note||'')}</textarea></label>
      <div class="modal-actions"><button type="button" class="btn btn-secondary" data-action="close-modal">Скасувати</button><button type="submit" class="btn btn-primary">${edit?'Зберегти зміни':'Додати слово'}</button></div>
    </form>`);
}
function dictionaryModal() {
  openModal(`<div class="modal-header"><div><h2>Створити словник</h2><p class="modal-subtitle">Обери мову, яку вивчатимеш, і мову, якою хочеш бачити переклад.</p></div><button class="icon-btn" data-action="close-modal" title="Закрити" aria-label="Закрити">×</button></div>
    <form id="dictionary-form">
      <label class="field-label">Назва словника<input name="name" required maxlength="80" placeholder="Наприклад, Сербська — повсякденне спілкування"><small class="field-hint">Назва допоможе відрізняти словники між собою.</small></label>
      <label class="field-label">Мова словника<select name="language" required>${languageOptionsMarkup('Serbian')}</select><small class="field-hint">Мова слів, які ти додаватимеш до цього словника.</small></label>
      <label class="field-label">Мова перекладу<select name="translation_language" required>${languageOptionsMarkup(DEFAULT_TRANSLATION_LANGUAGE)}</select><small class="field-hint">Мова, якою будуть записані переклади слів.</small></label>
      <div class="modal-actions"><button type="button" class="btn btn-secondary" data-action="close-modal">Скасувати</button><button type="submit" class="btn btn-primary">Створити словник</button></div>
    </form>`);
}
function importModal() {
  openModal(`<div class="modal-header"><div><p class="eyebrow">ІМПОРТ СЛІВ</p><h2>Імпорт слів</h2></div><button class="icon-btn" data-action="close-modal">×</button></div><p class="muted modal-description">Встав рядки у форматі: мова | слово | латиниця | переклад | приклад | нотатка. Один рядок — одне слово.</p><form id="import-form"><label class="field-label">Список слів<textarea name="rows" rows="8" required placeholder="Сербська | Здраво | Zdravo | Привіт | Zdravo, kako si? | Привітання"></textarea></label><div class="modal-actions"><button type="button" class="btn btn-secondary" data-action="close-modal">Скасувати</button><button type="submit" class="btn btn-primary">Імпортувати</button></div></form>`);
}

function aiImportModal(messageIndex) {
  const message = state.aiMessages[messageIndex];
  const entries = Array.isArray(message?.words) ? message.words : [];
  if (!entries.length) { showToast('У цій відповіді немає готових записів для імпорту.'); return; }
  if (!state.dictionaries.length) { showToast('Спочатку створи словник.'); return; }
  const options = state.dictionaries.map(d => `<option value="${esc(d.id)}">${esc(d.name)} · ${esc(langInfo(d.language).label)} → ${esc(langInfo(d.translation_language || DEFAULT_TRANSLATION_LANGUAGE).label)}</option>`).join('');
  const preview = entries.map(item => `<tr><td><strong>${esc(item.word)}</strong><small>${esc(item.transliteration || '')}</small></td><td>${esc(item.translation || '')}</td><td>${esc(item.example || '—')}</td></tr>`).join('');
  openModal(`<div class="modal-header"><div><p class="eyebrow">ІМПОРТ ІЗ GEMINI</p><h2>Додати ${entries.length} ${wordWord(entries.length)} до словника</h2><p class="modal-subtitle">Переглянь записи та вибери, у який словник їх додати.</p></div><button class="icon-btn" data-action="close-modal" title="Закрити" aria-label="Закрити">×</button></div>
    <form id="ai-import-form" data-message-index="${messageIndex}">
      <label class="field-label">Куди додати<select name="dictionary_id" class="select-control" required>${options}</select></label>
      <div class="ai-import-table-wrap"><table class="word-table"><thead><tr><th>Слово / транслітерація</th><th>Переклад</th><th>Приклад</th></tr></thead><tbody>${preview}</tbody></table></div>
      <p class="field-hint">Наявні у вибраному словнику слова з таким самим написанням буде пропущено, щоб не створювати дублікати.</p>
      <div class="modal-actions"><button type="button" class="btn btn-secondary" data-action="close-modal">Скасувати</button><button type="submit" class="btn btn-primary">Додати до словника</button></div>
    </form>`);
}

async function importAIWords(messageIndex, formData) {
  const message = state.aiMessages[messageIndex];
  const dictionaryId = String(formData.get('dictionary_id') || '');
  const dict = state.dictionaries.find(item => item.id === dictionaryId);
  if (!dict || !Array.isArray(message?.words)) { showToast('Не вдалося визначити словник або записи.'); return; }
  if (!sessionUser || demoMode || !supabase) { showToast('Увійди в акаунт WaT, щоб зберегти слова.'); return; }

  const existing = new Set(state.words
    .filter(item => item.dictionary_id === dictionaryId)
    .map(item => String(item.word || '').trim().toLocaleLowerCase()));
  const seen = new Set();
  const rows = message.words.map(item => ({
    word: String(item.word || '').trim(),
    transliteration: String(item.transliteration || '').trim(),
    translation: String(item.translation || '').trim(),
    example: String(item.example || '').trim(),
    note: String(item.note || '').trim()
  })).filter(item => {
    const key = item.word.toLocaleLowerCase();
    if (!item.word || existing.has(key) || seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  const skipped = message.words.length - rows.length;
  if (!rows.length) {
    closeModal();
    showToast('Усі ці слова вже є у вибраному словнику.');
    return;
  }

  const now = new Date().toISOString();
  const payload = rows.map(item => ({
    user_id: sessionUser.id,
    dictionary_id: dictionaryId,
    ...item,
    due_at: now
  }));
  const { data, error } = await supabase.from('words').insert(payload).select();
  if (error) {
    console.error(error);
    showToast('Не вдалося імпортувати слова. Перевір підключення до Supabase.');
    return;
  }
  state.words = [...(data || []), ...state.words];
  if (data?.length) {
    const activities = data.map(item => ({ user_id: sessionUser.id, action: 'word_added', word_id: item.id }));
    const { data: activityData, error: activityError } = await supabase.from('activities').insert(activities).select();
    if (!activityError && activityData) state.activities = [...activityData, ...state.activities];
    else if (activityError) console.error(activityError);
  }
  message.imported = true;
  state.activeDictionaryId = dictionaryId;
  state.page = 'dictionaries';
  state.search = '';
  closeModal();
  render();
  showToast(`Додано ${data?.length || 0} слів до «${dict.name}».${skipped ? ` Пропущено дублікатів: ${skipped}.` : ''}`);
}

async function recordActivity(action, wordId = null) {
  const entry = { id: uid(), user_id: sessionUser?.id || 'demo', action, word_id: wordId, created_at: new Date().toISOString() };
  if (demoMode) { state.activities.unshift(entry); saveDemo(); return; }
  if (supabase && sessionUser) {
    const { data, error } = await supabase.from('activities').insert({ user_id: sessionUser.id, action, word_id: wordId }).select().single();
    if (!error && data) state.activities.unshift(data);
    else console.error(error);
  }
}
async function saveWord(data) {
  const editing = Boolean(data.id);
  const now = new Date().toISOString();
  if (demoMode) {
    const row = { ...data, id: data.id || uid(), created_at: data.id ? state.words.find(w=>w.id===data.id)?.created_at : now, updated_at: now, review_stage: data.id ? (state.words.find(w=>w.id===data.id)?.review_stage || 0) : 0, due_at: data.id ? (state.words.find(w=>w.id===data.id)?.due_at || now) : now, language: state.dictionaries.find(d=>d.id===data.dictionary_id)?.language };
    state.words = data.id ? state.words.map(w=>w.id===data.id?row:w) : [row,...state.words];
    if (!editing) await recordActivity('word_added', row.id);
    saveDemo();
  } else {
    const payload = { user_id: sessionUser.id, dictionary_id: data.dictionary_id, word: data.word, transliteration: data.transliteration, translation: data.translation, example: data.example, note: data.note, updated_at: now };
    const query = editing ? supabase.from('words').update(payload).eq('id',data.id).select().single() : supabase.from('words').insert({ ...payload, due_at: now }).select().single();
    const { data: saved, error } = await query;
    if (error) { console.error(error); showToast('Не вдалося зберегти слово. Перевір підключення.'); return; }
    state.words = editing ? state.words.map(w=>w.id===data.id?saved:w) : [saved,...state.words];
    if (!editing) await recordActivity('word_added', saved.id);
  }
  state.search = '';
  closeModal(); render(); showToast(editing ? 'Зміни збережено' : 'Слово додано до словника');
}
async function deleteWord(id) {
  if (!confirm('Видалити це слово зі словника?')) return;
  if (demoMode) { state.words = state.words.filter(w=>w.id!==id); state.activities = state.activities.filter(a=>a.word_id!==id); saveDemo(); }
  else {
    const { error } = await supabase.from('words').delete().eq('id',id);
    if (error) { showToast('Не вдалося видалити слово'); return; }
    state.words = state.words.filter(w=>w.id!==id);
  }
  render(); showToast('Слово видалено');
}
async function saveDictionary(name, language, translationLanguage = DEFAULT_TRANSLATION_LANGUAGE) {
  const info = langInfo(language);
  const translationInfo = langInfo(translationLanguage);
  if (!LANGUAGES[language] || !LANGUAGES[translationLanguage]) {
    showToast('Обери мову словника та мову перекладу зі списку.');
    return;
  }
  if (demoMode) {
    state.dictionaries.push({
      id: uid(), user_id:'demo', name, language, language_code:info.code,
      translation_language:translationLanguage, translation_language_code:translationInfo.code,
      created_at:new Date().toISOString()
    });
    saveDemo();
  } else {
    const { data, error } = await supabase.from('dictionaries').insert({
      user_id:sessionUser.id, name, language, language_code:info.code,
      translation_language:translationLanguage, translation_language_code:translationInfo.code
    }).select().single();
    if (error) { console.error(error); showToast('Не вдалося створити словник. Перевір, чи оновлена таблиця словників у Supabase.'); return; }
    state.dictionaries.push(data);
  }
  closeModal(); render(); showToast('Словник створено');
}
function speakWord(word) {
  if (!('speechSynthesis' in window)) { showToast('Озвучення не підтримується цим браузером'); return; }
  const dict = state.dictionaries.find(d=>d.id===word.dictionary_id);
  const info = langInfo(dict?.language || word.language);
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(word.word);
  utterance.lang = info.locale; utterance.rate = 0.88;
  window.speechSynthesis.speak(utterance);
}
async function reviewWord(id, known) {
  const word = state.words.find(w=>w.id===id); if (!word) return;
  const stage = Number(word.review_stage || 0);
  const intervalDays = known ? [1,3,7,14,30][Math.min(stage,4)] : 0;
  const due = new Date();
  if (known) due.setDate(due.getDate()+intervalDays); else due.setMinutes(due.getMinutes()+10);
  const updated = { ...word, review_stage: known ? stage+1 : Math.max(0,stage-1), last_reviewed:new Date().toISOString(), due_at:due.toISOString() };
  if (demoMode) { state.words = state.words.map(w=>w.id===id?updated:w); await recordActivity(known?'word_learned':'word_reviewed',id); saveDemo(); }
  else {
    const { data, error } = await supabase.from('words').update({ review_stage:updated.review_stage, last_reviewed:updated.last_reviewed, due_at:updated.due_at, updated_at:new Date().toISOString() }).eq('id',id).select().single();
    if (error) { showToast('Не вдалося зберегти результат повторення'); return; }
    state.words = state.words.map(w=>w.id===id?data:w); await recordActivity(known?'word_learned':'word_reviewed',id);
  }
  const next = dueWords()[0]; state.reviewWordId = next?.id || null; state.answerShown = false; render();
  showToast(known ? `Добре! Наступне повторення через ${intervalDays} дн.` : 'Повернемося до цього слова трохи пізніше');
}
function downloadFile(filename, content, type) {
  const blob = new Blob([content], { type }); const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href=url; a.download=filename; a.click(); URL.revokeObjectURL(url);
}
function exportCSV() {
  const dict = state.dictionaries.find(d=>d.id===state.activeDictionaryId); if (!dict) return;
  const words = state.words.filter(w=>w.dictionary_id===dict.id);
  const quote = value => `"${String(value ?? '').replace(/"/g,'""')}"`;
  const rows = [['Слово','Транслітерація','Переклад','Приклад','Нотатка'], ...words.map(w=>[w.word,w.transliteration,w.translation,w.example,w.note])];
  downloadFile(`WaT-${dict.language_code}-dictionary.csv`, '\ufeff'+rows.map(r=>r.map(quote).join(';')).join('\r\n'), 'text/csv;charset=utf-8');
  showToast('CSV-файл підготовлено');
}
function exportJSON() {
  const backup = { app:'WaT', exported_at:new Date().toISOString(), dictionaries:state.dictionaries, words:state.words, activities:state.activities };
  downloadFile('wat-backup.json', JSON.stringify(backup,null,2), 'application/json');
  showToast('Резервну копію підготовлено');
}
function parseImportRow(line) {
  const fields = line.split('|').map(x=>x.trim());
  if (fields.length < 4) return null;
  return { word:fields[1] || fields[0], transliteration:fields[2] || '', translation:fields[3] || '', example:fields[4] || '', note:fields[5] || '' };
}
async function importWords(text) {
  const dict = state.dictionaries.find(d=>d.id===state.activeDictionaryId); if (!dict) return;
  const rows = text.split(/\r?\n/).map(parseImportRow).filter(Boolean);
  if (!rows.length) { showToast('Не знайшов рядків для імпорту'); return; }
  const now = new Date().toISOString();
  if (demoMode) {
    const additions = rows.map(r=>({ ...r, id:uid(), dictionary_id:dict.id, language:dict.language, review_stage:0, due_at:now, created_at:now, updated_at:now }));
    state.words = [...additions,...state.words]; saveDemo();
    for (const w of additions) await recordActivity('word_added',w.id);
  } else {
    const payload = rows.map(r=>({ ...r, dictionary_id:dict.id, user_id:sessionUser.id, due_at:now }));
    const { data, error } = await supabase.from('words').insert(payload).select();
    if (error) { showToast('Помилка імпорту. Перевір формат рядків.'); return; }
    state.words = [...data,...state.words];
    for (const w of data) await recordActivity('word_added',w.id);
  }
  closeModal(); render(); showToast(`Імпортовано слів: ${rows.length}`);
}
async function signIn() {
  if (!supabase) { showToast('Спочатку заповни src/config.js'); return; }
  const { error } = await supabase.auth.signInWithOAuth({ provider:'google', options:{ redirectTo:window.location.origin } });
  if (error) showToast(`Помилка входу: ${error.message}`);
}
async function signOut() {
  if (demoMode) {
    demoMode = false; sessionUser = null; state.activeDictionaryId = null;
    state.dictionaries = []; state.words = []; state.activities = [];
    render();
    return;
  }
  if (supabase) {
    const { error } = await supabase.auth.signOut();
    if (error) showToast(`Не вдалося вийти: ${error.message}`);
  } else {
    showToast('Авторизація Supabase ще не налаштована.');
  }
}
async function askGemini(prompt) {
  const cleanPrompt = String(prompt || '').trim();
  if (!cleanPrompt) return;
  if (!supabase || !sessionUser || demoMode) {
    showToast('Увійди в WaT, щоб скористатися Gemini.');
    return;
  }

  state.aiMessages.push({ role:'user', text:cleanPrompt });
  const assistantMessage = { role:'assistant', text:'Думаю…', words:[] };
  state.aiMessages.push(assistantMessage);
  state.aiBusy = true;
  render();

  const conversation = state.aiMessages.slice(0, -1).slice(-10).map(message => ({
    role: message.role,
    text: message.text,
    words: Array.isArray(message.words) ? message.words : []
  }));

  try {
    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    if (sessionError) throw sessionError;
    const accessToken = sessionData?.session?.access_token;
    if (!accessToken) throw new Error('Сесія завершилася. Увійди в WaT ще раз.');

    const response = await fetch('/.netlify/functions/gemini', {
      method:'POST',
      headers:{
        'Content-Type':'application/json',
        'Authorization':`Bearer ${accessToken}`
      },
      body:JSON.stringify({
        messages:conversation,
        dictionaries:state.dictionaries.map(dictionary => ({
          name:dictionary.name,
          language:dictionary.language,
          language_code:dictionary.language_code,
          translation_language:dictionary.translation_language || DEFAULT_TRANSLATION_LANGUAGE
        }))
      })
    });

    let payload = {};
    try { payload = await response.json(); } catch {}
    if (!response.ok) throw new Error(payload.error || `Gemini повернув помилку HTTP ${response.status}.`);

    assistantMessage.text = String(payload.answer || 'Gemini не повернув текстової відповіді.');
    assistantMessage.words = Array.isArray(payload.words) ? payload.words : [];
  } catch (error) {
    assistantMessage.text = error.message || 'Не вдалося підключитися до Gemini.';
    assistantMessage.words = [];
  }

  state.aiBusy = false;
  render();
}

root.addEventListener('click', async (event) => {
  if (event.target.classList?.contains('modal-backdrop')) { closeModal(); return; }
  const modal = event.target.closest('.modal');
  const target = event.target.closest('[data-action]');
  if (!target || (modal && !modal.contains(target)) || target.classList.contains('modal-backdrop')) return;
  const action = target.dataset.action;
  if (action === 'navigate') { state.page=target.dataset.page; state.activeDictionaryId=null; state.search=''; render(); }
  else if (action === 'demo') { demoMode=true; sessionUser=null; loadDemo(); state.page='home'; render(); }
  else if (action === 'sign-in') await signIn();
  else if (action === 'sign-out') await signOut();
  else if (action === 'import-ai-words') aiImportModal(Number(target.dataset.messageIndex));
  else if (action === 'toggle-theme') setTheme(state.theme==='dark'?'light':'dark');
  else if (action === 'set-theme') setTheme(target.dataset.theme);
  else if (action === 'open-language') { const dict=state.dictionaries.find(d=>d.language===target.dataset.language); state.activeDictionaryId=dict?.id||null; state.search=''; state.page='dictionaries'; render(); }
  else if (action === 'open-dictionary') { state.activeDictionaryId=target.dataset.id; state.search=''; render(); }
  else if (action === 'back-dictionaries') { state.activeDictionaryId=null; state.search=''; render(); }
  else if (action === 'clear-search') { state.search=''; const input=document.querySelector('#global-search'); if(input) input.value=''; render(); }
  else if (action === 'new-dictionary') dictionaryModal();
  else if (action === 'add-word') wordModal();
  else if (action === 'edit-word') wordModal(state.words.find(w=>w.id===target.dataset.wordId));
  else if (action === 'delete-word') await deleteWord(target.dataset.wordId);
  else if (action === 'close-modal') closeModal();
  
  else if (action === 'open-import') importModal();
  else if (action === 'speak') { const w=state.words.find(w=>w.id===target.dataset.wordId); if(w) speakWord(w); }
  else if (action === 'export-csv') exportCSV();
  else if (action === 'export-json') exportJSON();
  else if (action === 'reveal-answer') { state.answerShown=true; render(); }
  else if (action === 'review-known') await reviewWord(target.dataset.wordId,true);
  else if (action === 'review-again') await reviewWord(target.dataset.wordId,false);
  else if (action === 'ai-prompt') { const input=document.querySelector('#ai-prompt-input'); if(input){ input.value=target.dataset.prompt; input.focus(); } }
  else if (action === 'collapse-sidebar') document.querySelector('.app-shell')?.classList.toggle('sidebar-collapsed');
});

root.addEventListener('submit', async (event) => {
  event.preventDefault(); const form=event.target;
  if (form.id==='word-form') {
    const fd=new FormData(form); const data=Object.fromEntries(fd.entries());
    data.word=data.word.trim(); data.transliteration=data.transliteration.trim(); data.translation=data.translation.trim(); data.example=data.example.trim(); data.note=data.note.trim();
    await saveWord(data);
  } else if (form.id==='dictionary-form') {
    const fd=new FormData(form); await saveDictionary(String(fd.get('name')).trim(), String(fd.get('language')), String(fd.get('translation_language')));
  } else if (form.id==='import-form') {
    const fd=new FormData(form); await importWords(String(fd.get('rows')));
  } else if (form.id==='ai-import-form') {
    await importAIWords(Number(form.dataset.messageIndex), new FormData(form));
  } else if (form.id==='ai-form') {
    const input=document.querySelector('#ai-prompt-input'); const prompt=input?.value.trim();
    if(prompt && !state.aiBusy) await askGemini(prompt);
  }
});

root.addEventListener('input', (event) => {
  if (event.target.id==='word-search') {
    state.search=event.target.value;
    const dict=state.dictionaries.find(d=>d.id===state.activeDictionaryId);
    const list=state.words.filter(w=>w.dictionary_id===dict?.id).filter(w=>!state.search || [w.word,w.transliteration,w.translation,w.example,w.note].some(v=>String(v||'').toLowerCase().includes(state.search.toLowerCase())));
    const tbody=document.querySelector('#words-tbody'); if(tbody) tbody.innerHTML=renderWordRows(list);
    const count=document.querySelector('.table-footer span'); if(count) count.textContent=`Показано ${list.length} із ${state.words.filter(w=>w.dictionary_id===dict?.id).length} слів`;
  }
  if (event.target.id==='global-search') {
    state.search=event.target.value;
    if (state.page!=='dictionaries' || state.activeDictionaryId) { state.page='dictionaries'; state.activeDictionaryId=null; const page=document.querySelector('.page-wrap'); if(page) page.innerHTML=renderDictionaries(); }
    const results=document.querySelector('#global-results'); if(results) results.innerHTML=renderGlobalSearchResults();
  }
});
root.addEventListener('change', (event) => {
  if (event.target.id==='word-sort') {
    const dict=state.dictionaries.find(d=>d.id===state.activeDictionaryId);
    const list=state.words.filter(w=>w.dictionary_id===dict?.id).filter(w=>!state.search || [w.word,w.transliteration,w.translation,w.example,w.note].some(v=>String(v||'').toLowerCase().includes(state.search.toLowerCase())));
    const tbody=document.querySelector('#words-tbody'); if(tbody) tbody.innerHTML=renderWordRows(list);
  }
});

window.addEventListener('keydown', (event) => {
  if (event.key==='Escape') closeModal();
});

init();