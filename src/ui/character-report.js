/**
 * Editorial Destiny Dossier (#characterResultHero) for the Report Overview page (#s-report).
 * Transforms raw Eastern/Western readings into a calm, magazine-grade reading journey
 * with zero box-in-box clutter and seamless integration into the active guide's obsidian-ink palette.
 */

import { HOME_THEMES, normalizeHomeThemeKey } from './home-theme.js';
import { getGuideRoute, runGuideAction } from './guide-route.js';
import { getWesternProfile } from '../engines/western-context.js';
import { buildReportDossier } from './report-dossier.js';
import { esc } from '../tools2/escape.js';

function getActiveTheme() {
  const key = normalizeHomeThemeKey(document.documentElement?.dataset.homeTheme || 'moonfox');
  return HOME_THEMES[key] || HOME_THEMES.moonfox;
}

export function mountCharacterReport({ ctx, western, isDemo = false } = {}) {
  const reportLead = document.getElementById('reportLead');
  const hostSection = reportLead || document.getElementById('s-report') || document.getElementById('s-ming') || document.getElementById('p2Inner');
  if (!hostSection) return null;

  const theme = getActiveTheme();
  const route = getGuideRoute(theme.id);
  const westernProfile = ctx ? getWesternProfile(ctx) : null;
  const dossier = buildReportDossier({
    ctx,
    westernProfile,
    westernData: western,
    theme,
    route,
  });

  const heroArtSrc = theme.character?.assets?.hero?.src || '';
  const portraitSrc = theme.character?.assets?.portrait?.src || '';
  const backdropMobile = theme.backdrop?.mobile || '';
  const backdropWide = theme.backdrop?.wide || '';
  const coverSrc = heroArtSrc || backdropWide || portraitSrc;

  document.getElementById('characterResultHero')?.remove();

  const hero = document.createElement('article');
  hero.id = 'characterResultHero';
  hero.className = 'rep-dossier';
  hero.dataset.reportDemo = isDemo ? 'true' : 'false';
  hero.dataset.guideId = theme.id;

  const pillarsHtml = dossier.pillars.length
    ? `
      <button type="button" class="rep-coord-block rep-coord-east" data-dossier-jump="s-ming" aria-label="查看完整东方四柱命盘">
        <div class="rep-coord-top">
          <span class="rep-coord-kicker">东方四柱</span>
          <span class="rep-coord-meta">${esc(dossier.easternMeta || '八字原局')}</span>
        </div>
        <div class="rep-pillars">
          ${dossier.pillars.map((p) => `
            <div class="rep-pillar">
              <span class="rep-pillar-lbl">${esc(p.label)}</span>
              <span class="rep-pillar-gz">
                <em class="${esc(p.gClass)}">${esc(p.g)}</em><em class="${esc(p.zClass)}">${esc(p.z)}</em>
              </span>
            </div>
          `).join('')}
        </div>
      </button>
    `
    : '';

  const westernHtml = `
    <button type="button" class="rep-coord-block rep-coord-west" data-dossier-jump="s-astro" aria-label="进入 3D 星相剧场查看星盘与灵数">
      <div class="rep-coord-top">
        <span class="rep-coord-kicker">西方星相 · 灵数</span>
        <span class="rep-coord-meta">3D 星相剧场 ↗</span>
      </div>
      <div class="rep-west-strip">
        ${dossier.westernCoords.map((item) => `
          <div class="rep-west-cell">
            <span>${esc(item.label)}</span>
            <b>${esc(item.value)}</b>
          </div>
        `).join('')}
      </div>
    </button>
  `;

  const insightsHtml = dossier.insights.map((ins, idx) => {
    const scoresHtml = ins.scores
      ? `
        <div class="rep-score-grid" aria-label="今年四维势能评分">
          ${ins.scores.map((s) => `
            <div class="rep-score-row${s.isPeak ? ' is-peak' : ''}">
              <div class="rep-score-head">
                <span>${esc(s.label)}</span>
                <b>${esc(String(s.score))}</b>
              </div>
              <div class="rep-score-track" aria-hidden="true">
                <i style="width:${Math.max(8, Math.min(100, s.score))}%"></i>
              </div>
            </div>
          `).join('')}
        </div>
      `
      : '';

    return `
      <section class="rep-insight" data-insight-idx="${idx}">
        <div class="rep-insight-head">
          <span class="rep-insight-num" aria-hidden="true">${esc(ins.index)}</span>
          <span class="rep-insight-kicker">${esc(ins.kicker)}</span>
        </div>
        <h3 class="rep-insight-title">${esc(ins.title)}</h3>
        <p class="rep-insight-body">${esc(ins.body)}</p>
        ${scoresHtml}
        <button type="button" class="rep-insight-link" data-insight-idx="${idx}">
          <span>${esc(ins.cta)}</span>
          <span class="rep-arrow" aria-hidden="true">→</span>
        </button>
      </section>
    `;
  }).join('');

  const chaptersHtml = dossier.chapters.map((ch) => `
    <button type="button" class="rep-chapter-row" data-route-idx="${ch.idx}">
      <span class="rep-chapter-num">${esc(ch.num)}</span>
      <span class="rep-chapter-copy">
        <b>${esc(ch.label)}</b>
        <small>${esc(ch.hint)}</small>
      </span>
      <span class="rep-chapter-go" aria-hidden="true">→</span>
    </button>
  `).join('');

  hero.innerHTML = `
    <header class="rep-cover">
      <div class="rep-cover-media" aria-hidden="true">
        ${coverSrc ? `
          <picture>
            ${!heroArtSrc && backdropMobile ? `<source media="(max-width: 720px)" srcset="${esc(backdropMobile)}">` : ''}
            <img class="rep-cover-img" src="${esc(coverSrc)}" alt="" decoding="async">
          </picture>
        ` : ''}
        <div class="rep-cover-veil"></div>
      </div>

      <div class="rep-cover-bar">
        <div class="rep-guide-id">
          <span class="rep-guide-seal" aria-hidden="true">${esc(theme.name.slice(0, 1))}</span>
          <span class="rep-guide-name">${esc(theme.name)}</span>
          <span class="rep-guide-role">${esc(route.title || theme.role)}</span>
          ${isDemo ? '<span class="rep-demo-tag">示例档案</span>' : ''}
        </div>
        <button type="button" class="rep-ask-btn" data-action="ask-guide">
          向${esc(theme.name)}追问 <span aria-hidden="true">↗</span>
        </button>
      </div>

      <div class="rep-cover-copy">
        <p class="rep-eyebrow">${esc(dossier.eyebrow)}</p>
        <h2 class="rep-headline">${esc(dossier.headline)}</h2>
        <p class="rep-hook">${esc(dossier.hook)}</p>
      </div>
    </header>

    <section class="rep-coords" aria-label="东西命盘核心坐标">
      ${pillarsHtml}
      ${westernHtml}
    </section>

    <section class="rep-stream" aria-label="此刻最值得先看的三处落点">
      <div class="rep-section-head">
        <span class="rep-section-kicker">DOSSIER HIGHLIGHTS</span>
        <h3>此刻最值得先看的三处落点</h3>
      </div>
      <div class="rep-insights-list">${insightsHtml}</div>
    </section>

    <section class="rep-chapters" aria-label="${esc(theme.name)}的推荐深读章节">
      <div class="rep-section-head">
        <span class="rep-section-kicker">CURATED JOURNEY</span>
        <h3>${esc(theme.name)}为你排好的深读顺序</h3>
      </div>
      <div class="rep-chapter-list">${chaptersHtml}</div>
    </section>
  `;

  hostSection.prepend(hero);

  hero.addEventListener('click', (e) => {
    const jumpEl = e.target.closest('[data-dossier-jump]');
    if (jumpEl) {
      window.TJOpenResultView?.(jumpEl.dataset.dossierJump);
      return;
    }
    const insightBtn = e.target.closest('.rep-insight-link');
    if (insightBtn) {
      const idx = Number(insightBtn.dataset.insightIdx);
      const item = dossier.insights[idx];
      if (item?.action) runGuideAction(item.action);
      return;
    }
    const routeBtn = e.target.closest('.rep-chapter-row');
    if (routeBtn) {
      const idx = Number(routeBtn.dataset.routeIdx);
      const step = route.steps[idx];
      if (step?.action) runGuideAction(step.action);
      return;
    }
    const askBtn = e.target.closest('[data-action="ask-guide"]');
    if (askBtn) {
      const askStep = route.steps.find((s) => s.action?.type === 'ask');
      runGuideAction(askStep?.action || { type: 'ask', basis: 'eastern' });
    }
  });

  return hero;
}
