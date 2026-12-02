import assert from 'node:assert/strict';
import { JIANGJIANG, WENWEN, characterAvatarMarkup, applyCharacterAssets } from '../src/character/wenwen.js';
import {
  MOON_FOX, EARTHFIRE_SOVEREIGN, JADE_EMPRESS, QINGLAN, XINGLING, LUYE, SUYAN,
} from '../src/character/characters.data.js';
import { mountCharacterCompanion, mountCharacterPrompt } from '../src/character/companion.js';
import { initCharacterCompanion } from '../src/ui/character-companion.js';
import { initCharacterCamera } from '../src/ui/character-camera.js';
import { HOME_THEMES } from '../src/ui/home-theme.js';
import { formatStandardAnswer } from '../src/render/ai.js';
import { CHAT_MASTER, masterAvatarMarkup } from '../src/character/chat-master.js';

// Exercise the reusable UI contract without a browser or the application's global functions.
class Element {
  constructor(tag) {
    this.tagName = tag.toUpperCase();
    this.children = [];
    this.attributes = {};
    this.dataset = {};
    this.listeners = new Map();
    const properties = new Map();
    this.style = {
      setProperty: (name, value) => properties.set(name, String(value)),
      getPropertyValue: name => properties.get(name) || '',
      removeProperty: name => properties.delete(name),
    };
    const classes = new Set();
    this.classList = {
      add: name => classes.add(name),
      toggle: (name, force) => force ? classes.add(name) : classes.delete(name),
      contains: name => classes.has(name),
    };
    this.textContent = '';
    this.hidden = false;
  }
  get firstChild() { return this.children[0] || null; }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  getAttribute(name) { return this.attributes[name]; }
  removeAttribute(name) { delete this.attributes[name]; }
  appendChild(child) { this.children.push(child); return child; }
  append(...children) { this.children.push(...children); }
  prepend(child) { this.children.unshift(child); }
  replaceChildren(...children) { this.children = children; }
  querySelector(tag) { return this.children.find(child => child.tagName === tag.toUpperCase()) || null; }
  addEventListener(type, listener) { this.listeners.set(type, listener); }
  removeEventListener(type, listener) { if (this.listeners.get(type) === listener) this.listeners.delete(type); }
  click() { this.listeners.get('click')?.(); }
  focus() {}
  scrollIntoView(options) { this.scrollOptions = options; }
}
globalThis.document = { createElement: tag => new Element(tag) };
const windowEvents = new Map();
globalThis.window = {
  matchMedia: () => ({ matches: true }),
  addEventListener: (type, listener) => windowEvents.set(type, listener),
};

const unsafeReply = formatStandardAnswer('【结论】：<img src=x onerror=alert(1)> & 测试');
assert.doesNotMatch(unsafeReply, /<img/);
assert.match(unsafeReply, /&lt;img/);
assert.match(unsafeReply, /&amp;/, '结构化 AI 回复也必须转义 HTML');

assert.equal(JIANGJIANG.name, '姜姜');
assert.equal(JIANGJIANG.id, 'wenwen');
assert.equal(JIANGJIANG, WENWEN, '旧导出必须保持兼容');
assert.equal(HOME_THEMES.wenwen.character, JIANGJIANG);
assert.equal(CHAT_MASTER.name, '问问');
assert.equal(CHAT_MASTER.twins.length, 2);
assert.ok(CHAT_MASTER.twins.every(twin => masterAvatarMarkup().includes(twin.avatar)));
/* 主题按 key 取用，对象书写顺序不代表界面上架顺序，这里只校验成员齐全。 */
assert.deepEqual(Object.values(HOME_THEMES).map(theme => theme.character.name).sort(),
  ['姜姜', '月白', '絮羽', '焱绒', '玉宸', '青岚', '夕瑶', '星罗', '陆野', '苏言', '绒绒', '纸鸢'].sort());
assert.ok(!('leizi' in HOME_THEMES) && Object.values(HOME_THEMES).every(theme => !('trait' in theme)),
  '雷兹与旧人物特质已删除');
