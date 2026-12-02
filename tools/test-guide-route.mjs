/* 引路人阅读路线回归：纯 Node，无需浏览器。
   校验「六位真的有不同作用 / 动作落在真实卡片与工具 / 跨页 chips 不漂移 /
   钩子只读真数据 / 执行器只用既有全局入口」。
   约定以 src/ui/guide-route.js 的真实实现为准。 */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  GUIDE_ROUTES, GUIDE_ROUTE_KEYS, getGuideRoute, resolveGuideKey,
  buildGuideHooks, runGuideAction,
} from '../src/ui/guide-route.js';
import {
  GUIDE_V61, GUIDE_KEYS, DEFAULT_PERSONA, themeForPersona,
  GUIDE_VIDEO_VERSION, GUIDE_VIDEO_QUERY, APP_CACHE_VERSION,
} from '../src/ui/entry-personas.js';
import { TOOL_DEFINITIONS } from '../src/render/tools-catalog.js';

const root = new URL('../', import.meta.url);
const read = path => readFile(new URL(path, root), 'utf8');
let pass = 0;
const ok = (condition, message) => { assert.ok(condition, message); pass++; console.log('  ✓ ' + message); };

console.log('═══════════════════════════════════════════════');
console.log('  引路人阅读路线回归');
console.log('═══════════════════════════════════════════════\n');

/* ---- 1. 六位功能契约 ---- */
assert.equal(GUIDE_ROUTE_KEYS.length, 6);
// 路线键沿用历史主题键：夕瑶在路线表里叫 xingling，在漏斗里叫 xiyao。
assert.deepEqual([...GUIDE_ROUTE_KEYS].sort(),
  GUIDE_KEYS.map(key => key === 'xiyao' ? 'xingling' : key).sort());
assert.equal(getGuideRoute('unknown').id, DEFAULT_PERSONA, '未知键回退月白');
assert.equal(getGuideRoute('leizi').id, DEFAULT_PERSONA, '旧角色不在路线表内');
assert.equal(getGuideRoute('xingling').id, 'xingling', '报告主题键解析到夕瑶');
assert.equal(getGuideRoute('xiyao').id, 'xingling', '漏斗人物键经别名命中夕瑶');
assert.equal(resolveGuideKey('yuebai'), 'moonfox', '旧立绘名仍能解析');
assert.equal(resolveGuideKey('  MUSE  '), 'muse', '解析忽略大小写与空白');

const toolIds = new Set(TOOL_DEFINITIONS.map(tool => tool.id));
const reportJs = await read('src/render/report.js');
const westernJs = await read('src/render/western-view.js');
const cardSource = reportJs + westernJs;
const hasCard = key => cardSource.includes(`'${key}'`) || cardSource.includes(`"${key}"`);

const toolsSeen = Object.values(GUIDE_ROUTES)
  .filter(route => route.steps.some(step => step.action.type === 'tool')).length;
