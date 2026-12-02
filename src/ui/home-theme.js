/**
 * Home theme & guide registry.
 * Maps persona/theme keys to character definitions, backdrops, and poster styling.
 */

import {
  MOON_FOX,
  JADE_EMPRESS,
  XIYAO,
  EARTHFIRE_SOVEREIGN,
  TAROT_MASTER,
  XINGLUO,
  QINGLAN,
  LUYE,
  SUYAN,
  RONGRONG,
  ZHIYA,
} from '../character/characters.data.js';
import { JIANGJIANG } from '../character/wenwen.js';
import { GUIDE_ROUTES } from './guide-route.js';

/**
 * 页面底色与浏览器 / PWA 外观色唯一来源。
 * 与 theme-claude.css 的 --c-bg、funnel.html 的主题块、index.html 预刷脚本同值；
 * 同一引路人在漏斗、主应用、分享海报上只会有一个颜色。
 */
export const PAGE_BG = Object.freeze({
  moonfox: '#090f17',
  diyan: '#0e0a07',
  yuchen: '#10140e',
  xingling: '#1b0d18',
  xingluo: '#0a0d20',
  muse: '#160d1a',
});

const STORAGE_THEME_KEY = 'tj_home_theme';
const STORAGE_PERSONA_KEY = 'wen_funnel_persona';

function makeTheme(id, character, backdrop, accent, role, reportLead, guideOverride) {
  const route = GUIDE_ROUTES[guideOverride || id];
  return Object.freeze({
    id,
    name: character.name,
    role: role || route?.role || '命盘同行者',
    accent,
    reportLead: reportLead || route?.reportLead || '和自己，好好相遇。',
    character,
    guide: route || { id, name: character.name, title: role || '同行者', role: role || '同行者' },
    backdrop: Object.freeze(backdrop),
  });
}

export const HOME_THEMES = Object.freeze({
  moonfox: makeTheme(
    'moonfox',
    MOON_FOX,
    { mobile: './art/moon-fox-study-mobile.webp', wide: './art/moon-fox-study-wide.webp' },
    '#b9dbef',
    '东方八字大师',
    '先把底牌看清，再决定下一步往哪走。',
    'moonfox'
  ),
  yuchen: makeTheme(
    'yuchen',
    JADE_EMPRESS,
    { mobile: './art/yuchen-hall-mobile.webp', wide: './art/yuchen-hall-wide.webp' },
    '#d3dda6',
    '事业推演专家',
    '位次与时机看准了，事半功倍。',
    'yuchen'
  ),
  xingling: makeTheme(
    'xingling',
    XIYAO,
    { mobile: './art/xingling-room-mobile.webp', wide: './art/xingling-room-wide.webp' },
    '#ff9ac6',
    '情缘红娘',
    '看懂彼此的相处节拍，关系才不费力。',
    'xingling'
  ),
  diyan: makeTheme(
    'diyan',
    EARTHFIRE_SOVEREIGN,
    { mobile: './art/earthfire-hall-mobile.webp', wide: './art/earthfire-hall-wide.webp' },
    '#dfb36c',
    '财富与流年掌柜',
    '先算清楚账和节奏，再决定什么时候出手。',
    'diyan'
  ),
  muse: makeTheme(
    'muse',
    TAROT_MASTER,
    { mobile: './art/muse-hall-mobile.webp', wide: './art/muse-hall-wide.webp' },
    '#e6cf9a',
    '西方卡罗牌大师',
    '心里已经有答案的时候，牌面会帮你照亮它。',
    'muse'
  ),
  xingluo: makeTheme(
    'xingluo',
    XINGLUO,
    { mobile: './art/xingluo-observatory-mobile.webp', wide: './art/xingluo-observatory-wide.webp' },
    '#a9bcf5',
    '西方占星师',
    '星盘不是剧本，而是你出厂时的星图坐标。',
    'xingluo'
  ),
  wenwen: makeTheme(
    'wenwen',
    JIANGJIANG,
    { mobile: './art/sacred-study-mobile.webp', wide: './art/sacred-study-wide.webp' },
    '#e89670',
    '星盘引路人',
    '今天想先从哪一段开始看？',
    'moonfox'
  ),
  qinglan: makeTheme(
    'qinglan',
    QINGLAN,
    { mobile: './art/qinglan-room-mobile.webp', wide: './art/qinglan-room-wide.webp' },
    '#79d2be',
    '青岚',
    '借风而行，看清眼前的选择。',
    'yuchen'
  ),
  luye: makeTheme(
    'luye',
    LUYE,
    { mobile: './art/luye-room-mobile.webp', wide: './art/luye-room-wide.webp' },
    '#d9b583',
    '陆野',
    '听见节奏，再迈出下一步。',
    'xingluo'
  ),
  suyan: makeTheme(
    'suyan',
    SUYAN,
    { mobile: './art/suyan-room-mobile.webp', wide: './art/suyan-room-wide.webp' },
    '#e4b7c2',
    '苏言',
    '换个镜头看自己，轮廓会更清楚。',
    'muse'
  ),
  rongrong: makeTheme(
    'rongrong',
    RONGRONG,
    { mobile: './art/rongrong-room-mobile.webp', wide: './art/rongrong-room-wide.webp' },
    '#f2a47d',
    '绒绒',
    '慢慢来，把心事放轻一点。',
    'xingling'
  ),
  zhiya: makeTheme(
    'zhiya',
    ZHIYA,
    { mobile: './art/zhiya-room-mobile.webp', wide: './art/zhiya-room-wide.webp' },
    '#e8c97d',
    '纸鸢',
    '顺势借风，比硬扛省力得多。',
    'diyan'
  ),
});

