/**
 * Tools 2.0 bootstrap & modal dispatcher.
 * Overrides window.openToolPage and window.closeToolPage once loaded,
 * powering all 13 catalog tools + fullscreen calendar + legacy wealth/layoff.
 */

import './tools2.css';
import { renderHoroscopeTool, renderTarotTool, renderMbtiTool } from './western-tools.js';
import {
  renderCalendarTool,
  renderDailyTool,
  renderDateTool,
  renderFengshuiTool,
  renderCareerTool,
  renderRelationTool,
  renderZodiacTool,
  renderAnswerBookTool,
  renderOracleTool,
  renderNameTool,
  renderLotteryTool,
  renderStyleTool,
} from './life-tools.js';
import { openToolPage as legacyOpenToolPage } from '../tools/center.js';
import { focusSafely } from '../ui/focus.js';

const TOOL_RENDERERS = {
  horoscope: renderHoroscopeTool,
  tarot: renderTarotTool,
  mbti: renderMbtiTool,
  calendar: renderCalendarTool,
  daily: renderDailyTool,
  date: renderDateTool,
  fengshui: renderFengshuiTool,
  career: renderCareerTool,
  relation: renderRelationTool,
  zodiac: renderZodiacTool,
  answerbook: renderAnswerBookTool,
  oracle: renderOracleTool,
  name: renderNameTool,
  lottery: renderLotteryTool,
  style: renderStyleTool,
};

let returnFocusEl = null;
let activeToolCleanup = null;
let keyBound = false;

function cleanupActiveTool() {
  const cleanup = activeToolCleanup;
  activeToolCleanup = null;
  if (typeof cleanup !== 'function') return;
  try { cleanup(); } catch (error) { console.error('工具清理失败', error); }
}

export function closeToolPage2() {
  cleanupActiveTool();
  const modal = document.getElementById('toolModal');
  if (modal) {
    modal.classList.remove('open', 'cal-fullscreen');
  }
  document.getElementById('calFab')?.classList.remove('active');
  if (returnFocusEl?.isConnected) {
    focusSafely(returnFocusEl);
  }
  returnFocusEl = null;

  if (window._returnToAI) {
    window._returnToAI = false;
    setTimeout(() => window.openAsk?.(), 120);
  }
}

export function openToolPage2(type) {
  const modal = document.getElementById('toolModal');
  const out = document.getElementById('toolModalContent');
  if (!modal || !out) return;

  cleanupActiveTool();
  out.classList.add('tw-content');
  window._activeTool = type;
  returnFocusEl = document.activeElement;

  const renderer = TOOL_RENDERERS[type];
  if (!renderer) {
    // Fall back to legacy center.js for wealth / layoff
    modal.classList.remove('cal-fullscreen');
    legacyOpenToolPage(type);
    return;
  }

  modal.classList.toggle('cal-fullscreen', type === 'calendar');
  out.innerHTML = '';
  const cleanup = renderer(out);
  activeToolCleanup = typeof cleanup === 'function' ? cleanup : null;
  modal.classList.add('open');
  requestAnimationFrame(() => {
    focusSafely(modal.querySelector('.tool-sheet-close'));
  });
}

export function bootstrap() {
  if (typeof window === 'undefined') return;
  window._tools2Ready = true;
  window.openToolPage = openToolPage2;
  window.closeToolPage = closeToolPage2;

  if (!keyBound) {
    keyBound = true;
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && document.getElementById('toolModal')?.classList.contains('open')) {
        closeToolPage2();
      }
    });
  }
}
