/**
 * Section tab coordination & evidence tracer for report cards.
 * Exposes window.TJBuildSectionTabs and window.TJTraceEvidence.
 */

function activateFirstAvailable(sec, cls) {
  if (!sec) return;
  const tabs = [...sec.querySelectorAll(`.${cls}-tab`)];
  const panes = [...sec.querySelectorAll(`.${cls}-pane`)];
  if (!tabs.length || !panes.length) return;
  const hasActive = tabs.some((t) => t.classList.contains('active'));
  if (!hasActive) {
    const first = tabs[0];
    first.classList.add('active');
    first.setAttribute('aria-selected', 'true');
    const key = first.dataset[cls] || first.getAttribute(`data-${cls}`);
    panes.forEach((p) => {
      const pKey = p.dataset[cls] || p.getAttribute(`data-${cls}`);
      p.classList.toggle('active', pKey === key);
    });
  }
}

export function buildSectionTabs() {
  const sMing = document.getElementById('s-ming');
  const sYun = document.getElementById('s-yun');
  const sRel = document.getElementById('s-rel');
  const sAstro = document.getElementById('s-astro');

  activateFirstAvailable(sMing, 'ming');
  activateFirstAvailable(sYun, 'yun');
  activateFirstAvailable(sRel, 'rel');
  activateFirstAvailable(sAstro, 'astro');
  activateFirstAvailable(sAstro, 'wastro');
  activateFirstAvailable(sAstro, 'whoro');
  activateFirstAvailable(sAstro, 'wnum');
}

/**
 * Trace an evidence citation badge from a quick-read summary card directly
 * to the underlying section & card in the report.
 */
export function traceEvidence(secId, cardKey, subTab) {
  if (typeof window.jumpTo === 'function') {
    window.jumpTo(secId || 's-ming', cardKey || null, subTab || null);
  }
  setTimeout(() => {
    const sec = secId ? document.getElementById(secId) : document;
    const card = cardKey ? sec?.querySelector?.(`[data-card="${cardKey}"]`) : null;
    if (!card) return;
    card.classList.remove('tj-trace-flash');
    void card.offsetWidth;
    card.classList.add('tj-trace-flash');
    setTimeout(() => card.classList.remove('tj-trace-flash'), 1400);
  }, 160);
}

export function initSectionTabs() {
  if (typeof window !== 'undefined') {
    window.TJBuildSectionTabs = buildSectionTabs;
    window.TJTraceEvidence = traceEvidence;
  }
}
