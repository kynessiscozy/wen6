/**
 * Theme preference management (light / dark / system) and Five-Elements
 * YongShen accent theming on documentElement.
 */

const STORAGE_KEY = 'tj_theme';
const VALID_PREFS = new Set(['light', 'dark', 'system']);

let mediaQuery = null;
let initialized = false;

function resolveMode(pref) {
  if (pref === 'light' || pref === 'dark') return pref;
  try {
    if (typeof window !== 'undefined' && window.matchMedia) {
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
  } catch { /* ignore */ }
  return 'light';
}

function syncDocumentTheme(pref) {
  const resolved = resolveMode(pref);
  const root = document.documentElement;
  if (root) {
    root.setAttribute('data-theme', resolved);
    root.dataset.themePref = pref;
    root.style.colorScheme = resolved;
  }
  try {
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      const darkBgMap = {
        moonfox: '#090f17',
        diyan: '#0e0a07',
        yuchen: '#10140e',
        xingling: '#1b0d18',
        xingluo: '#0a0d20',
        muse: '#160d1a',
      };
      const guideKey = root?.dataset?.homeTheme || 'moonfox';
      meta.setAttribute('content', resolved === 'dark' ? (darkBgMap[guideKey] || '#090f17') : '#faf8f4');
    }
  } catch { /* ignore */ }
  try {
    window.dispatchEvent(new CustomEvent('tj:theme-change', {
      detail: { pref, mode: resolved },
    }));
  } catch { /* ignore */ }
  return resolved;
}

export function getThemePref() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && VALID_PREFS.has(saved)) return saved;
  } catch { /* ignore */ }
  return 'dark';
}

export function applyThemePref(pref) {
  const next = VALID_PREFS.has(pref) ? pref : 'system';
  try {
    localStorage.setItem(STORAGE_KEY, next);
  } catch { /* ignore */ }
  return syncDocumentTheme(next);
}

/**
 * Apply YongShen (五行为喜用神) accent attribute to documentElement.
 * @param {string} yongShen - e.g. '木' | '火' | '土' | '金' | '水' | ''
 */
export function applyTheme(yongShen) {
  const root = document.documentElement;
  if (!root) return;
  const val = String(yongShen || '').trim();
  if (val) {
    root.setAttribute('data-yongshen', val);
  } else {
    root.removeAttribute('data-yongshen');
  }
}

export function initTheme() {
  const pref = getThemePref();
  syncDocumentTheme(pref);

  if (!initialized && typeof window !== 'undefined' && window.matchMedia) {
    initialized = true;
    try {
      mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
      const onChange = () => {
        if (getThemePref() === 'system') {
          syncDocumentTheme('system');
        }
      };
      if (typeof mediaQuery.addEventListener === 'function') {
        mediaQuery.addEventListener('change', onChange);
      } else if (typeof mediaQuery.addListener === 'function') {
        mediaQuery.addListener(onChange);
      }
    } catch { /* ignore */ }
  }
}
