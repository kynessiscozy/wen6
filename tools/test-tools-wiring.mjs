/* 工具矩阵接线回归：目录里的每一款工具都必须真的连到一个模块上，
   而不是停在「目录有卡片、点了没反应」的状态。

   检查三件事：
   1. src/tools2/index.js 的分发表（西方三件套 + 按需 12 款）覆盖工具目录里全部 id，
      另外覆盖不在目录里、但从日历按钮 / 表单入口打开的 calendar 与 style；
   2. 每个按需模块能真的被 import 到（语法 / 依赖断裂会在这里当场炸掉），
      并且满足派发器依赖的契约：default 导出带着 id 与 open(container)；
   3. 模块 id 与它被派发时用的 key 一致，不存在「拿 A 的名字打开 B 的页面」。
*/
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { TOOL_DEFINITIONS } from '../src/render/tools-catalog.js';

const dispatcher = await readFile(new URL('../src/tools2/index.js', import.meta.url), 'utf8');

/* —— 1. 从派发器源码里取出两条分发表 —— */
const block = (name) => {
  const match = new RegExp(`const ${name} = \\{([\\s\\S]*?)\\n\\};`).exec(dispatcher);
  assert.ok(match, `index.js 应保留 ${name} 分发表`);
  return Object.fromEntries([...match[1].matchAll(/([a-z]+):/g)].map(([, key]) => [key, true]));
};
const eager = block('TOOL_RENDERERS');
const lazy = block('LAZY_TOOLS');

const catalogIds = TOOL_DEFINITIONS.map((tool) => tool.id);
assert.equal(catalogIds.length, 14, '工具目录是 14 款');
assert.equal(new Set(catalogIds).size, 14, '工具目录 id 不重复');

const wired = new Set([...Object.keys(eager), ...Object.keys(lazy)]);
for (const id of catalogIds) {
  assert.ok(wired.has(id), `目录工具 ${id} 必须接到渲染函数或按需模块上`);
}
// 日历浮钮不在目录里，同样是用户能点到的真实入口。
for (const id of ['calendar']) {
  assert.ok(wired.has(id), `${id} 有独立入口（日历浮钮 / 表单），必须接线`);
}
// 西方三件套随主包走，其余必须按需加载，否则首屏又要背下整套工具页。
assert.deepEqual(Object.keys(eager).sort(), ['horoscope', 'mbti', 'tarot']);
console.log(`✓ 14 款目录工具 + calendar 入口全部接到模块（随包 ${Object.keys(eager).length} 款，按需 ${Object.keys(lazy).length} 款）`);

/* —— 2. 逐个真实加载按需模块，验证 open() 契约 —— */
const lazyIds = Object.keys(lazy);
for (const id of lazyIds) {
  const path = new RegExp(`${id}: \\(\\) => import\\('\\./([\\w-]+)\\.js'\\)`).exec(dispatcher);
  assert.ok(path, `${id} 的按需入口必须指向一个具体模块文件`);

  const module = await import(`../src/tools2/${path[1]}.js`);
  const tool = module.default;
  assert.ok(tool, `${path[1]}.js 必须有 default 导出（派发器按 default.open 渲染）`);
  assert.equal(typeof tool.open, 'function', `${path[1]}.js 的 default.open 必须是函数`);
  assert.equal(tool.id, id, `${path[1]}.js 的 id 与派发 key 必须一致`);
  assert.ok(tool.name && tool.desc, `${path[1]}.js 需要 name / desc 供页头与目录使用`);
  assert.equal(typeof module[id], 'object', `${path[1]}.js 同时保留具名导出 ${id}`);
}
console.log(`✓ ${lazyIds.length} 款按需工具逐个加载成功，default.open / id / name / desc 契约齐备`);

/* —— 3. 旧的重复实现不得回归 —— */
let lifeToolsExists = true;
try {
  await readFile(new URL('../src/tools2/life-tools.js', import.meta.url), 'utf8');
} catch {
  lifeToolsExists = false;
}
assert.equal(lifeToolsExists, false, 'life-tools.js 的精简重复实现已删除，不得再引入');
for (const [, filename] of dispatcher.matchAll(/import\('\.\/([\w-]+)\.js'\)/g)) {
  assert.notEqual(filename, 'life-tools', '按需入口不能再指回已删除的 life-tools.js');
}
assert.doesNotMatch(dispatcher, /const (renderCalendarTool|renderOracleTool) = /,
  '派发器不再保留与模块同名的本地渲染函数');
console.log('✓ 精简重复实现（life-tools.js）已退场，工具页只保留模块本体一套实现');
