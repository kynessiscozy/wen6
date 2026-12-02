import test from 'node:test';
import assert from 'node:assert/strict';
import { buildReportDossier } from './report-dossier.js';

const MOCK_CTX = {
  input: { name: '林深', bd_raw: '1995-05-12', gen: 'male' },
  dg: '甲',
  dw: '木',
  wx: { st: false, ys: '水', xs: '木' },
  pa: ['正印格'],
  b: {
    Y: { g: '乙', z: '亥' },
    M: { g: '辛', z: '巳' },
    D: { g: '甲', z: '子' },
    H: { g: '戊', z: '辰' },
  },
  cDy: { g: '戊', z: '寅' },
  cLn: { g: '丙', z: '午' },
  cLnSS: '食神',
  cs: 76,
  ws: 64,
  ls: 82,
  hs: 71,
};

const MOCK_WESTERN_PROFILE = {
  chart: {
    sun: { name: '金牛座', tag: '稳健务实 · 质感美学', summary: '重视真实积累与感官品质，做事讲究节奏与长久回报。' },
    moon: { name: '天秤座' },
    asc: { name: '巨蟹座' },
    dominantElem: { name: '土象', pct: 40 },
  },
  numerology: {
    lifePath: 5,
    personalYear: 8,
    archetype: { name: '自由探索者' },
    personalYearGuide: { theme: '丰盛收获与物质显化' },
  },
};

const MOCK_ROUTE = {
  reportLead: '先把底牌看清，再决定下一步往哪走。',
  steps: [
    { label: '四柱八字原局', hint: '看日主旺衰与用神喜忌', action: { type: 'jump', sec: 's-ming' } },
    { label: '性格底色与格局', hint: '看清天赋与内在拉扯', action: { type: 'jump', sec: 's-ming' } },
  ],
};

test('buildReportDossier synthesizes personalized headline, coordinates, scores, and 3 insights', () => {
  const dossier = buildReportDossier({
    ctx: MOCK_CTX,
    westernProfile: MOCK_WESTERN_PROFILE,
    theme: { name: '月白', reportLead: '底牌' },
    route: MOCK_ROUTE,
  });

  assert.match(dossier.headline, /金牛/);
  assert.match(dossier.headline, /甲木/);
  assert.match(dossier.hook, /甲木偏弱/);
  assert.match(dossier.hook, /丙午流年/);
  assert.equal(dossier.pillars.length, 4);
  assert.equal(dossier.pillars[2].g, '甲');
  assert.equal(dossier.pillars[2].gClass, 'wx-mu');
  assert.equal(dossier.westernCoords.length, 4);
  assert.equal(dossier.westernCoords[0].value, '金牛座');
  assert.equal(dossier.westernCoords[3].value, '5 号');
  assert.equal(dossier.insights.length, 3);
  assert.equal(dossier.peakDim.id, 'love');
  assert.equal(dossier.watchDim.id, 'wealth');
  assert.equal(dossier.insights[1].scores.length, 4);
  assert.equal(dossier.chapters.length, 2);
  assert.equal(dossier.chapters[0].num, '01');
});

test('buildReportDossier handles missing/partial data gracefully without throwing', () => {
  const dossier = buildReportDossier({
    ctx: null,
    westernProfile: null,
    westernData: null,
    theme: { name: '月白', reportLead: '先看清底牌。' },
    route: { steps: [] },
  });

  assert.ok(dossier.headline.length > 0);
  assert.ok(dossier.hook.length > 0);
  assert.equal(dossier.pillars.length, 0);
  assert.equal(dossier.insights.length, 3);
  assert.equal(dossier.insights[1].scores.length, 4);
});
