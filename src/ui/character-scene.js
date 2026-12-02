/**
 * Home character scene lifecycle: sets resting animation readiness without
 * interfering with funnel-only entry mode.
 */

export function initCharacterScene() {
  const scene = document.getElementById('characterScene');
  if (!scene) return { setState: () => {} };

  const reduced = Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
  scene.dataset.sceneReady = 'true';
  if (reduced) {
    scene.dataset.reducedMotion = 'true';
  }

  return {
    setState(state) {
      if (!scene) return;
      if (state) scene.dataset.sceneState = String(state);
      else delete scene.dataset.sceneState;
    },
  };
}
