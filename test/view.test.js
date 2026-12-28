import test from 'node:test';
import assert from 'node:assert/strict';
import { REGIONS } from '../src/regions.js';
import { drawFortune } from '../src/parking.js';
import { FEELS, meaning, render } from '../src/view.js';
import { context, regionData } from '../scripts/build.mjs';

const DAYS = [28, 29, 30, 31].map((d) => ({ y: 2026, m: 12, d }));
const every = (fn) => {
  for (const r of REGIONS) for (const p of regionData[r.id].places) for (const date of DAYS) for (let me = 0; me < 5; me++) fn(drawFortune(p, regionData[r.id].lots, me, date), p);
};

test('도장 옆에 적은 뜻이 실제 요금과 걷는 시간에 맞는다', () => {
  const seen = new Set();
  every((f, p) => {
    const t = meaning(f);
    assert.ok(t && FEELS[f.grade], p.name);
    seen.add(f.grade);
    if (f.why === 'no-place' || f.why === 'no-lot' || f.why === 'no-fee') { assert.equal(f.grade, '빈 점괘'); return; }
    const won = f.spot.won - f.nearest.won;
    const more = f.spot.minutes - f.nearest.minutes;
    assert.equal(t.includes('싸'), won < 0, t);
    assert.equal(t.includes('더 들어요'), won > 0, t);
    assert.equal(t.includes('뽑혔어요'), f.spot === f.nearest, t);
    if (f.grade === '대길') assert.ok(won < 0 && more <= 5);
    if (f.grade === '길') assert.ok(f.spot === f.nearest || (won < 0 && more > 5 && t.includes(`${more}분 더`)));
  });
  assert.deepEqual([...seen].sort(), Object.keys(FEELS).sort());
});

const J = REGIONS[0];
test('기운은 고르기만 되고, 버튼을 눌러야 결과로 간다', () => {
  for (const [screen, me] of [['home', null], ['place', null]]) {
    const { html } = render(screen, context(J, null, { me }));
    assert.match(html, /내 기운을 먼저 골라 주세요/);
    assert.equal((html.match(/data-act="element"/g) || []).length, 5);
    assert.doesNotMatch(html, /\?e=/);
  }
  const { html } = render('home', context(J, null, { me: 2 }));
  assert.match(html, /href="\/p\/jeonju-hankookjip\/\?e=to">오늘의 주차운 뽑기/);
});

test('결과 화면에서 지금 기운은 눌린 칸으로 보이지 않는다', () => {
  const { html } = render('place', context(J, null, { me: 2, explicit: true }));
  const picker = html.slice(html.indexOf('id="picker"'));
  assert.doesNotMatch(picker, /aria-pressed="true"/);
  assert.match(picker, /토<small>지금<\/small>/);
  assert.match(picker, /바꿀 기운을 먼저 골라 주세요/);
});
