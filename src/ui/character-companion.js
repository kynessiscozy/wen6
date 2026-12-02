/**
 * Home character companion controller.
 * Wires the home portrait & primary CTA to open the birth form, applies
 * character assets to #page1, and tracks report readiness.
 */

import { applyCharacterAssets, JIANGJIANG } from '../character/wenwen.js';

export function initCharacterCompanion({
  deferHomeAssets = false,
  openForm = () => {},
  openAsk = () => {},
} = {}) {
  let currentCharacter = JIANGJIANG;
  let assetsLoaded = !deferHomeAssets;

  const page1 = document.getElementById('page1');
  const portraitBtn = document.getElementById('characterPortraitButton');
  const mainCta = document.getElementById('homeCtaMain');

  const syncAssets = () => {
    if (!page1) return;
    applyCharacterAssets(page1, currentCharacter);
    assetsLoaded = true;
  };

  if (portraitBtn) {
    portraitBtn.addEventListener('click', () => openForm());
  }
  if (mainCta) {
    mainCta.addEventListener('click', () => openForm());
  }

  // If page1 becomes active (non-funnel mode), load assets lazily.
  if (deferHomeAssets && document.documentElement?.dataset.entry !== 'funnel') {
    if (typeof window.requestIdleCallback === 'function') {
      window.requestIdleCallback(syncAssets, { timeout: 1200 });
    } else {
      setTimeout(syncAssets, 300);
    }
  } else if (!deferHomeAssets) {
    syncAssets();
  }

  return {
    getCharacter: () => currentCharacter,
    setHomeCharacter(character) {
      if (!character) return;
      currentCharacter = character;
      if (assetsLoaded || document.documentElement?.dataset.entry !== 'funnel') {
        syncAssets();
      }
      if (portraitBtn && character.name) {
        portraitBtn.setAttribute('aria-label', `点击同行形象${character.name}，填写出生信息`);
      }
    },
    onReportReady({ isDemo = false } = {}) {
      if (document.body) {
        document.body.dataset.reportDemo = isDemo ? 'true' : 'false';
      }
    },
    openAsk,
  };
}
