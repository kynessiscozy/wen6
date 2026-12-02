/**
 * Result page navigation controller:
 * - Page 1 <-> Page 2 transitions (showPage2, goBack)
 * - 5-view bottom dock (s-report / s-ming|s-yun|s-rel / WEN / s-astro / s-adv)
 * - Eastern sub-bar (命盘 / 运势 / 关系) and Western sub-tabs (本命 / 运程 / 灵数)
 * - Universal jumpTo(secId, cardKey, subTab) that wakes any nested pane
 * - Liquid Glass strength toggle (setGlassMode) & tab indicator animation
 */

import { closeAskPage } from './ask.js';

const GLASS_KEY = 'tj_glass_mode';
const VALID_GLASS = new Set(['clear', 'standard', 'tinted']);
let lastEastSec = 's-ming';

function viewNameForSection(secId) {
  if (secId === 's-report') return 'report';
  if (secId === 's-astro') return 'astro';
  if (secId === 's-adv') return 'tools';
  return 'ming';
}

function titleForSection(secId) {
  if (secId === 's-report') return '报告总览';
  if (secId === 's-astro') return '西方星相';
  if (secId === 's-adv') return '互动工具';
  return '';
}

export function moveTabIndicator(activeBtn) {
  const bar = document.getElementById('tabBar');
  if (!bar || !activeBtn) return;
  const inner = bar.querySelector('.tab-bar-inner');
  if (!inner) return;
  let indicator = inner.querySelector('.tab-indicator');
  if (!indicator) {
    indicator = document.createElement('span');
    indicator.className = 'tab-indicator';
    indicator.setAttribute('aria-hidden', 'true');
    inner.appendChild(indicator);
  }
  const innerRect = inner.getBoundingClientRect();
  const btnRect = activeBtn.getBoundingClientRect();
  if (!btnRect.width) return;
  indicator.style.transform = `translateX(${Math.round(btnRect.left - innerRect.left)}px)`;
  indicator.style.width = `${Math.round(btnRect.width)}px`;
  indicator.classList.add('ready');
}

