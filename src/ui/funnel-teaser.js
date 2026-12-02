/**
 * Post-handoff guide destiny teaser page (#funnelTeaser).
 * Full-screen two-layer experience (.ft-hero + .ft-sheet) matching V6.1 guides:
 * - Hero layer: guide invite video/poster, persona palette, concise opening line, primary CTA & scroll cue
 * - Sheet layer: calculated Four Pillars card, 3 data-backed hooks, 4 clickable route steps, collapsible TOC
 * Deduplicated per handoff timestamp so every fresh calculation from funnel.html reliably shows the teaser.
 */

import { HOME_THEMES, normalizeHomeThemeKey } from './home-theme.js';
import { getGuideRoute, buildGuideHooks, runGuideAction } from './guide-route.js';
import { esc } from '../tools2/escape.js';
import { focusSafely } from './focus.js';

const LAST_TS_KEY = 'wen_funnel_teaser_ts_v2';

const GUIDE_TEASER_MEDIA = Object.freeze({
  moonfox: {
    video: './art/yuebai-invite.mp4?v=76',
    poster: './art/yuebai-lord.webp',
    bg: '#090f17',
    card: '#111f2b',
    accent: '#b9dbef',
    accentSoft: '#d4e8f5',
    btnTop: '#315d7a',
    btnBottom: '#18374e',
    shadeRgb: '9,15,23',
  },
  diyan: {
    video: './art/diyan-invite.mp4?v=76',
    poster: './art/diyan-lord.webp',
    bg: '#0e0a07',
    card: '#1c140b',
    accent: '#dfb36c',
    accentSoft: '#f0d6a6',
    btnTop: '#8a6428',
    btnBottom: '#4a3212',
    shadeRgb: '14,10,7',
  },
  yuchen: {
    video: './art/yuchen-invite.mp4?v=76',
    poster: './art/yuchen-lord.webp',
    bg: '#10140e',
    card: '#1d251a',
    accent: '#d3dda6',
    accentSoft: '#e9efc8',
    btnTop: '#566440',
    btnBottom: '#313e26',
    shadeRgb: '16,20,14',
  },
  xingling: {
    video: './art/xiyao-invite.mp4?v=76',
    poster: './art/xiyao-lord.webp',
    bg: '#1b0d18',
    card: '#301623',
    accent: '#ff9ac6',
    accentSoft: '#ffd6e8',
    btnTop: '#b05082',
    btnBottom: '#7a2f59',
    shadeRgb: '27,13,24',
  },
  xingluo: {
    video: './art/xingluo-invite.mp4?v=76',
    poster: './art/xingluo-lord.webp',
    bg: '#0a0d20',
    card: '#141a33',
    accent: '#a9bcf5',
    accentSoft: '#d5defc',
    btnTop: '#46548c',
    btnBottom: '#2a3460',
    shadeRgb: '10,13,32',
  },
  muse: {
    video: './art/muse-invite.mp4?v=76',
    poster: './art/muse-lord.webp',
    bg: '#160d1a',
    card: '#24162b',
    accent: '#e6cf9a',
    accentSoft: '#f4e7c3',
    btnTop: '#6b3f7a',
    btnBottom: '#43224f',
    shadeRgb: '22,13,26',
  },
});

function buildOpeningLine(route, ctx, western) {
  const lead = route.reportLead || '盘面已经展开，先看清最关键的几处落点。';
  const dg = ctx?.dg && ctx?.dw ? `${ctx.dg}${ctx.dw}` : '';
  const st = typeof ctx?.wx?.st === 'boolean' ? (ctx.wx.st ? '身旺' : '身弱') : '';
  const sun = western?.astro?.sun?.name || '';
  if ((route.id === 'xingluo' || route.id === 'muse') && sun) {
    return `${lead}你的太阳落在${sun}，星图已经备好。`;
  }
  if (dg) {
    return `${lead}你命局日主为${dg}${st ? `（${st}）` : ''}，四柱已定。`;
  }
  return lead;
}

