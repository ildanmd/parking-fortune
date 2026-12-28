import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { drawFortune, duel, dayType, feeForTwoHours, lotsNear, pickByDirection, gradeOf, sampleOf } from '../src/parking.js';
import { addDays } from '../src/luck.js';

const read = (f) => JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url)));
const { places, past = [] } = read('matches.json');
const known = [...places, ...past]; // 순위에서 빠져도 확인해 둔 식당은 남는다
const { lots } = read('parking.json');
const DAY = { y: 2026, m: 12, d: 28 };
const place = (id) => known.find((p) => p.id === id);
const [토, 금, 수] = [2, 3, 4];
const lot = (o) => ({ pay: '유료', baseMin: 30, baseWon: 1000, addMin: 10, addWon: 500, dayWon: null, ...o });

test('한국집, 12월 28일, 금 기운은 북쪽 오거리로 간다', () => {
  const f = drawFortune(place('hankookjip'), lots, 금, DAY);
  assert.equal(f.grade, '대길');
  assert.equal(f.spot.lot.name, '오거리');
  assert.deepEqual([f.spot.minutes, f.spot.won], [12, 3600]);
  assert.equal(f.nearest.lot.name, '한옥마을2');
  assert.deepEqual([f.nearest.minutes, f.nearest.won], [9, 4800]);
  assert.deepEqual([f.minutes, f.won, f.moved], [3, -1200, false]);
});

test('한국집에서 겨루면 수가 금을 이긴다', () => {
  const a = drawFortune(place('hankookjip'), lots, 금, DAY), b = drawFortune(place('hankookjip'), lots, 수, DAY);
  assert.deepEqual([b.spot.lot.name, b.won, b.grade], ['전주천', -2000, '대길']);
  assert.equal(duel(a, b), 1);
  assert.equal(duel(b, a), -1);
  assert.equal(duel(a, a), 0);
});

test('꽉 찼을 때 갈 곳은 뽑힌 곳이 아닌 제일 가까운 주차장이다', () => {
  for (const p of places) for (let me = 0; me < 5; me++) {
    const f = drawFortune(p, lots, me, DAY);
    const others = lotsNear(p, lots, DAY).filter((x) => x.lot !== f.spot?.lot);
    assert.equal(f.backup?.lot, f.spot ? others[0]?.lot : undefined, p.name);
  }
});

test('첫 화면 본보기는 그날 실제로 나오는 결과이고 날마다 다른 식당으로 넘어간다', () => {
  let before = null;
  for (let i = 0; i < 21; i++) {
    const date = addDays(DAY, i);
    const { place: p, f } = sampleOf([{ places: known, lots }], date);
    const real = drawFortune(p, lots, f.me, date);
    assert.deepEqual([real.grade, real.spot.lot.name, real.spot.won], [f.grade, f.spot.lot.name, f.spot.won]);
    assert.equal(f.grade, '대길');
    assert.notEqual(p, before);
    before = p;
  }
});

test('요금이 비면 0원으로 보지 않는다', () => {
  assert.equal(feeForTwoHours(lot({ baseWon: null })), null);
  assert.equal(feeForTwoHours(lot({ addMin: null })), null);
  assert.equal(feeForTwoHours(lot({ baseWon: 0, addWon: 0 })), null);
  assert.equal(feeForTwoHours({ pay: '무료' }), 0);
  assert.equal(feeForTwoHours(lot({})), 5500);
  assert.equal(feeForTwoHours(lot({ dayWon: 3000 })), 3000);
  assert.equal(feeForTwoHours(lot({ baseMin: 120, addMin: null })), 1000);
});

test('등급은 위에서부터 먼저 맞는 것을 쓴다', () => {
  const s = (minutes, won) => ({ minutes, won });
  const n = s(3, 2000);
  assert.equal(gradeOf(null, undefined).grade, '빈 점괘');
  assert.equal(gradeOf(s(5, null), n).grade, '빈 점괘');
  assert.equal(gradeOf(n, n).grade, '길');
  assert.equal(gradeOf(s(8, 0), n).grade, '대길');
  assert.equal(gradeOf(s(9, 0), n).grade, '길');
  assert.equal(gradeOf(s(5, 2000), n).grade, '평');
  assert.equal(gradeOf(s(5, 2500), n).grade, '흉');
});

test('그 방향에 없으면 각도가 제일 가까운 곳으로 옮기고 표시한다', () => {
  const near = [{ angle: 100 }, { angle: 200 }];
  assert.deepEqual(pickByDirection(near, 0), { spot: near[0], moved: false });
  assert.deepEqual(pickByDirection(near, 3), { spot: near[1], moved: true });
  assert.deepEqual(pickByDirection(near, 2), { spot: near[0], moved: false });
});

test('요일과 공휴일에 맞춰 여는 곳만 본다', () => {
  assert.equal(dayType(DAY), '평일');
  assert.equal(dayType({ y: 2027, m: 1, d: 1 }), '공휴일');
  assert.equal(dayType({ y: 2027, m: 1, d: 2 }), '토요일');
  assert.equal(dayType({ y: 2027, m: 1, d: 3 }), '공휴일');
  const p = { lat: 36, lon: 127 };
  const l = { name: '가', spots: 10, days: '평일', pay: '무료', lat: 36.001, lon: 127 };
  assert.equal(lotsNear(p, [l], DAY).length, 1);
  assert.equal(lotsNear(p, [l], { y: 2027, m: 1, d: 3 }).length, 0);
  assert.equal(lotsNear(p, [{ ...l, spots: 9 }], DAY).length, 0);
  assert.equal(lotsNear(p, [{ ...l, name: '거주자우선 가' }], DAY).length, 0);
  assert.equal(lotsNear(p, [{ ...l, lat: 36.01 }], DAY).length, 0);
});

test('등록된 곳이 없거나 식당 위치를 모르면 빈 점괘다', () => {
  assert.equal(drawFortune(place('baeksong'), lots, 토, DAY).why, 'no-lot');
  assert.equal(drawFortune(place('uyaji'), lots, 토, DAY).why, 'no-place');
});

// 새 주에 모르는 식당이 너무 많이 들어오면 여기서 걸려, 자동 갱신이 공개되지 않는다
test('세 지역은 여는 기준을 넘는다: 10곳 중 5곳 이상에서 주차장 3곳 이상', () => {
  for (const r of ['jeonju', 'daegu', 'cheongju']) {
    const list = places.filter((p) => p.region === r);
    assert.equal(list.length, 10);
    assert.ok(list.filter((p) => lotsNear(p, lots, DAY).length >= 3).length >= 5, r);
  }
});