export function activateAstroTab(key = 'astro') {
  const sec = document.getElementById('s-astro');
  if (!sec) return;
  const topGroup = document.getElementById('astroModeGroup');
  if (topGroup) {
    topGroup.querySelectorAll('.mode-top-switch').forEach((t) => {
      const on = t.dataset.astro === key;
      t.classList.toggle('active', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
    });
  }
  const tabs = sec.querySelectorAll('.astro-tab');
  const panes = sec.querySelectorAll('.astro-pane');
  tabs.forEach((t) => {
    const on = t.dataset.astro === key;
    t.classList.toggle('active', on);
    t.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  panes.forEach((p) => {
    p.classList.toggle('active', p.dataset.astro === key);
  });
  const sc = document.getElementById('p2Scroll');
  if (sc) sc.scrollTop = 0;
  window.dispatchEvent(new CustomEvent('tj:astro-tab', { detail: { key } }));
}

export function openResultView(secId = 's-ming') {
  // Always exit full-page WEN chat when navigating to a report section
  if (document.body.classList.contains('wen-page')) {
    closeAskPage({ silent: true });
  }

  // Ensure result page shell & dock are active whenever a result section is opened
  const p2 = document.getElementById('page2');
  if (p2 && (!p2.classList.contains('active') || p2.classList.contains('hidden'))) {
    showPage2();
  }

  let targetId = secId;
  if (targetId === 's-ming' || targetId === 's-yun' || targetId === 's-rel') {
    lastEastSec = targetId;
  }

  const sections = document.querySelectorAll('#p2Inner .sec');
  let targetEl = document.getElementById(targetId);
  if (!targetEl && sections.length) {
    targetEl = sections[0];
    targetId = targetEl.id;
  }

  sections.forEach((sec) => {
    sec.classList.toggle('active', sec.id === targetId);
  });

  const viewName = viewNameForSection(targetId);
  document.body.dataset.resultView = viewName;

  // Sync Eastern & Western top segmented tabs vs static top title
  const eastGroup = document.getElementById('eastModeGroup');
  const astroGroup = document.getElementById('astroModeGroup');
  const topTitle = document.getElementById('p2TopTitle');
  const isEast = targetId === 's-ming' || targetId === 's-yun' || targetId === 's-rel';
  const isAstro = targetId === 's-astro';

  if (eastGroup) {
    eastGroup.hidden = !isEast;
    if (isEast) {
      eastGroup.querySelectorAll('.mode-top-switch').forEach((btn) => {
        const on = btn.dataset.east === targetId;
        btn.classList.toggle('active', on);
        btn.setAttribute('aria-selected', on ? 'true' : 'false');
      });
    }
  }
  if (astroGroup) {
    astroGroup.hidden = !isAstro;
  }
  if (topTitle) {
    const title = titleForSection(targetId);
    topTitle.textContent = title;
    topTitle.hidden = isEast || isAstro || !title;
  }

  // Sync bottom dock active state
  const dockTabs = document.querySelectorAll('#tabBar .tab-item');
  let activeDockBtn = null;
  dockTabs.forEach((btn) => {
    const btnView = btn.dataset.view;
    const on = btnView === viewName;
    btn.classList.toggle('active', on);
    btn.setAttribute('aria-current', on ? 'page' : 'false');
    if (on) activeDockBtn = btn;
  });
  const aiFab = document.getElementById('aiFab');
  if (aiFab) {
    aiFab.classList.remove('active');
    aiFab.setAttribute('aria-current', 'false');
  }
  if (activeDockBtn) {
    requestAnimationFrame(() => moveTabIndicator(activeDockBtn));
  }

  // Keep system mode synchronized for western 3D & styling rules
  if (typeof window.setSystemMode === 'function') {
    if (isAstro) {
      window.setSystemMode('western');
      const activeAstroKey =
        document.querySelector('#astroModeGroup .mode-top-switch.active')?.dataset.astro ||
        document.querySelector('#s-astro .astro-pane.active')?.dataset.astro ||
        'astro';
      activateAstroTab(activeAstroKey);
    } else if (isEast) {
      window.setSystemMode('eastern');
    }
  }

  // Trigger 3D tools ring refresh if entering tools tab
  if (targetId === 's-adv') {
    setTimeout(() => {
      window._tools3DRing?.onTabShow?.();
    }, 60);
  }

  const sc = document.getElementById('p2Scroll');
  if (sc) sc.scrollTop = 0;
}

export function switchTab(el) {
  if (!el) return;
  const sec = el.dataset?.sec;
  if (!sec) return;
  if (el.dataset.view === 'ming') {
    openResultView(lastEastSec || 's-ming');
  } else {
    openResultView(sec);
  }
}

export function showPage2() {
  const p1 = document.getElementById('page1');
  const p2 = document.getElementById('page2');
  const tabBar = document.getElementById('tabBar');
  if (p1) {
    p1.classList.add('hidden');
    p1.setAttribute('aria-hidden', 'true');
    p1.setAttribute('inert', '');
  }
  if (p2) {
    p2.classList.remove('hidden');
    p2.classList.add('active');
    p2.removeAttribute('aria-hidden');
    p2.removeAttribute('inert');
  }
  if (tabBar) {
    tabBar.classList.add('show');
  }
  document.body.classList.remove('home');
  document.body.classList.add('report-active');
}

export function goBack() {
  const wasReport = document.body.classList.contains('report-active');
  if (document.body.classList.contains('wen-page')) {
    closeAskPage({ silent: true });
  }
  const p1 = document.getElementById('page1');
  const p2 = document.getElementById('page2');
  const tabBar = document.getElementById('tabBar');
  if (p2) {
    p2.classList.remove('active');
    p2.classList.add('hidden');
    p2.setAttribute('aria-hidden', 'true');
    p2.setAttribute('inert', '');
  }
  if (tabBar) {
    tabBar.classList.remove('show');
  }
  document.body.classList.remove('report-active');
  document.body.classList.add('home');
  if (p1 && document.documentElement.dataset.entry !== 'funnel') {
    p1.classList.remove('hidden');
    p1.removeAttribute('aria-hidden');
    p1.removeAttribute('inert');
  }
  // 退出报告后把状态交还给入口状态机：漏斗模式下由它决定是回到可操作的
  // 待机入口卡，还是直接开表单；这里不再无条件弹表单抢屏。
  window.__wenFlow?.onReportBack?.({ wasReport, formOpened: false });
  // Non-funnel entries keep the historical "重新推演" shortcut.
  if (document.documentElement.dataset.entry !== 'funnel' && typeof window.TJOpenForm === 'function') {
    window.TJOpenForm();
  }
}

/**
 * Wake a section, activate any inner sub-pane containing `cardKey`, and scroll smoothly.
 */
export function jumpTo(secId, cardKey = null, subTab = null) {
  if (secId) {
    openResultView(secId);
  }
  const sec = secId ? document.getElementById(secId) : document;
  if (!sec) return;

  if (subTab) {
    if (secId === 's-ming') window.TJActivateMingTab?.(subTab);
    else if (secId === 's-yun') window.TJActivateYunTab?.(subTab);
    else if (secId === 's-rel') window.TJActivateRelTab?.(subTab);
    else if (secId === 's-astro') activateAstroTab(subTab);
  }

  if (!cardKey) return;

  setTimeout(() => {
    const card = sec.querySelector(`[data-card="${cardKey}"]`) || document.getElementById(cardKey);
    if (!card) return;

    // Auto-activate whichever pane holds the target card
    const paneRules = [
      ['.ming-pane', 'data-ming', (k) => window.TJActivateMingTab?.(k)],
      ['.yun-pane', 'data-yun', (k) => window.TJActivateYunTab?.(k)],
      ['.rel-pane', 'data-rel', (k) => window.TJActivateRelTab?.(k)],
      ['.astro-pane', 'data-astro', (k) => activateAstroTab(k)],
      ['.wastro-pane', 'data-wastro', (k) => window.TJActivateWastroTab?.(k)],
      ['.whoro-pane', 'data-whoro', (k) => window.TJActivateWhoroTab?.(k)],
      ['.wnum-pane', 'data-wnum', (k) => window.TJActivateWnumTab?.(k)],
    ];
    for (const [sel, attr, fn] of paneRules) {
      const pane = card.closest(sel);
      if (pane && !pane.classList.contains('active')) {
        const key = pane.getAttribute(attr);
        if (key) fn(key);
      }
    }

    const reduced = Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
    card.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  }, 55);
}

export function setGlassMode(mode = 'standard') {
  const next = VALID_GLASS.has(mode) ? mode : 'standard';
  document.documentElement.setAttribute('data-glass', next);
  try {
    localStorage.setItem(GLASS_KEY, next);
  } catch { /* ignore */ }
  document.querySelectorAll('#lgPanel .lg-opt').forEach((opt) => {
    opt.classList.toggle('active', opt.dataset.mode === next);
  });
}

export function initNavigationUI() {
  // Restore persisted glass strength
  try {
    const saved = localStorage.getItem(GLASS_KEY);
    if (saved && VALID_GLASS.has(saved)) setGlassMode(saved);
  } catch { /* ignore */ }

  // Back-to-top button visibility on scroll
  const sc = document.getElementById('p2Scroll');
  const topBtn = document.getElementById('backToTop');
  if (sc && topBtn) {
    sc.addEventListener('scroll', () => {
      topBtn.classList.toggle('show', sc.scrollTop > 360);
    }, { passive: true });
  }

  // Re-align tab indicator on viewport resize
  window.addEventListener('resize', () => {
    const active = document.querySelector('#tabBar .tab-item.active');
    if (active) moveTabIndicator(active);
  }, { passive: true });
}