const KEY_ALIASES = {
  yuebai: 'moonfox',
  xiyao: 'xingling',
  yanrong: 'diyan',
  xuyu: 'muse',
};

export function normalizeHomeThemeKey(raw) {
  const key = String(raw || '').trim().toLowerCase();
  if (HOME_THEMES[key]) return key;
  if (KEY_ALIASES[key]) return KEY_ALIASES[key];
  return 'moonfox';
}

function readInitialThemeKey() {
  try {
    const fromFunnel = localStorage.getItem(STORAGE_PERSONA_KEY);
    if (fromFunnel) return normalizeHomeThemeKey(fromFunnel);
    const saved = localStorage.getItem(STORAGE_THEME_KEY);
    if (saved) return normalizeHomeThemeKey(saved);
  } catch { /* ignore */ }
  return 'moonfox';
}

function updateBackdrop(theme) {
  const picture = document.querySelector('#page1 [data-initial-picture]');
  if (!picture || !theme?.backdrop) return;
  const source = picture.querySelector('source');
  const img = picture.querySelector('img');
  if (source && theme.backdrop.mobile) source.srcset = theme.backdrop.mobile;
  if (img && theme.backdrop.wide) img.src = theme.backdrop.wide;
}

export function initHomeTheme({ setHomeCharacter } = {}) {
  let currentKey = readInitialThemeKey();

  function apply(rawKey, { persist = true, silent = false } = {}) {
    const key = normalizeHomeThemeKey(rawKey);
    const theme = HOME_THEMES[key] || HOME_THEMES.moonfox;
    currentKey = theme.id;

    if (document.documentElement) {
      document.documentElement.dataset.homeTheme = theme.id;
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) {
        const isLight = document.documentElement.getAttribute('data-theme') === 'light';
        meta.setAttribute('content', isLight ? '#faf8f4' : (PAGE_BG[theme.id] || PAGE_BG.moonfox));
      }
    }
    updateBackdrop(theme);

    const summary = document.getElementById('homeTraitSummary');
    const label = document.getElementById('homeTraitLabel');
    const desc = document.getElementById('homeTraitDescription');
    if (label) label.textContent = theme.name;
    if (desc) desc.textContent = theme.role;
    if (summary) summary.hidden = false;

    if (typeof setHomeCharacter === 'function') {
      setHomeCharacter(theme.character);
    }

    if (persist) {
      try {
        localStorage.setItem(STORAGE_THEME_KEY, theme.id);
      } catch { /* ignore */ }
    }

    if (!silent) {
      try {
        window.dispatchEvent(new CustomEvent('tj:home-theme-change', {
          detail: { key: theme.id, theme },
        }));
      } catch { /* ignore */ }
    }
    return theme;
  }

  apply(currentKey, { persist: false, silent: true });

  const api = {
    getKey: () => currentKey,
    getTheme: () => HOME_THEMES[currentKey] || HOME_THEMES.moonfox,
    setTheme: (key, opts) => apply(key, opts),
  };

  if (typeof window !== 'undefined') {
    window.__wenHomeTheme = api;
  }
  return api;
}
