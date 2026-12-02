/**
 * Tools 2.0 bootstrap & modal dispatcher.
 * Overrides window.openToolPage and window.closeToolPage once loaded,
 * powering all 13 catalog tools + fullscreen calendar + legacy wealth/layoff.
 */

import './tools2.css';
import { renderHoroscopeTool, renderTarotTool, renderMbtiTool } from './western-tools.js';
import { openToolPage as legacyOpenToolPage } from '../tools/center.js';
import { focusSafely } from '../ui/focus.js';

/* 生活类工具各自是一个独立模块（每个模块导出 default { id, name, desc, open }）。
   这些模块只在真正打开对应工具时才加载：西方三件套（星座 / 塔罗 / 人格）随主包走，
   其余 12 款按需动态引入，首屏不必背下整套工具页代码。
   曾经这些工具共用 life-tools.js 里一份精简渲染函数，功能是各模块的子集；
   那份重复实现已删除，工具页现在直接调用模块本体，避免两套实现再次分叉。 */
const LAZY_TOOLS = {
  calendar: () => import('./calendar.js'),
  daily: () => import('./daily.js'),
  date: () => import('./date.js'),
  fengshui: () => import('./fengshui.js'),
  career: () => import('./career.js'),
  relation: () => import('./relation.js'),
  zodiac: () => import('./zodiac.js'),
  answerbook: () => import('./answerbook.js'),
  oracle: () => import('./oracle.js'),
  name: () => import('./name.js'),
  lottery: () => import('./lottery.js'),
  style: () => import('./style.js'),
};

const TOOL_RENDERERS = {
  horoscope: renderHoroscopeTool,
  tarot: renderTarotTool,
  mbti: renderMbtiTool,
};

const hasTool = (type) => Object.prototype.hasOwnProperty.call(TOOL_RENDERERS, type) ||
  Object.prototype.hasOwnProperty.call(LAZY_TOOLS, type);

let returnFocusEl = null;
let activeToolCleanup = null;
let keyBound = false;
/* 每次打开 / 关闭工具都自增，异步加载回来的旧请求据此作废。 */
let loadSeq = 0;

function cleanupActiveTool() {
  const cleanup = activeToolCleanup;
  activeToolCleanup = null;
  if (typeof cleanup !== 'function') return;
  try { cleanup(); } catch (error) { console.error('工具清理失败', error); }
}

export function closeToolPage2() {
  loadSeq++;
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

  if (!hasTool(type)) {
    // Fall back to legacy center.js for wealth / layoff
    modal.classList.remove('cal-fullscreen');
    legacyOpenToolPage(type);
    return;
  }

  modal.classList.toggle('cal-fullscreen', type === 'calendar');
  out.innerHTML = '';
  modal.classList.add('open');

  if (TOOL_RENDERERS[type]) {
    mountTool(TOOL_RENDERERS[type], out);
    return;
  }

  // 按需工具：先给一个占位，模块到达后再渲染。用户在此期间关闭弹窗
  // 或者改点了另一款工具，这次请求就作废，避免两套工具页互相覆盖。
  const request = ++loadSeq;
  out.innerHTML = '<div class="tw-loading" role="status">工具加载中…</div>';
  LAZY_TOOLS[type]()
    .then((module) => {
      if (request !== loadSeq) return;
      const tool = module.default;
      if (!tool || typeof tool.open !== 'function') throw new Error(`工具 ${type} 未导出 open()`);
      mountTool((root) => (tool.open(root), undefined), out);
    })
    .catch((error) => {
      console.error('工具加载失败', type, error);
      if (request !== loadSeq) return;
      out.innerHTML = '<div class="tw-loading" role="alert">工具加载失败，请检查网络后重试。</div>';
    });
}

/* 渲染一款工具并接管它的清理函数（日历 / 风水 / 穿搭会返回一个注销监听的函数）。 */
function mountTool(renderer, out) {
  const modal = document.getElementById('toolModal');
  if (!modal) return;
  const request = loadSeq;
  out.innerHTML = '';
  const cleanup = renderer(out);
  if (request !== loadSeq) return;
  activeToolCleanup = typeof cleanup === 'function' ? cleanup : null;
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