const firstStops = new Set();
const tools = new Set();
const questions = new Set();
// 路线键 xingling 对应漏斗人物键 xiyao（历史主题键保留）。
const PERSONA_OF_ROUTE = { xingling: 'xiyao' };
for (const [key, route] of Object.entries(GUIDE_ROUTES)) {
  const personaKey = PERSONA_OF_ROUTE[key] || key;
  const guide = GUIDE_V61[personaKey];
  assert.equal(route.id, key, `${key} 路线键与人物键一致`);
  assert.equal(route.name, guide.name, `${key} 名称同源`);
  // route.title 是对外的专家头衔（东方八字大师…），guide.title 是引导方向标签（全能推演…）。
  assert.ok(route.title.length > 3 && route.title !== guide.title, `${key} 专家头衔独立于方向标签`);
  assert.ok(route.role.length > 4, `${key} 有作用描述`);
  const theme = themeForPersona(personaKey);
  assert.ok(theme, `${key} 能映射到首页主题`);
  assert.equal(getGuideRoute(theme).id, key, `${key} 主题键可反查`);
  assert.equal(route.accent, guide.color, `${key} 主题色取自唯一数据源`);
  assert.match(route.accent, /^#[0-9a-f]{6}$/i, `${key} 主题色是合法十六进制`);
  assert.ok(route.ctaLabel.includes(route.name), `${key} CTA 点名引路人`);
  assert.ok(route.reportLead && route.reportLead.length > 8, `${key} 有报告开场导语`);
  assert.ok(route.veilPortrait.endsWith('.webp') && route.veilLine, `${key} 有立绘与过场文案`);
  assert.equal(route.steps.length, 4, `${key} 路线恰好四步`);

  for (const step of route.steps) {
    assert.ok(step.label && step.hint, `${key} ${step.label} 有标签与说明`);
    const action = step.action;
    if (action.type === 'jump') {
      assert.ok(['s-report', 's-ming', 's-yun', 's-rel', 's-astro', 's-adv'].includes(action.sec),
        `${key} ${step.label} 分区真实存在`);
      assert.ok(hasCard(action.card), `${key} ${step.label} 卡片真实存在（${action.card}）`);
    } else if (action.type === 'astro') {
      assert.ok(['astro', 'horo', 'num'].includes(action.tab), `${key} ${step.label} 星相分页真实存在`);
    } else if (action.type === 'tool') {
      assert.ok(toolIds.has(action.tool), `${key} ${step.label} 工具真实存在`);
    } else if (action.type === 'ask') {
      assert.ok(action.prompt && action.prompt.length > 20, `${key} ${step.label} 追问可直接发送`);
      assert.ok(['eastern', 'western'].includes(action.basis), `${key} ${step.label} 追问指明体系`);
    } else {
      assert.fail(`${key} ${step.label} 动作类型未知：${action.type}`);
    }
  }

  assert.deepEqual(route.steps[0].action, route.primaryAction, `${key} 首步即主行动`);
  const first = route.steps[0].action;
  // 第一站可以是报告分区里的卡片（东方）、星相分页（西方），或一款工具（絮羽先抽牌）。
  const sec = first.sec || (first.type === 'astro' ? 's-astro' : `tool:${first.tool}`);
  assert.ok(sec, `${key} 主行动落在具体分区或工具`);
  firstStops.add(`${sec}:${first.card || first.tab || first.tool || ''}`);
  const toolStep = route.steps.find(step => step.action.type === 'tool');
  if (toolStep) tools.add(toolStep.action.tool);
  questions.add(route.steps[3].action.prompt);
}
ok(firstStops.size === 6, '六位第一站互不相同（不是换皮）');
// 月白 / 星罗不经过工具页：他们直接跳到报告卡片与星相分页。
ok(tools.size === toolsSeen, `${toolsSeen} 位带工具的引路人各开一款不同工具`);
ok(tools.size >= 4, '至少四位引路人的路线里真的接了一款工具');
ok(questions.size === 6, '六位预填的追问互不相同');
ok(new Set(Object.values(GUIDE_ROUTES).map(r => r.role)).size === 6, '六位「具体作用」各不相同');

/* ---- 2. 钩子只读真数据、不编造、不改写输入 ---- */
const ctx = Object.freeze({
  dg: '甲', dw: '木', wx: Object.freeze({ ys: '水' }),
  b: Object.freeze({
    Y: Object.freeze({ g: '乙', z: '丑' }), M: Object.freeze({ g: '丙', z: '寅' }),
    D: Object.freeze({ g: '甲', z: '子' }), H: Object.freeze({ g: '己', z: '巳' }),
  }),
  pa: Object.freeze(['偏印格', '食神生财']),
  cDy: Object.freeze({ g: '戊', z: '戌', ys: 2021, ye: 2031 }), cDyIdx: 2, cDySS: '偏财',
  cLn: Object.freeze({ y: 2026, g: '丙', z: '午' }), cLnSS: '食神',
  cs: 78, ws: 64, ls: 71, hs: 58,
});
const western = Object.freeze({
  astro: Object.freeze({
    sun: Object.freeze({ name: '双子座' }), moon: Object.freeze({ name: '处女座' }),
    asc: Object.freeze({ name: '天秤座' }),
  }),
  num: Object.freeze({ lifePath: 7 }),
});
const before = JSON.stringify({ ctx, western });
const hookSignature = new Set();
for (const key of GUIDE_ROUTE_KEYS) {
  const empty = buildGuideHooks(key, null, null);
  assert.equal(empty.length, 0, `${key} 没有计算结果时不编造钩子`);
  const hooks = buildGuideHooks(key, ctx, western);
  assert.ok(hooks.length >= 1 && hooks.length <= 3, `${key} 钩子最多三条`);
  for (const hook of hooks) {
    assert.ok(hook.label && hook.value, `${key} 钩子有标签与取值`);
    assert.doesNotMatch(String(hook.value), /undefined|NaN/, `${key} 钩子不夹无效值`);
  }
  hooks.forEach(hook => hookSignature.add(`${key}:${hook.label}:${hook.value}`));
}
assert.equal(JSON.stringify({ ctx, western }), before, '生成钩子不得改写 ctx / western');
ok(hookSignature.size >= 12, '六位钩子互不重复，取自各自维度的真数据');
const emptyHooks = GUIDE_ROUTE_KEYS.flatMap(key => buildGuideHooks(key));
ok(emptyHooks.length === 0, '没有任何计算结果时不编造钩子');
ok(buildGuideHooks('xingluo', null, western).some(h => h.value === '双子座'),
  '西方引路人只用星盘真值，不假装有八字结论');
ok(buildGuideHooks('moonfox', ctx, null).some(h => h.value.includes('甲木')),
  '东方引路人只读四柱真值');
/* 钩子保持原始值，转义交给渲染层（预告页 / 报告都用 esc()），
   这样数据函数本身不吞掉用户字符，也不会漏掉任何一处 HTML 拼接。 */
const injected = { ...ctx, wx: { ys: '<木>' } };
const rawHooks = buildGuideHooks('moonfox', injected, western).map(h => h.value).join('');
ok(rawHooks.includes('<木>'), '数据层原样返回档案字符，不在取数时改写内容');
ok((await read('src/ui/funnel-teaser.js')).includes('esc(h.value)'),
  '预告页渲染钩子时统一转义，档案里的特殊字符不会注入 HTML');
ok(GUIDE_ROUTES.xingling.primaryAction.sec === 's-rel' &&
   GUIDE_ROUTES.muse.primaryAction.tool === 'tarot',
  '夕瑶先看情感、絮羽先抽塔罗，主行动按引路人分叉');

/* ---- 3. 漏斗首屏 chips 与单一数据源不漂移 ---- */
const funnelHtml = await read('public/funnel.html');
const tableMatch = /var GUIDE_ROUTES=(\{[\s\S]*?\n\});/.exec(funnelHtml);
assert.ok(tableMatch, 'funnel.html 存在 GUIDE_ROUTES 小表');
const funnelRoutes = JSON.parse(tableMatch[1]);
ok(Object.keys(funnelRoutes).length === 6, '漏斗小表覆盖六位引路人');
for (const key of GUIDE_KEYS) {
  assert.ok(Array.isArray(funnelRoutes[key]?.chips) && funnelRoutes[key].chips.length === 4,
    `${key} 漏斗四步 chips 齐全`);
}
// 漏斗是独立页面，chips 用用户语言写（四柱与日主 / 星盘三核 …），
// 这里只保证六位互不相同，且与路线表第一站的阅读语义对得上。
const chipSignatures = new Set(GUIDE_KEYS.map(key => funnelRoutes[key].chips.join('|')));
ok(chipSignatures.size === 6, '六位 chips 互不相同（不是同一串文案）');
ok(GUIDE_KEYS.every(key => funnelRoutes[key].chips[3] === '问问追问'),
  '四条 chips 的最后一步都是「问问追问」');
ok(GUIDE_ROUTES.moonfox.primaryAction.sec === 's-ming' &&
   funnelRoutes.moonfox.chips[0].includes('四柱'),
  '月白漏斗第一站与报告第一站语义一致');
ok(funnelHtml.includes('id="personaRoute"') && funnelHtml.includes('这位引路人会带你走'),
  '漏斗首屏明确展示「这位引路人会带你走」');
ok(funnelHtml.includes('gr.chips.join(') && funnelHtml.includes('fmApplyPersona'),
  '切换引路人时同步刷新路线 chips');
ok(funnelHtml.includes('<span id="personaRoute">四柱与日主 → 星盘三核 → 答案之书 → 问问追问</span>'),
  '静态默认仍是月白路线');

/* ---- 3b. 首屏内容流：解释性文案按需展开，不再堆在入口 ---- */
ok(funnelHtml.includes('id="btnGuideRoute"') && funnelHtml.includes("fmOpenPanel('guide')"),
  '路线条可点，四步路线的完整解释改由「使用指南」按需展开');
ok(!funnelHtml.includes('引路人决定先看哪张卡 / 打开哪款工具，不参与排盘') &&
   !funnelHtml.includes('预告页与报告里可直接点开这四步'),
  '首屏删掉两行重复的作用说明');
ok(funnelHtml.includes('出生信息只保存在本机，不上传、不注册') &&
   !funnelHtml.includes('命理推演仅供文化研究与娱乐参考'),
  '隐私提示压成一行，免责声明回到免责声明面板');

/* ---- 4. 预告页 / 报告指引 / 跳转 / 文案 / 缓存接线 ---- */
const teaserJs = await read('src/ui/funnel-teaser.js');
const reportUiJs = await read('src/ui/character-report.js');
const navJs = await read('src/ui/navigation.js');
const copyJs = await read('src/product-copy.js');
const teaserCopyJs = await read('src/ui/teaser-copy.js');
const personaJs = await read('src/ui/entry-personas.js');
const sw = await read('public/sw.js');
const pkg = JSON.parse(await read('package.json'));

for (const needle of ['buildGuideHooks(', 'getGuideRoute(', 'runGuideAction(',
  'window.__w3dData', 'route.ctaLabel', 'route.reportLead', 'route.primaryAction']) {
  assert.ok(teaserJs.includes(needle), `预告页接线包含 ${needle}`);
}
ok(teaserJs.includes('route.steps') && teaserJs.includes('data-step-idx'),
  '预告页把四步路线渲染成可点按钮');
ok(!teaserJs.includes('十二位大师工具箱'), '预告页不再用六人共用的笼统工具目录');
ok(teaserJs.includes('<details class="funnel-teaser-toc"') && !teaserJs.includes('ft-toc-fold[open]'),
  '完整报告目录用原生 <details> 默认收起，内容层不再一次铺满文字');
ok(!teaserJs.includes('DAY_MASTER_TONE') && !teaserJs.includes('PERSONA.circle'),
  '本地兜底开场白删掉重复 lead、三十字性格长句与「下面三处」');
ok(teaserCopyJs.includes('40–60 字') && teaserCopyJs.includes("'wen_teaser_copy_v4'") &&
   teaserCopyJs.includes("CACHE_VERSION = 'v4'"),
  '云端开场白限 40–60 字并换新缓存键，旧长文案不会继续显示');
ok(!personaJs.includes('hooksTitle:') && !personaJs.includes('circle:') && !personaJs.includes('lead:'),
  '开场白 / 钩子标题收敛到 guide-route.js 单一数据源');
ok(reportUiJs.includes('getGuideRoute(') && reportUiJs.includes('runGuideAction(step.action)'),
  '报告「引路人指引」渲染同一张可点路线');
ok(reportUiJs.includes('rep-chapter-row') && reportUiJs.includes('data-route-idx'),
  '报告把引路人四步渲染成可点章节行');
ok(reportUiJs.includes('esc(route.title') || reportUiJs.includes('esc(dossier.'),
  '报告封面只用已算好的数据，不重新推演');
ok(navJs.includes('astro-pane') && navJs.includes('activateAstroTab') &&
   navJs.includes('ming-pane') && navJs.includes('rel-pane'),
  'jumpTo 能唤醒命理 / 情感 / 星相各分域里的卡片');
ok(copyJs.includes('阅读路线') && copyJs.includes('引路人指引') &&
   funnelHtml.includes('每位引路人都有自己的阅读路线') &&
   (await read('README.md')).includes('引路人'),
  '使用指南 / 关于 / FAQ / README 口径统一为「引路人决定阅读路线」');
ok(APP_CACHE_VERSION === 'v90' && GUIDE_VIDEO_VERSION === 'v76' && GUIDE_VIDEO_QUERY === '?v=76',
  '应用缓存 v90，视频素材保持 v76');
ok(sw.includes(`const CACHE = 'wenda-cache-${APP_CACHE_VERSION}';`), 'SW 缓存与 APP_CACHE_VERSION 同步');
ok(pkg.scripts['test:guide-route'] === 'node tools/test-guide-route.mjs' &&
   pkg.scripts['test:unit'].includes('node tools/test-guide-route.mjs'),
  '路线回归有独立脚本且已纳入 test:unit');

/* ---- 5. 执行器只调用页面已有入口；ask 不代发 ---- */
const calls = [];
const askInput = { value: '', dispatchEvent() {}, focus() {} };
const fakeDocument = {
  getElementById: id => (id === 'askInput' ? askInput : null),
};
const fakeWindow = {
  jumpTo: (...args) => calls.push(['jump', ...args]),
  TJActivateAstroTab: tab => calls.push(['astroTab', tab]),
  openToolPage: id => calls.push(['tool', id]),
  openAsk: () => calls.push(['openAsk']),
  setAiBasis: basis => calls.push(['basis', basis]),
};
globalThis.window = fakeWindow;
globalThis.document = fakeDocument;
try {
  runGuideAction(GUIDE_ROUTES.moonfox.primaryAction);
  assert.deepEqual(calls, [['jump', 's-ming', 'structure', null]],
    '卡片动作只跳转到真实分区与卡片');
  calls.length = 0;
  runGuideAction({ type: 'tool', tool: 'tarot' });
  assert.deepEqual(calls, [['tool', 'tarot']], '工具动作只调用 openToolPage');
  calls.length = 0;
  runGuideAction({ type: 'ask', basis: 'western', prompt: '只依据报告里的依据回答' });
  await new Promise(resolve => setTimeout(resolve, 120));
  assert.deepEqual(calls, [['basis', 'western'], ['openAsk']],
    '追问动作先切体系再开面板');
  assert.equal(askInput.value, '只依据报告里的依据回答', '追问只预填输入框，不代发');
  calls.length = 0;
  runGuideAction(null);
  runGuideAction(undefined);
  runGuideAction('jump');
  assert.deepEqual(calls, [], '空动作安静失败');
} finally {
  delete globalThis.window;
  delete globalThis.document;
}
ok(true, '执行器只走 jumpTo / TJActivateAstroTab / openToolPage / 预填，不自动发送追问');

console.log(`\n✓ 引路人阅读路线回归通过（${pass} 项显式断言）\n`);
