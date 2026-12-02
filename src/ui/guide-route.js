/**
 * Single source of truth for the 6 V6.1 Guides' narrative routes,
 * data-backed hook extraction, and navigation actions shared between
 * character-report.js and funnel-teaser.js.
 */

import { GUIDE_V61 } from './entry-personas.js';

/** 路线键 → 引路人键：夕瑶沿用历史主题键 xingling，取色时走共享映射。 */
const ROUTE_PERSONA = Object.freeze({ xingling: 'xiyao' });

/** 主题色只在 entry-personas.js 定义一次（漏斗 / 主应用 / 海报同源）。 */
function accentFor(routeKey) {
  return GUIDE_V61[ROUTE_PERSONA[routeKey] || routeKey].color;
}

export const GUIDE_ROUTES = Object.freeze({
  moonfox: {
    id: 'moonfox',
    name: '月白',
    title: '东方八字大师',
    role: '四柱八字 · 命理总览',
    veilPortrait: './art/yuebai-lord.webp',
    veilLine: '月白正在为你翻册排盘…',
    get accent() { return accentFor('moonfox'); },
    reportLead: '先把底牌看清，再决定下一步往哪走。',
    ctaLabel: '跟月白读四柱速读',
    primaryAction: { type: 'jump', sec: 's-ming', card: 'structure' },
    steps: [
      { label: '四柱八字原局', hint: '看日主旺衰与用神喜忌', action: { type: 'jump', sec: 's-ming', card: 'structure' } },
      { label: '性格底色与格局', hint: '看清天赋与内在拉扯', action: { type: 'jump', sec: 's-ming', card: 'persona' } },
      { label: '当年流年节奏', hint: '抓住今年的关键节点', action: { type: 'jump', sec: 's-yun', card: 'trend' } },
      { label: '向问问追问', hint: '把眼前的困惑具体拆解', action: { type: 'ask', basis: 'eastern', prompt: '结合我的四柱八字、日主强弱与用神，我现在最应该抓住的优势和需要避开的短板是什么？' } },
    ],
  },
  yuchen: {
    id: 'yuchen',
    name: '玉宸',
    title: '事业推演专家',
    role: '事业格局 · 进退时机',
    veilPortrait: './art/yuchen-lord.webp',
    veilLine: '玉宸正在为你落印定局…',
    get accent() { return accentFor('yuchen'); },
    reportLead: '位次与时机看准了，事半功倍。',
    ctaLabel: '跟玉宸看事业格局',
    primaryAction: { type: 'jump', sec: 's-yun', card: 'trend' },
    steps: [
      { label: '事业与位置评估', hint: '看今年事业张力与突破口', action: { type: 'jump', sec: 's-yun', card: 'trend' } },
      { label: '大运十年走势', hint: '判断该深耕还是换道', action: { type: 'jump', sec: 's-yun', card: 'timeline' } },
      { label: '事业决策推演', hint: '跳槽、晋升或转型的实操测算', action: { type: 'tool', tool: 'career' } },
      { label: '请玉宸深挖事业', hint: '追问下一步动作与风险点', action: { type: 'ask', basis: 'eastern', prompt: '请从事业格局、当前大运与流年走势出发，给我三条接下来半年最值得落地的职业建议。' } },
    ],
  },
  xingling: {
    id: 'xingling',
    name: '夕瑶',
    title: '情缘红娘',
    role: '姻缘合盘 · 关系温度',
    veilPortrait: './art/xiyao-lord.webp',
    veilLine: '夕瑶正在为你展开姻缘簿…',
    get accent() { return accentFor('xingling'); },
    reportLead: '看懂彼此的相处节拍，关系才不费力。',
    ctaLabel: '跟夕瑶看情感关系',
    primaryAction: { type: 'jump', sec: 's-rel', card: 'intimacy' },
    steps: [
      { label: '感情与亲密模式', hint: '看桃花节奏与依恋偏好', action: { type: 'jump', sec: 's-rel', card: 'intimacy' } },
      { label: '人际与贵人助力', hint: '谁滋养你，谁消耗你', action: { type: 'jump', sec: 's-rel', card: 'friends' } },
      { label: '双人八字合盘', hint: '测算你与在乎之人的契合度', action: { type: 'tool', tool: 'relation' } },
      { label: '聊聊眼前这段关系', hint: '把纠结说出来一起理清', action: { type: 'ask', basis: 'eastern', prompt: '结合我的命盘情感特征与今年流年，我在亲密关系中最需要注意什么沟通习惯？' } },
    ],
  },
  diyan: {
    id: 'diyan',
    name: '焱绒',
    title: '财富与流年掌柜',
    role: '正财偏财 · 窗口期',
    veilPortrait: './art/diyan-lord.webp',
    veilLine: '焱绒正在为你拨算今年账簿…',
    get accent() { return accentFor('diyan'); },
    reportLead: '先算清楚账和节奏，再决定什么时候出手。',
    ctaLabel: '跟焱绒看今年财势',
    /* 先按月看窗口，再看全年财库：和「事业先看年度张力」的玉宸分开第一站。 */
    primaryAction: { type: 'jump', sec: 's-yun', card: 'liuyue' },
    steps: [
      { label: '十二流月节奏', hint: '标出适合推进与防守的月份', action: { type: 'jump', sec: 's-yun', card: 'liuyue' } },
      { label: '今年财运与财库', hint: '看正财稳健度与偏财窗口', action: { type: 'jump', sec: 's-yun', card: 'trend' } },
      { label: '择吉与行动窗口', hint: '挑一个更顺手的落地日子', action: { type: 'tool', tool: 'date' } },
      { label: '请焱绒算盘策略', hint: '追问开源节流与避坑建议', action: { type: 'ask', basis: 'eastern', prompt: '结合我的财星结构与今年流年，我在正财积累与副业/理财上应该重点守住什么原则？' } },
    ],
  },
  muse: {
    id: 'muse',
    name: '絮羽',
    title: '西方卡罗牌大师',
    role: '塔罗牌阵 · 直觉照见',
    veilPortrait: './art/muse-lord.webp',
    veilLine: '絮羽正在为你洗牌启阵…',
    get accent() { return accentFor('muse'); },
    reportLead: '心里已经有答案的时候，牌面会帮你照亮它。',
    ctaLabel: '跟絮羽开启塔罗牌阵',
    primaryAction: { type: 'tool', tool: 'tarot' },
    steps: [
      { label: '抽取今日塔罗牌阵', hint: '圣三角 / 情感 / 抉择即时占卜', action: { type: 'tool', tool: 'tarot' } },
      { label: '本命星盘三核', hint: '看太阳、月亮与上升的内在张力', action: { type: 'astro', tab: 'astro' } },
      { label: '星座运程节奏', hint: '看近期四维情绪与行动力', action: { type: 'astro', tab: 'horo' } },
      { label: '向问问追问牌意', hint: '结合星盘聊聊当下困惑', action: { type: 'ask', basis: 'western', prompt: '结合我的西方本命星盘和月亮落座，我最近心里犹豫不决的事，应该优先倾听直觉还是理性分析？' } },
    ],
  },
  xingluo: {
    id: 'xingluo',
    name: '星罗',
    title: '西方占星师',
    role: '本命星盘 · 生命灵数',
    veilPortrait: './art/xingluo-lord.webp',
    veilLine: '星罗正在为你校准黄道宫位…',
    get accent() { return accentFor('xingluo'); },
    reportLead: '星盘不是剧本，而是你出厂时的星图坐标。',
    ctaLabel: '跟星罗看本命星盘',
    primaryAction: { type: 'astro', tab: 'astro' },
    steps: [
      { label: '3D 本命星盘与相位', hint: '旋转查看太阳、月亮、上升落点', action: { type: 'astro', tab: 'astro' } },
      { label: '星座运程全览', hint: '看当下周期的能量强弱', action: { type: 'astro', tab: 'horo' } },
      { label: '毕达哥拉斯生命灵数', hint: '九宫能量图阵与个人流年数', action: { type: 'astro', tab: 'num' } },
      { label: '向星罗追问星象', hint: '用现代占星视角拆解个人困惑', action: { type: 'ask', basis: 'western', prompt: '结合我的太阳、月亮、上升星座和主命数，我的核心天赋和今年最值得深耕的成长课题是什么？' } },
    ],
  },
});

