/**
 * Gentle pointer parallax and camera shot controller for the home character scene.
 * Automatically disabled when prefers-reduced-motion is active or page1 is inert.
 */

export function initCharacterCamera() {
  const scene = document.getElementById('characterScene');
  if (!scene) return { setShot: () => {} };

  const reduced = Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
  const page1 = document.getElementById('page1');

  if (!reduced && window.matchMedia?.('(pointer: fine)')?.matches) {
    let rafId = 0;
    let targetX = 0;
    let targetY = 0;

    const commit = () => {
      rafId = 0;
      scene.style.setProperty('--cam-shift-x', `${(targetX * 6).toFixed(2)}px`);
      scene.style.setProperty('--cam-shift-y', `${(targetY * 4).toFixed(2)}px`);
    };

    const onMove = (e) => {
      if (page1?.hasAttribute('inert')) return;
      const rect = scene.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      targetX = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width - 0.5) * 2));
      targetY = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height - 0.5) * 2));
      if (!rafId) rafId = requestAnimationFrame(commit);
    };

    const onLeave = () => {
      targetX = 0;
      targetY = 0;
      if (!rafId) rafId = requestAnimationFrame(commit);
    };

    scene.addEventListener('pointermove', onMove, { passive: true });
    scene.addEventListener('pointerleave', onLeave, { passive: true });
  }

  return {
    setShot(shot = 'close') {
      scene.dataset.cameraShot = shot;
    },
  };
}
