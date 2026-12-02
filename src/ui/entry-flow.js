/**
 * Entry flow state machine (window.__wenFlow).
 * Owns #funnelVeil handoff from funnel.html, saved-profile deep links,
 * URL entry intents (?menu=1 / ?panel=...), and the actionable .entry-fallback
 * screen so the visitor never lands on an empty page when closing the form.
 */

import { getGuideRoute, resolveGuideKey } from './guide-route.js';
import { normalizeHomeThemeKey } from './home-theme.js';
import { focusSafely } from './focus.js';
import { PANEL_ACTIONS, isPendingPayload, markApplied, planEntry } from './entry-plan.js';

const FUNNEL_KEY = 'wen_funnel_v1';
const PERSONA_KEY = 'wen_funnel_persona';
const LOAD_PROFILE_KEY = 'wen_load_profile_v1';

function readStorageValue(key) {
  try {
    const v = localStorage.getItem(key);
    if (v !== null) return v;
  } catch { /* ignore */ }
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function readJsonStorage(key) {
  try {
    const raw = readStorageValue(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function getPendingFunnelPayload() {
  const data = readJsonStorage(FUNNEL_KEY);
  return isPendingPayload(data) ? data : null;
}

function markFunnelApplied(payload) {
  const serialized = JSON.stringify(markApplied(payload));
  try {
    localStorage.setItem(FUNNEL_KEY, serialized);
  } catch { /* ignore */ }
  try {
    sessionStorage.setItem(FUNNEL_KEY, serialized);
  } catch { /* ignore */ }
}

function syncVeil(personaKey) {
  const veil = document.getElementById('funnelVeil');
  if (!veil) return;
  const route = getGuideRoute(personaKey);
  const portrait = veil.querySelector('[data-veil-portrait]');
  const line = veil.querySelector('[data-veil-line]');
  if (portrait && route.veilPortrait) portrait.src = route.veilPortrait;
  if (line && route.veilLine) line.textContent = route.veilLine;
}

function hideVeil({ immediate = false } = {}) {
  const root = document.documentElement;
  const veil = document.getElementById('funnelVeil');
  if (!veil || root.dataset.handoff === 'done') return;
  if (immediate) {
    root.dataset.handoff = 'done';
    veil.classList.remove('is-leaving');
    return;
  }
  veil.classList.add('is-leaving');
  setTimeout(() => {
    root.dataset.handoff = 'done';
    veil.classList.remove('is-leaving');
  }, 420);
}

function ensureFallbackEl() {
  let el = document.getElementById('entryFallback');
  if (el) return el;

  el = document.createElement('section');
  el.id = 'entryFallback';
  el.className = 'entry-fallback';
  el.setAttribute('aria-label', '问问大师入口');
  el.hidden = true;
  el.innerHTML = `
    <div class="ef-card">
      <p class="ef-kicker">WENWEN MASTER · 问问大师</p>
      <h1 class="ef-title" tabindex="-1">东方命理与西方星象</h1>
      <p class="ef-desc" data-ef-desc>输入出生日期、时间与地点，即可生成四柱八字、紫微斗数、本命星盘与生命灵数推演报告，并随时与问问大师对话追问。</p>
      <button type="button" class="ef-btn ef-primary" data-ef-action="form">填写生辰开始推演</button>
      <button type="button" class="ef-btn ef-ghost" data-ef-action="demo">查看示例报告</button>
      <button type="button" class="ef-btn ef-ghost" data-ef-action="funnel">进入引路人沉浸入口</button>
      <button type="button" class="ef-btn ef-ghost" data-ef-action="report" hidden>返回当前报告</button>
      <div class="ef-links">
        <button type="button" data-ef-action="calendar">万年历 / 流日</button>
        <button type="button" data-ef-action="archive">档案库</button>
        <button type="button" data-ef-action="guide">使用指南</button>
        <button type="button" data-ef-action="menu">打开菜单</button>
      </div>
    </div>
  `;

  const runWhenReady = (fn) => {
    if (window.__wenAppReady) {
      fn();
    } else {
      window.addEventListener('tj:app-ready', fn, { once: true });
    }
  };

  el.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-ef-action]');
    if (!btn) return;
    const act = btn.dataset.efAction;
    if (act === 'form') {
      runWhenReady(() => window.TJOpenForm?.());
    } else if (act === 'demo') {
      runWhenReady(() => {
        if (typeof window.calc === 'function') window.calc(true);
      });
    } else if (act === 'funnel') {
      location.href = './funnel.html';
    } else if (act === 'report') {
      if (window._ctx && typeof window.showPage2 === 'function') {
        window.showPage2();
        window.__wenFlow?.onReportReady?.();
      }
    } else if (act === 'calendar') {
      window.openCalendarMode?.();
    } else if (act === 'archive') {
      runWhenReady(() => window.openArchiveModal?.());
    } else if (act === 'guide') {
      runWhenReady(() => window.openNoviceGuide?.());
    } else if (act === 'menu') {
      window.toggleHomeMenu?.(true);
    }
  });

  document.body.appendChild(el);
  return el;
}

export function initEntryFlow() {
  const root = document.documentElement;
  const intent = window.__wenEntryIntent || {};
  const pendingPayload = getPendingFunnelPayload();
  const savedPersona = (() => {
    try {
      return localStorage.getItem(PERSONA_KEY) || pendingPayload?.trait || 'moonfox';
    } catch {
      return 'moonfox';
    }
  })();

  syncVeil(savedPersona);

  let state = root.dataset.handoff === 'pending' ? 'handoff' : 'boot';
  let autoAdvance = state === 'handoff';
  let isFunnelRun = Boolean(pendingPayload && !intent.menu && !intent.panel);
  let currentHandoffTs = Number(pendingPayload?.ts) || 0;
  let skipCalcAnim = Boolean(pendingPayload?.skipAnim && !intent.menu && !intent.panel);
  let handoffTimeout = null;
  let loadFailed = false;

  const isFunnelMode = () => root.dataset.entry === 'funnel';
  const hasReport = () => Boolean(window._ctx && document.getElementById('p2Inner')?.children.length);
  const isReportVisible = () => Boolean(document.body.classList.contains('report-active'));

  function setFallbackVisible(visible, { errorText } = {}) {
    if (!isFunnelMode()) return;
    const el = ensureFallbackEl();
    const reportBtn = el.querySelector('[data-ef-action="report"]');
    const descEl = el.querySelector('[data-ef-desc]');
    if (reportBtn) reportBtn.hidden = !hasReport();
    if (descEl && errorText) {
      descEl.textContent = errorText;
    }
    el.hidden = !visible;
    if (visible) {
      state = 'fallback';
    }
  }

  function clearHandoffTimer() {
    if (handoffTimeout) {
      clearTimeout(handoffTimeout);
      handoffTimeout = null;
    }
  }

  const flow = {
    get state() {
      return state;
    },
    isAutoAdvance() {
      return autoAdvance;
    },
    isFunnelHandoff() {
      return isFunnelRun;
    },
    getHandoffTs() {
      return currentHandoffTs;
    },
    shouldSkipCalcAnimation() {
      return skipCalcAnim;
    },
    onFormOpen() {
      state = 'form';
      setFallbackVisible(false);
    },
    onTeaserOpen() {
      state = 'teaser';
    },
    onTeaserClosed() {
      if (isReportVisible()) state = 'report';
    },
    onReportBack({ formOpened = false } = {}) {
      if (formOpened) {
        state = 'form';
        setFallbackVisible(false);
        return;
      }
      if (document.getElementById('formModal')?.classList.contains('open')) {
        state = 'form';
        setFallbackVisible(false);
        return;
      }
      setFallbackVisible(true);
      const target = flow.focusTarget();
      if (target) focusSafely(target);
    },
    onFormClosed() {
      if (isReportVisible()) {
        state = 'report';
        setFallbackVisible(false);
      } else {
        setFallbackVisible(true);
      }
    },
    onCalcStart() {
      state = 'calculating';
      setFallbackVisible(false);
    },
    onCalcFailed({ formOpen = false } = {}) {
      autoAdvance = false;
      isFunnelRun = false;
      skipCalcAnim = false;
      clearHandoffTimer();
      hideVeil();
      if (formOpen) {
        state = 'form';
        setFallbackVisible(false);
      } else if (isReportVisible()) {
        state = 'report';
        setFallbackVisible(false);
      } else {
        setFallbackVisible(true);
      }
    },
    onReportReady() {
      autoAdvance = false;
      isFunnelRun = false;
      skipCalcAnim = false;
      state = 'report';
      clearHandoffTimer();
      hideVeil();
      setFallbackVisible(false);
    },
    onMenuToggle(open) {
      if (!open && !isReportVisible() && !document.getElementById('formModal')?.classList.contains('open')) {
        setFallbackVisible(true);
      }
    },
    onAppLoadFailed() {
      loadFailed = true;
      autoAdvance = false;
      clearHandoffTimer();
      hideVeil();
      setFallbackVisible(true, {
        errorText: '主模块加载未能完成，请检查网络后刷新页面重试。',
      });
    },
    focusTarget() {
      const fb = document.getElementById('entryFallback');
      if (fb && !fb.hidden) {
        return fb.querySelector('[data-ef-action="form"]') || fb.querySelector('.ef-title');
      }
      return null;
    },
  };

  window.__wenFlow = flow;

  // Guard against an indefinitely stuck veil
  if (state === 'handoff') {
    handoffTimeout = setTimeout(() => {
      if (state === 'handoff' || root.dataset.handoff === 'pending') {
        autoAdvance = false;
        hideVeil();
        if (!isReportVisible()) {
          setFallbackVisible(true, {
            errorText: '推演准备超时，你可以直接填写生辰或查看示例报告。',
          });
        }
      }
    }, 12000);
  }

  async function runPostReadyFlow() {
    if (loadFailed) return;

    // 1. Saved profile deep-link handoff
    let pendingProfileId = null;
    try {
      pendingProfileId = readStorageValue(LOAD_PROFILE_KEY);
      if (pendingProfileId) {
        try { localStorage.removeItem(LOAD_PROFILE_KEY); } catch { /* ignore */ }
        try { sessionStorage.removeItem(LOAD_PROFILE_KEY); } catch { /* ignore */ }
      }
    } catch { /* ignore */ }

    // 2. 单一决策点：意图 / 档案 / 交接 / 待机四选一，优先级只写在 entry-plan.js
    const plan = planEntry({ intent, payload: pendingPayload, profileId: pendingProfileId, appReady: true });

    if (plan.type === 'profile') {
      hideVeil();
      setFallbackVisible(false);
      if (typeof window.loadProfile === 'function') {
        try {
          await window.loadProfile(plan.id);
          return;
        } catch (e) {
          console.warn('[entry-flow] 档案加载失败', e);
        }
      }
      hideVeil();
      setFallbackVisible(true);
      return;
    }

    if (plan.type === 'handoff') {
      const handoffPayload = plan.payload;
      const themeKey = normalizeHomeThemeKey(handoffPayload.trait || savedPersona);
      try {
        localStorage.setItem(PERSONA_KEY, resolveGuideKey(themeKey));
      } catch { /* ignore */ }
      window.__wenHomeTheme?.setTheme?.(themeKey, { persist: true });
      syncVeil(themeKey);

      if (typeof window.applyEntryPayload === 'function') {
        window.applyEntryPayload(handoffPayload);
      }
      markFunnelApplied(handoffPayload);
      isFunnelRun = true;
      currentHandoffTs = Number(handoffPayload.ts) || Date.now();
      if (handoffPayload.skipAnim) {
        skipCalcAnim = true;
        autoAdvance = false;
        hideVeil({ immediate: true });
      } else {
        skipCalcAnim = false;
        autoAdvance = true;
      }
      if (typeof window.calc === 'function') {
        window.calc(false);
        return;
      }
    }

    // 3. 显式 URL 意图（?menu=1 或 ?panel=...）
    hideVeil();
    if (plan.type === 'intent') {
      setFallbackVisible(true);
      if (plan.menu) {
        window.toggleHomeMenu?.(true);
        return;
      }
      const action = PANEL_ACTIONS[plan.panel];
      if (action === 'calc') window.calc?.(true);
      else window[action]?.();
      return;
    }

    // 4. 直接访问 index.html：没有交接、也没有正在展示的报告
    if (!isReportVisible() && !document.getElementById('formModal')?.classList.contains('open')) {
      setFallbackVisible(true);
      const target = flow.focusTarget();
      if (target) focusSafely(target);
    }
  }

  if (window.__wenAppReady) {
    queueMicrotask(runPostReadyFlow);
  } else {
    window.addEventListener('tj:app-ready', runPostReadyFlow, { once: true });
  }

  return flow;
}