/** 路线键（沿用历史主题键）。 */
export const GUIDE_ROUTE_KEYS = Object.freeze(Object.keys(GUIDE_ROUTES));

const ALIAS_MAP = {
  yuebai: 'moonfox',
  xiyao: 'xingling',
  yanrong: 'diyan',
  xuyu: 'muse',
  wenwen: 'moonfox',
  qinglan: 'yuchen',
  luye: 'xingluo',
  suyan: 'muse',
  rongrong: 'xingling',
  zhiya: 'diyan',
};

export function resolveGuideKey(rawKey) {
  const key = String(rawKey || '').trim().toLowerCase();
  if (GUIDE_ROUTES[key]) return key;
  if (ALIAS_MAP[key]) return ALIAS_MAP[key];
  return 'moonfox';
}

export function getGuideRoute(rawKey) {
  return GUIDE_ROUTES[resolveGuideKey(rawKey)] || GUIDE_ROUTES.moonfox;
}

/**
 * Extract 3 factual hooks from the current report context and western profile.
 */
export function buildGuideHooks(guideKey, ctx, western) {
  const key = resolveGuideKey(guideKey);
  const hooks = [];
  const dg = ctx?.dg && ctx?.dw ? `${ctx.dg}${ctx.dw}` : '';
  const st = typeof ctx?.wx?.st === 'boolean' ? (ctx.wx.st ? '身旺' : '身弱') : '';
  const ys = ctx?.wx?.ys || '';
  const cDy = ctx?.cDy ? `${ctx.cDy.g || ''}${ctx.cDy.z || ''}` : '';
  const cLn = ctx?.cLn ? `${ctx.cLn.g || ''}${ctx.cLn.z || ''}` : '';
  const sun = western?.astro?.sun?.name || western?.horo?.sunName || '';
  const moon = western?.astro?.moon?.name || '';
  const asc = western?.astro?.asc?.name || '';
  const lifePath = western?.num?.lifePath;

  if (key === 'xingluo' || key === 'muse') {
    if (sun) hooks.push({ label: '太阳星座', value: sun });
    if (moon) hooks.push({ label: '月亮落座', value: moon });
    if (asc) hooks.push({ label: '上升气质', value: asc });
    if (hooks.length < 3 && lifePath) hooks.push({ label: '生命灵数', value: `${lifePath} 号` });
  } else if (key === 'yuchen') {
    if (Number.isFinite(ctx?.cs)) hooks.push({ label: '今年事业分', value: `${ctx.cs} 分` });
    if (cDy) hooks.push({ label: '当前大运', value: `${cDy}运` });
    if (dg) hooks.push({ label: '日主底色', value: `${dg}${st ? ` · ${st}` : ''}` });
  } else if (key === 'diyan') {
    if (Number.isFinite(ctx?.ws)) hooks.push({ label: '今年财运分', value: `${ctx.ws} 分` });
    if (cLn) hooks.push({ label: '当年流年', value: `${cLn}年` });
    if (ys) hooks.push({ label: '喜用方向', value: `喜${ys}` });
  } else if (key === 'xingling') {
    if (Number.isFinite(ctx?.ls)) hooks.push({ label: '今年感情分', value: `${ctx.ls} 分` });
    if (moon) hooks.push({ label: '情感底色', value: `月亮${moon}` });
    if (dg) hooks.push({ label: '命盘日主', value: dg });
  } else {
    if (dg) hooks.push({ label: '命盘日主', value: `${dg}${st ? `（${st}）` : ''}` });
    if (ys) hooks.push({ label: '核心用神', value: `喜${ys}` });
    if (cDy) hooks.push({ label: '当前大运', value: `${cDy}运` });
  }

  // Fallback fill so we always surface up to 3 real facts when available
  if (hooks.length < 3 && ys && !hooks.some(h => h.label.includes('用神') || h.label.includes('喜用'))) {
    hooks.push({ label: '喜用五行', value: ys });
  }
  if (hooks.length < 3 && sun && !hooks.some(h => h.label.includes('太阳'))) {
    hooks.push({ label: '太阳星座', value: sun });
  }
  return hooks.slice(0, 3);
}

