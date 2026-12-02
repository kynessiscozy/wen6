/**
 * Calculation ritual overlay (#calculationOverlay).
 * Shows the selected guide's backdrop, props, portrait, and revealed four pillars
 * during a real calculation; supports autoAdvance (funnel handoff) and skip.
 */

import { HOME_THEMES, normalizeHomeThemeKey } from './home-theme.js';
import { getGuideRoute } from './guide-route.js';
import { focusSafely } from './focus.js';

function getCurrentTheme() {
  const key = normalizeHomeThemeKey(document.documentElement?.dataset.homeTheme || 'moonfox');
  return HOME_THEMES[key] || HOME_THEMES.moonfox;
}

function hydrateCalculationAssets(overlay, theme) {
  if (!overlay || !theme) return;
  overlay.dataset.calculationTheme = theme.id;

  const backdrop = overlay.querySelector('[data-calculation-backdrop]');
  if (backdrop && theme.backdrop) {
    const mobile = window.innerWidth <= 760;
    const src = mobile ? theme.backdrop.mobile : theme.backdrop.wide;
    if (src && backdrop.getAttribute('src') !== src) {
      backdrop.setAttribute('src', src);
    }
  }

  const portrait = overlay.querySelector('[data-calculation-portrait]');
  const portraitSrc = theme.character?.assets?.portrait?.src;
  if (portrait && portraitSrc && portrait.getAttribute('src') !== portraitSrc) {
    portrait.setAttribute('src', portraitSrc);
    portrait.alt = theme.character?.assets?.portrait?.alt || theme.name || '';
  }

  // Hydrate theme-specific calculation props lazily
  const propsGroup = overlay.querySelector(`.calculation-props--${theme.id}`);
  if (propsGroup) {
    propsGroup.querySelectorAll('[data-calculation-src]').forEach((img) => {
      const src = img.dataset.calculationSrc;
      if (src && !img.getAttribute('src')) img.setAttribute('src', src);
    });
    propsGroup.querySelectorAll('[data-calculation-asset]').forEach((img) => {
      const assetKey = img.dataset.calculationAsset;
      const asset = theme.character?.assets?.[assetKey];
      if (asset?.src && !img.getAttribute('src')) img.setAttribute('src', asset.src);
    });
  }
}

export function warmCharacterCalculation() {
  const overlay = document.getElementById('calculationOverlay');
  if (!overlay) return;
  hydrateCalculationAssets(overlay, getCurrentTheme());
}

export function beginCharacterCalculation({ autoAdvance = false } = {}) {
  const overlay = document.getElementById('calculationOverlay');
  if (!overlay) {
    return {
      paint: () => Promise.resolve(),
      showResult: () => {},
      wait: () => Promise.resolve(),
      close: () => {},
    };
  }

  const theme = getCurrentTheme();
  const route = getGuideRoute(theme.id);
  const reduced = Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
  const prevFocus = document.activeElement;

  hydrateCalculationAssets(overlay, theme);

  const byline = document.getElementById('calculationByline');
  const title = document.getElementById('calculationTitle');
  const status = document.getElementById('calculationStatus');
  const continueBtn = document.getElementById('calculationContinue');
  const skipBtn = document.getElementById('calculationSkip');

  if (byline) byline.textContent = `${theme.name} · ${route.title || theme.role}`;
  if (title) title.textContent = '正在排盘推演';
  if (status) status.textContent = route.veilLine || '排定四柱，合参星位…';
  overlay.querySelectorAll('[data-calculation-pillar]').forEach((el) => {
    el.textContent = '—';
  });

  if (continueBtn) continueBtn.hidden = true;
  if (skipBtn) skipBtn.hidden = false;

  overlay.hidden = false;
  overlay.dataset.calculationState = 'computing';
  delete overlay.dataset.animationSkipped;
  overlay.classList.remove('is-done', 'is-closing');
  overlay.classList.add('is-open');
  document.body.classList.add('calculation-open');
  focusSafely(overlay);

  let settled = false;
  let resolveWait = null;
  let autoTimer = null;
  const waitPromise = new Promise((resolve) => {
    resolveWait = resolve;
  });

  const finish = () => {
    if (settled) return;
    settled = true;
    if (autoTimer) {
      clearTimeout(autoTimer);
      autoTimer = null;
    }
    resolveWait?.();
  };

  const onContinue = () => finish();
  const onSkip = () => {
    overlay.dataset.animationSkipped = 'true';
    finish();
  };
  const onOverlayClick = (e) => {
    if (overlay.dataset.calculationState === 'ready' && !e.target.closest('button')) {
      finish();
    }
  };
  const onKeyDown = (e) => {
    if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
      if (overlay.dataset.calculationState === 'ready' || e.key === 'Escape') {
        e.preventDefault();
        finish();
      }
    }
  };

  continueBtn?.addEventListener('click', onContinue);
  skipBtn?.addEventListener('click', onSkip);
  overlay.addEventListener('click', onOverlayClick);
  overlay.addEventListener('keydown', onKeyDown);

  let closed = false;
  const close = ({ restoreFocus = false } = {}) => {
    if (closed) return;
    closed = true;
    finish();
    continueBtn?.removeEventListener('click', onContinue);
    skipBtn?.removeEventListener('click', onSkip);
    overlay.removeEventListener('click', onOverlayClick);
    overlay.removeEventListener('keydown', onKeyDown);
    overlay.classList.remove('is-open', 'is-done');
    delete overlay.dataset.calculationState;
    overlay.hidden = true;
    document.body.classList.remove('calculation-open');
    if (restoreFocus && prevFocus?.isConnected) {
      focusSafely(prevFocus);
    }
  };

  return {
    paint() {
      return new Promise((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(resolve));
      });
    },
    showResult(bazi) {
      if (bazi) {
        const pillars = {
          Y: `${bazi.Y?.g || ''}${bazi.Y?.z || ''}`,
          M: `${bazi.M?.g || ''}${bazi.M?.z || ''}`,
          D: `${bazi.D?.g || ''}${bazi.D?.z || ''}`,
          H: `${bazi.H?.g || ''}${bazi.H?.z || ''}`,
        };
        overlay.querySelectorAll('[data-calculation-pillar]').forEach((el) => {
          const key = el.dataset.calculationPillar;
          if (pillars[key]) el.textContent = pillars[key];
        });
      }
      overlay.dataset.calculationState = 'ready';
      overlay.classList.add('is-done');
      if (title) title.textContent = '四柱已成';
      if (status) status.textContent = `${theme.name}已为你整理好东方命盘与西方星图。`;
      if (continueBtn) {
        continueBtn.hidden = false;
        if (!autoAdvance && !reduced) {
          focusSafely(continueBtn);
        }
      }
      if (autoAdvance || reduced) {
        autoTimer = setTimeout(finish, reduced ? 160 : 720);
      }
    },
    wait() {
      return waitPromise;
    },
    close,
  };
}