assert.equal(HOME_THEMES.rongrong.character.assets.pawbell.src, './art/rongrong-pawbell.webp');
assert.equal(HOME_THEMES.zhiya.character.assets.crane.src, './art/zhiya-crane.webp');
assert.equal(new Set(Object.values(HOME_THEMES).map(theme => theme.character.name)).size, Object.keys(HOME_THEMES).length, '每个角色以本名示人，不再挂特质标签');
for (const theme of Object.values(HOME_THEMES)) {
  assert.ok(theme.accent && theme.character.assets.portrait && theme.backdrop.mobile && theme.backdrop.wide);
  for (const expression of ['blink', 'speaking']) {
    if (!theme.character.assets[expression]) { assert.ok(theme.character.camera.fullBody); continue; }
    assert.equal(theme.character.assets[expression].forPortrait, theme.character.assets.portrait.src, '表情必须来自对应重绘人物');
    assert.equal(theme.character.assets[expression].width, theme.character.assets.portrait.width);
    assert.equal(theme.character.assets[expression].height, theme.character.assets.portrait.height);
  }
}

assert.equal(new Set(WENWEN.topics.map(topic => topic.id)).size, WENWEN.topics.length, '话题 ID 必须唯一');
assert.ok(WENWEN.topics.every(topic => topic.response && topic.prompt), '每个话题都应有回应与可编辑问题');
const custom = {
  ...WENWEN,
  name: '小星',
  greeting: '从哪里开始？',
  topics: [{ id: 'test', label: '兴趣', response: '一起聊聊兴趣。', prompt: '我的兴趣是什么？' }],
  assets: {
    ...WENWEN.assets,
    portrait: { ...WENWEN.assets.portrait, width: 400, height: 800, spotlight: { x: 20, y: 30, size: 40 } },
    avatar: { ...WENWEN.assets.avatar, src: './avatar" onerror="bad.webp', width: '192" onload="bad' },
  },
};
assert.match(characterAvatarMarkup(custom), /avatar&quot; onerror=&quot;bad\.webp/, '图片地址应安全转义');
assert.match(characterAvatarMarkup(custom), /width="192&quot; onload=&quot;bad"/, '图片尺寸属性应安全转义');
const asset = new Element('img');
asset.dataset.characterAsset = 'avatar';
applyCharacterAssets({ querySelectorAll: () => [asset] }, custom);
assert.equal(asset.src, custom.assets.avatar.src, '静态图片应从角色定义取得素材');

const host = new Element('section');
const action = new Element('button');
let reportReady = false;
const events = [];
const conversation = mountCharacterCompanion(host, {
  character: custom,
  actionButton: action,
  hasReport: () => reportReady,
  onDefault: () => events.push('default'),
  onStart: topic => events.push(`start:${topic.id}`),
  onResume: topic => events.push(`resume:${topic.id}`),
});
assert.equal(host.children[0].textContent, '从哪里开始？');
assert.equal(action.textContent, '填写生辰');
conversation.showHint('先选一个话题。');
conversation.refresh();
assert.equal(host.children[0].textContent, '先选一个话题。', '主动提示应在刷新时保留');
action.click();
host.children[1].children[0].click();
conversation.showHint('不应覆盖已选择的话题');
assert.equal(host.children[0].textContent, '一起聊聊兴趣。');
assert.equal(host.children[1].children[0].getAttribute('aria-pressed'), 'true');
assert.equal(action.textContent, '填写出生信息');
action.click();
reportReady = true;
conversation.refresh();
assert.equal(action.textContent, '继续聊聊');
action.click();
assert.deepEqual(events, ['default', 'start:test', 'resume:test']);
conversation.clearSelection();
assert.equal(conversation.getTopic(), null);
assert.equal(host.children[0].textContent, '从哪里开始？', '清除选择后不应保留旧提示');
assert.equal(action.textContent, '填写生辰');
assert.equal(host.children[1].children[0].getAttribute('aria-pressed'), 'false');
conversation.destroy();
action.click();
assert.deepEqual(events, ['default', 'start:test', 'resume:test'], '销毁后应解绑外部按钮');