function buildPillarsHtml(ctx) {
  const b = ctx?.b;
  if (!b) return '';
  const cols = [
    { k: '年柱', p: b.Y },
    { k: '月柱', p: b.M },
    { k: '日柱', p: b.D },
    { k: '时柱', p: b.H },
  ];
  const cells = cols.map(({ k, p }) => `
    <div class="ft-pillar">
      <span class="ft-pillar-label">${k}</span>
      <strong class="ft-pillar-gz">${esc(`${p?.g || '—'}${p?.z || ''}`)}</strong>
    </div>
  `).join('');

  const summaryParts = [];
  if (ctx?.dg && ctx?.dw) summaryParts.push(`日主 ${ctx.dg}${ctx.dw}`);
  if (typeof ctx?.wx?.st === 'boolean') summaryParts.push(ctx.wx.st ? '身旺' : '身弱');
  if (ctx?.wx?.ys) summaryParts.push(`喜用 ${ctx.wx.ys}`);
  const summary = summaryParts.join(' · ');

  return `
    <section class="ft-card ft-pillars-card" aria-label="四柱八字速览">
      <div class="ft-card-head">
        <span class="ft-card-kicker">本命四柱</span>
        ${summary ? `<span class="ft-card-meta">${esc(summary)}</span>` : ''}
      </div>
      <div class="ft-pillars">${cells}</div>
    </section>
  `;
}

