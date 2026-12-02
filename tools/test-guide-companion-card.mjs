/* 报告首屏回归：纯 Node，无需浏览器。
   报告页现在是一张「编辑式档案」主卡（#characterResultHero.rep-dossier）：
   身份行 + 东西坐标 + 三处落点 + 引路人深读章节。
   校验结构与样式契约、数据与路线不丢、计算边界不被改写。 */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { GUIDE_ELEMENTS, GUIDE_KEYS } from '../src/ui/entry-personas.js';

const root = new URL('../', import.meta.url);
const read = path => readFile(new URL(path, root), 'utf8');
let pass = 0;
const ok = (condition, message) => { assert.ok(condition, message); pass++; console.log('  ✓ ' + message); };

console.log('═══════════════════════════════════════════════');
console.log('  同行 / 引路人合并主卡回归');
console.log('═══════════════════════════════════════════════\n');

const reportUiJs = await read('src/ui/character-report.js');
const reportCss = await read('src/character-report.css');
const copyJs = await read('src/product-copy.js');
const readme = await read('README.md');
const funnelHtml = await read('public/funnel.html');
const contentFlow = await read('docs/content-flow.md');
const guidesDoc = await read('docs/v6.1-guides.md');
const changelog = await read('CHANGELOG.md');
const personaJs = await read('src/ui/entry-personas.js');
const pkg = JSON.parse(await read('package.json'));

/* ---- 1. 一张主卡，不再并排两张 ---- */
ok(reportUiJs.includes("hero.className = 'rep-dossier'") &&
   reportUiJs.includes("hero.id = 'characterResultHero'"),
  '报告首屏是单张 .rep-dossier 主卡');
ok(reportUiJs.includes("hero.dataset.guideId = theme.id") &&
   reportUiJs.includes("document.getElementById('characterResultHero')?.remove()"),
  '换引路人时整卡重挂，不叠加两张卡');
ok(!reportUiJs.includes('guide-companion-shell') && !reportUiJs.includes('is-guide-companion-merged'),
  '旧的合并卡类名不再残留，模板只有一套');

/* ---- 2. 数据节点与四步动作没丢 ---- */
for (const needle of [
  'rep-cover-bar', 'rep-guide-name', 'rep-guide-role',
  'data-dossier-jump', 'data-route-idx', 'data-insight-idx',
  'data-action="ask-guide"',
]) {
  ok(reportUiJs.includes(needle), `主卡保留 ${needle}`);
}
ok(reportUiJs.includes('dossier.pillars.map') && reportUiJs.includes('dossier.westernCoords.map'),
  '东西坐标都取自已算好的数据');
ok(reportUiJs.includes('runGuideAction(step.action)') &&
   reportUiJs.includes('runGuideAction(item.action)') &&
   reportUiJs.includes('route.steps.find'),
  '章节行 / 落点按钮 / 追问入口都走同一套路线动作');
ok(!/ctx\s*\.\s*\w+\s*=/.test(reportUiJs.replace(/ctx\?\.[\w?.]+/g, 'X')),
  '渲染层不写回排盘 ctx（仅读取已算结果）');
ok(reportUiJs.includes("esc(theme.name)") && reportUiJs.includes('esc(dossier.headline)'),
  '所有人物与命盘文案都经过转义');

/* ---- 3. 样式契约 ---- */
ok(reportCss.includes('#page2 .p2-inner {') && reportCss.includes('max-width: 960px'),
  '报告页收一到阅读宽度');
ok(reportCss.includes('.rep-dossier {') && reportCss.includes('.rep-cover-veil {'),
  '主卡与封面渐隐层都有样式');
ok(reportCss.includes('.rep-coords {') && reportCss.includes('.rep-pillar-gz .wx-mu'),
  '东西坐标与五行配色落在样式层');
ok(reportCss.includes('.rep-insight-link:focus-visible') &&
   reportCss.includes('.rep-chapter-row:focus-visible') &&
   reportCss.includes('.rep-coord-block:focus-visible'),
  '每个可点元素都有焦点环');
ok(reportCss.includes('@media (max-width: 760px)') && reportCss.includes('@media (forced-colors: active)'),
  '窄屏重排与强制颜色回退都在');
ok(reportCss.includes('margin-bottom: calc(var(--ig-dock-height, 66px) + 18px + env(safe-area-inset-bottom, 0px))'),
  '报告滚动区域在固定 Dock 上方结束，避免正文被遮挡');

/* ---- 4. 文案 / 文档口径 ---- */
ok(copyJs.includes('引路人') && funnelHtml.includes('引路人'),
  '唯一文案源与漏斗页都使用「引路人」术语');
ok(changelog.includes('编辑式档案') || changelog.includes('报告首屏'),
  '更新日志记录了报告首屏的最近一次重做');
ok(Object.keys(GUIDE_ELEMENTS).length === GUIDE_KEYS.length &&
   personaJs.includes('export const GUIDE_ELEMENTS'),
  '六位引路人的元素映射仍在单一数据源');
ok((funnelHtml.match(/--cta-foil-hue:[^;]+;/g) || []).length === 6 &&
   funnelHtml.includes('var CTA_ELEMENTS=') &&
   !funnelHtml.includes('--cta-clip:polygon'),
  '首页按钮六位元素意象与跨页小表仍在，异形轮廓已换成精致贴图');
ok(pkg.scripts['test:guide-companion'] === 'node tools/test-guide-companion-card.mjs',
  '报告首屏回归有独立脚本');

console.log(`\n✓ 报告首屏回归通过（${pass} 项显式断言）\n`);