const promptHost = new Element('div');
let clicked = false;
const prompt = mountCharacterPrompt(promptHost, {
  character: custom,
  message: '继续聊兴趣？',
  actionLabel: '继续',
  onAction: () => { clicked = true; },
});
assert.equal(prompt.children[0].children[0].src, custom.assets.avatar.src, '提示组件应复用角色头像');
assert.equal(prompt.children[1].textContent, '继续聊兴趣？');
prompt.children[2].click();
assert.equal(clicked, true);

// Optional expressions are portrait-aligned; another character must not inherit them accidentally.
const blink = new Element('img');
blink.dataset.characterAsset = 'blink';
blink.dataset.characterOptional = '';
applyCharacterAssets({ querySelectorAll: () => [blink] }, custom);
assert.equal(blink.hidden, true, '替换人物后不应叠加问问的眨眼素材');
const sameSizeDifferentPortrait = { ...WENWEN, assets: { ...WENWEN.assets, portrait: { ...WENWEN.assets.portrait, src: './other.webp' } } };
applyCharacterAssets({ querySelectorAll: () => [blink] }, sameSizeDifferentPortrait);
assert.equal(blink.hidden, true, '尺寸相同但不是同一画面时也不能叠加表情');
applyCharacterAssets({ querySelectorAll: () => [blink] }, WENWEN);
assert.equal(blink.hidden, false, '匹配人物时应恢复可选表情');
assert.equal(blink.src, WENWEN.assets.blink.src);
// V6.1 的玉宸等六位引路人改用 2D 全身立绘，不再有表情层；这里仍用
// 保留旧表达层的青岚验证「同源表情」契约。
applyCharacterAssets({ querySelectorAll: () => [blink] }, QINGLAN);
assert.equal(blink.hidden, false);
assert.equal(blink.src, QINGLAN.assets.blink.src, '青岚使用自己的同源眨眼素材');
assert.equal(QINGLAN.assets.blink.forPortrait, QINGLAN.assets.portrait.src);
assert.equal(QINGLAN.assets.speaking.forPortrait, QINGLAN.assets.portrait.src);
applyCharacterAssets({ querySelectorAll: () => [blink] }, { ...custom, assets: { portrait: custom.assets.portrait } });
assert.equal(blink.hidden, true, '没有表情素材的角色应保持静止');

// Scene props can be swapped independently and disappear when a character lacks them.
const lantern = new Element('img');
const lanternHolder = new Element('div');
lantern.dataset.characterAsset = 'lantern';
lantern.dataset.characterSceneOptional = '';
lantern.closest = () => lanternHolder;
applyCharacterAssets({ querySelectorAll: () => [lantern] }, { ...custom, assets: { portrait: custom.assets.portrait } });
assert.equal(lantern.hidden, true);
assert.equal(lanternHolder.hidden, true, '缺少道具时连同灯绳一起隐藏');
applyCharacterAssets({ querySelectorAll: () => [lantern] }, WENWEN);
assert.equal(lantern.hidden, false);
assert.equal(lanternHolder.hidden, false);
assert.equal(lantern.src, WENWEN.assets.lantern.src);
assert.equal(lanternHolder.style.getPropertyValue('--prop-cord-x'), '49.67%', '灯绳应绑定到素材本身的锚点');
const alternateLantern = { ...WENWEN, assets: { ...WENWEN.assets, lantern: { src: './new-lantern.webp', alt: '', width: 100, height: 200 } } };
applyCharacterAssets({ querySelectorAll: () => [lantern] }, alternateLantern);
assert.equal(lanternHolder.style.getPropertyValue('--prop-cord-x'), '', '替换素材后不应沿用旧灯绳锚点');
const fire = new Element('img');
const fireHolder = new Element('div');
fire.dataset.characterAsset = 'fireThrone';
fire.dataset.characterSceneOptional = '';
fire.closest = () => fireHolder;
// V6.1 焱绒改为黑金掌柜，火焰王座 / 符文整套旧道具退场。
applyCharacterAssets({ querySelectorAll: () => [fire] }, EARTHFIRE_SOVEREIGN);
assert.equal(fire.hidden, true, 'V6.1 焱绒不再使用火焰王座');
assert.equal(fireHolder.hidden, true);
applyCharacterAssets({ querySelectorAll: () => [fire] }, MOON_FOX);
assert.equal(fire.hidden, true);
assert.equal(fireHolder.hidden, true, '其他角色不能继承火焰王座');
const rune = new Element('img');
const runeHolder = new Element('div');
rune.dataset.characterAsset = 'runes';
rune.dataset.characterSceneOptional = '';
rune.closest = () => runeHolder;
applyCharacterAssets({ querySelectorAll: () => [rune] }, EARTHFIRE_SOVEREIGN);
assert.equal(rune.hidden, true, 'V6.1 焱绒不再使用地炎符文');
assert.equal(runeHolder.hidden, true);
applyCharacterAssets({ querySelectorAll: () => [rune] }, WENWEN);
assert.equal(rune.hidden, true);
assert.equal(runeHolder.hidden, true, '切回姜姜时不得继承地炎符文');