/**
 * Execute a guide step action cleanly across Eastern sections, Western tabs, Tools, or Ask.
 */
export function runGuideAction(action) {
  if (!action || typeof action !== 'object') return;
  if (action.type === 'jump') {
    if (typeof window.jumpTo === 'function') {
      window.jumpTo(action.sec || 's-ming', action.card || null, action.subTab || null);
    } else if (typeof window.TJOpenResultView === 'function') {
      window.TJOpenResultView(action.sec || 's-ming');
    }
    return;
  }
  if (action.type === 'astro') {
    if (typeof window.TJOpenResultView === 'function') {
      window.TJOpenResultView('s-astro');
    }
    if (action.tab && typeof window.TJActivateAstroTab === 'function') {
      setTimeout(() => window.TJActivateAstroTab(action.tab), 45);
    }
    return;
  }
  if (action.type === 'tool') {
    if (typeof window.openToolPage === 'function') {
      window.openToolPage(action.tool || 'tarot');
    }
    return;
  }
  if (action.type === 'ask') {
    if (action.basis && typeof window.setAiBasis === 'function') {
      window.setAiBasis(action.basis);
    }
    if (typeof window.openAsk === 'function') {
      window.openAsk();
    }
    if (action.prompt) {
      setTimeout(() => {
        const input = document.getElementById('askInput');
        if (input) {
          input.value = action.prompt;
          input.dispatchEvent(new Event('input', { bubbles: true }));
          input.focus();
        }
      }, 90);
    }
  }
}