export function showFunnelTeaserIfNeeded({ handoffTs = 0, force = false } = {}) {
  const ctx = window._ctx;
  if (!ctx) return null;

  const tsKey = String(handoffTs || ctx?.input?.bd_raw || Date.now());
  if (!force) {
    try {
      if (handoffTs && sessionStorage.getItem(LAST_TS_KEY) === tsKey) return null;
      sessionStorage.setItem(LAST_TS_KEY, tsKey);
    } catch { /* ignore */ }
  }

  document.getElementById('funnelTeaser')?.remove();

  const themeKey = normalizeHomeThemeKey(document.documentElement?.dataset.homeTheme || 'moonfox');
  const theme = HOME_THEMES[themeKey] || HOME_THEMES.moonfox;
  const route = getGuideRoute(theme.id);
  const media = GUIDE_TEASER_MEDIA[route.id] || GUIDE_TEASER_MEDIA.moonfox;
  const hooks = buildGuideHooks(theme.id, ctx, window.__w3dData);
  const openingLine = buildOpeningLine(route, ctx, window.__w3dData);
  const reducedMotion = Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);

  const root = document.createElement('div');
  root.id = 'funnelTeaser';
  root.className = 'funnel-teaser';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', `${theme.name}的命盘预告`);
  // 关闭后要把焦点还回去：优先还给打开前的元素，否则落到报告页的菜单键。
  // 不还原的话焦点会留在 <body>，下一次 Tab 会从文档开头遍历，
  // 第一个命中的是仍在 Tab 序列里的侧边抽屉——看上去就像「侧菜单栏自己弹出来」。
  const returnFocus = document.activeElement;
  const page2 = document.getElementById('page2');
  const page2WasInert = page2?.hasAttribute('inert') || false;
  if (page2 && !page2WasInert) page2.setAttribute('inert', '');

  root.style.setProperty('--ft-bg', media.bg);
  root.style.setProperty('--ft-card', media.card);
  root.style.setProperty('--ft-accent', media.accent);
  root.style.setProperty('--ft-accent-soft', media.accentSoft);
  root.style.setProperty('--ft-btn-top', media.btnTop);
  root.style.setProperty('--ft-btn-bottom', media.btnBottom);
  root.style.setProperty('--ft-shade-rgb', media.shadeRgb);

  const pillarsHtml = buildPillarsHtml(ctx);
  const hooksHtml = hooks.map((h) => `
    <div class="funnel-teaser-hook">
      <small>${esc(h.label)}</small>
      <b>${esc(h.value)}</b>
    </div>
  `).join('');

  const routeHtml = route.steps.map((step, idx) => `
    <button type="button" class="funnel-teaser-step" data-step-idx="${idx}">
      <span class="funnel-teaser-step-num">${idx + 1}</span>
      <span class="funnel-teaser-step-copy">
        <b>${esc(step.label)}</b>
        <small>${esc(step.hint)}</small>
      </span>
      <span class="funnel-teaser-step-arrow" aria-hidden="true">›</span>
    </button>
  `).join('');

  root.innerHTML = `
    <div class="ft-scroll" id="ftScroll">
      <section class="ft-hero">
        <div class="ft-media" aria-hidden="true">
          ${reducedMotion
            ? `<img class="ft-poster" src="${esc(media.poster)}" alt="">`
            : `<video class="ft-video" autoplay muted loop playsinline preload="auto" poster="${esc(media.poster)}" src="${esc(media.video)}"></video>`}
          <div class="ft-hero-shade"></div>
        </div>
        <button type="button" class="ft-skip-top" data-teaser-close aria-label="跳过预告直接看报告">直接看报告 ×</button>
        <div class="ft-hero-inner">
          <p class="ft-identity">${esc(theme.name)} · ${esc(route.title || theme.role)}</p>
          <h2 class="ft-open">${esc(openingLine)}</h2>
          <div class="ft-hero-actions">
            <button type="button" class="funnel-teaser-cta" data-teaser-primary>${esc(route.ctaLabel || '查看完整报告')}</button>
            <button type="button" class="ft-scroll-cue" data-teaser-scroll>
              <span>向下查看命盘速览</span>
              <span aria-hidden="true">↓</span>
            </button>
          </div>
        </div>
      </section>

      <div class="ft-sheet" id="ftSheet">
        ${pillarsHtml}
        ${hooksHtml ? `
          <section class="ft-card" aria-label="关键命盘要点">
            <div class="ft-card-head">
              <span class="ft-card-kicker">${esc(theme.name)}先为你圈出的重点</span>
            </div>
            <div class="funnel-teaser-hooks">${hooksHtml}</div>
          </section>
        ` : ''}
        <section class="ft-card" aria-label="引路人阅读路线">
          <div class="ft-card-head">
            <span class="ft-card-kicker">四步阅读路线</span>
            <span class="ft-card-meta">点任一步直接落位</span>
          </div>
          <div class="funnel-teaser-route">${routeHtml}</div>
        </section>
        <details class="funnel-teaser-toc">
          <summary>完整报告里还有什么？</summary>
          <ul>
            <li>东方命理：四柱八字、十神格局、大运流年、紫微斗数、情感与人际</li>
            <li>西方星象：3D 本命星盘、太阳 / 月亮 / 上升解析、星座运程、生命灵数</li>
            <li>互动工具：塔罗牌阵、MBTI、双人合盘、择日、风水、答案之书与万年历</li>
            <li>问问大师对话：随时结合你的命盘与星盘多轮追问</li>
          </ul>
        </details>
        <div class="funnel-teaser-actions">
          <button type="button" class="funnel-teaser-cta" data-teaser-primary>${esc(route.ctaLabel || '查看完整报告')}</button>
          <button type="button" class="funnel-teaser-skip" data-teaser-close>直接看报告</button>
        </div>
        <p class="ft-trust">推演结果已在本机生成 · 引路人仅安排阅读顺序，不改变排盘结论</p>
      </div>
    </div>
  `;

  const videoEl = root.querySelector('.ft-video');
  if (videoEl) {
    videoEl.addEventListener('error', () => {
      const img = document.createElement('img');
      img.className = 'ft-poster';
      img.src = media.poster;
      img.alt = '';
      videoEl.replaceWith(img);
    });
    const p = videoEl.play?.();
    if (p && typeof p.catch === 'function') p.catch(() => {});
  }

  const close = () => {
    try { videoEl?.pause?.(); } catch { /* ignore */ }
    root.remove();
    window.removeEventListener('keydown', onKey);
    if (page2 && !page2WasInert) page2.removeAttribute('inert');
    window.__wenFlow?.onTeaserClosed?.();
    // 必须在这里交还焦点：覆盖层已从 DOM 移除，不还原就留在 <body>，
    // 下一次 Tab 会越过报告页直接落进侧边抽屉。
    if (returnFocus?.isConnected && returnFocus !== document.body) {
      focusSafely(returnFocus);
    } else {
      focusSafely(document.getElementById('p2MenuBtn'));
    }
  };

  const onKey = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
    }
  };

  root.addEventListener('click', (e) => {
    if (e.target.closest('[data-teaser-close]')) {
      close();
      return;
    }
    if (e.target.closest('[data-teaser-scroll]')) {
      const sheet = root.querySelector('#ftSheet');
      sheet?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
      return;
    }
    if (e.target.closest('[data-teaser-primary]')) {
      close();
      runGuideAction(route.primaryAction);
      return;
    }
    const stepBtn = e.target.closest('[data-step-idx]');
    if (stepBtn) {
      const idx = Number(stepBtn.dataset.stepIdx);
      const step = route.steps[idx];
      close();
      if (step?.action) runGuideAction(step.action);
    }
  });

  window.addEventListener('keydown', onKey);
  document.body.appendChild(root);
  window.__wenFlow?.onTeaserOpen?.();
  focusSafely(root.querySelector('[data-teaser-primary]'));
  return root;
}