// The cloud buttons reuse the character's optional scenery without leaking the old asset.
const buttonTexture = new Element('image');
buttonTexture.dataset.characterAsset = 'cloudTrail';
buttonTexture.dataset.characterTexture = '';
const textureRoot = { querySelectorAll: () => [buttonTexture] };
const alternateCloud = { ...WENWEN, assets: { ...WENWEN.assets, cloudTrail: { src: './other-cloud.webp' } } };
applyCharacterAssets(textureRoot, alternateCloud);
assert.equal(buttonTexture.getAttribute('href'), './other-cloud.webp', '按钮云纹应随角色素材替换');
applyCharacterAssets(textureRoot, { ...custom, assets: { portrait: custom.assets.portrait } });
assert.equal(buttonTexture.getAttribute('visibility'), 'hidden', '没有流云素材时应隐藏云纹而保留按钮轮廓');
applyCharacterAssets(textureRoot, WENWEN);
assert.equal(buttonTexture.getAttribute('visibility'), undefined);
assert.equal(buttonTexture.getAttribute('href'), WENWEN.assets.cloudTrail.src);

// The home adapter wires the supplied identity to the real host actions.
const nodes = new Map([
  ['page1', { querySelectorAll: () => [] }],
  ['characterPortraitButton', new Element('button')],
  ['homeCtaMain', new Element('button')],
]);
document.getElementById = id => nodes.get(id) || null;
let formOpened = 0;
const openedAsks = [];
const body = { dataset: {} };
document.body = body;
const adapter = initCharacterCompanion({
  openForm: () => { formOpened++; },
  openAsk: () => { openedAsks.push('ask'); },
});
assert.equal(adapter.getCharacter(), JIANGJIANG, '默认同行角色是姜姜');
adapter.setHomeCharacter(custom);
assert.equal(adapter.getCharacter().name, '小星', '切换后对外暴露新角色');
assert.equal(nodes.get('characterPortraitButton').getAttribute('aria-label'),
  '点击同行形象小星，填写出生信息', '读屏名称跟随当前角色');
nodes.get('characterPortraitButton').click();
nodes.get('homeCtaMain').click();
assert.equal(formOpened, 2, '人物与主按钮都打开真实出生表单');
assert.deepEqual(openedAsks, [], '首页角色不会自己打开对话');
adapter.onReportReady({ isDemo: true });
assert.equal(body.dataset.reportDemo, 'true', '示例档案必须标记出来');
adapter.onReportReady();
assert.equal(body.dataset.reportDemo, 'false');
adapter.openAsk();
assert.deepEqual(openedAsks, ['ask'], '适配器把对话入口原样交给宿主');

// 派生数据：角色比例与机关锚点都由素材定义推导，不在界面层写死。
const derivedScene = { dataset: {}, style: { props: new Map(), setProperty(k, v) { this.props.set(k, v); }, removeProperty(k) { this.props.delete(k); } } };
document.getElementById = id => (id === 'characterScene' ? derivedScene : null);
const camera = initCharacterCamera();
assert.equal(typeof camera?.setShot, 'function', '相机控制器可切换机位');
camera.setShot('full');
assert.equal(derivedScene.dataset.cameraShot, 'full', '机位写回场景 dataset');
camera.setShot();
assert.equal(derivedScene.dataset.cameraShot, 'close', '默认回到近景机位');

console.log('✓ 角色素材、场景道具、可选表情与可复用组件');
