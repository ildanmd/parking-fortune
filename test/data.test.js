import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { REGIONS } from '../src/regions.js';
import { isLive, newer } from '../src/site.js';
import { buildLive } from '../scripts/build-data.mjs';
import { countFound } from '../scripts/build-found.mjs';
import { nextWeek } from '../scripts/lib/next-week.mjs';

const read = (f) => JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url)));
const matches = read('matches.json');
const said = read('parking-said.json');
const found = read('found.json');
const live = read('live.json');
const load = (week) => Object.fromEntries(REGIONS.map((r) => [r.id, read(`genrank/${week}/places-dining--${r.id}.json`)]));

test('화면의 "발견" 숫자는 저장한 GenRank 답과 주차장 자료에서 다시 세어도 같다', async () => {
  assert.deepEqual(await countFound(), found);
});

test('화면 자료는 저장한 자료에서 다시 만들어도 같다', async () => {
  assert.deepEqual(await buildLive(), live);
});

test('주차를 말한 문장이 답에 그대로 있고, 빠뜨린 "주차" 문장이 없다', () => {
  const answers = load(said.week);
  const all = [...said.said, ...said.askedToCheck];
  for (const s of all) assert.ok(answers[s.region].answers.some((a) => a.ai === s.ai && a.text.includes(s.quote)), s.quote);
  const lines = REGIONS.flatMap((r) => answers[r.id].answers.flatMap((a) => a.text.split('\n').filter((l) => /주차|발렛|파킹/.test(l))));
  assert.equal(lines.length, all.length);
});

test('전국 자료의 세 지역은 따로 받은 답과 같은 수다', () => {
  const L = read(`genrank/${said.week}/parking-lines.json`);
  const answers = load(said.week);
  for (const r of REGIONS) {
    const k = L.regions.find((x) => x.slug === r.id);
    assert.equal(k.names, new Set(answers[r.id].answers.flatMap((a) => a.names)).size, r.name);
    assert.deepEqual(L.lines.filter((x) => x.region === r.id).flatMap((x) => x.yes || []), said.said.filter((s) => s.region === r.id).map((s) => s.name));
  }
  for (const w of said.won) assert.ok(L.lines.some((x) => x.region === w.region && x.ai === w.ai && x.line.includes(w.quote)), w.name);
  // 주차 이야기 바로 뒤에 금액이 나온 줄은 이것뿐이다
  assert.equal(L.lines.filter((x) => /(주차|발렛|파킹)[^.]{0,12}\d[\d,]*원/.test(x.line)).length, said.won.length);
});

test('식당 순서와 언급 수는 GenRank 값 그대로다', () => {
  const answers = load(matches.week);
  for (const p of matches.places) {
    const t = answers[p.region].top[p.rank - 1];
    assert.equal(p.slug, t.slug, p.name);
    assert.equal(p.mentions, answers[p.region].mentions4w.counts[t.name] || 0, p.name);
  }
});

test('확인된 식당은 상가정보 번호나 주소 근거가 있고, 아닌 곳은 위치가 비어 있다', () => {
  for (const p of matches.places) {
    if (p.status === '확인됨') assert.ok(p.bizesId && p.address && p.lat > 33 && p.lon > 124, p.name);
    else assert.ok(p.lat === null && p.note, p.name);
  }
});

test('새 주에 처음 보는 식당은 위치를 지어내지 않고, 빠졌다 돌아온 식당은 확인한 위치를 쓴다', () => {
  const jeonju = matches.places.filter((p) => p.region === 'jeonju');
  const top = [{ name: '처음 (본점)', slug: '처음-본점-jeonju' }, ...jeonju.slice(1).map((p) => ({ name: p.name, slug: p.slug }))];
  const week = (w, t) => ({ jeonju: { week: w, top: t, mentions4w: { counts: { '처음 (본점)': 3 } } } });
  const one = nextWeek({ places: jeonju }, week('2027-01-03', top));
  const fresh = one.matches.places[0];
  assert.deepEqual([fresh.name, fresh.rank, fresh.mentions, fresh.lat, fresh.status], ['처음 본점', 1, 3, null, '확인 중']);
  assert.match(fresh.id, /^[a-z0-9-]+$/);
  assert.deepEqual(one.added.map((x) => x.name), ['처음 본점']);
  assert.deepEqual(one.matches.past.map((p) => p.slug), [jeonju[0].slug]);
  const two = nextWeek(one.matches, week('2027-01-10', jeonju.map((p) => ({ name: p.name, slug: p.slug }))));
  assert.equal(two.matches.places[0].lat, jeonju[0].lat);
  assert.equal(two.added.length, 0);
});

test('받아 온 자료가 이상하거나 더 오래됐으면 배포한 자료를 쓴다', () => {
  assert.ok(isLive(live));
  assert.equal(newer(null, live), live);
  assert.equal(newer({ ...live, week: '2020-01-05' }, live), live);
  const broken = structuredClone(live); broken.regions.daegu.places[0].lat = 'x';
  assert.equal(newer(broken, live), live);
  // 빨간펜에 쓸 값이 없는 옛 모양이 남아 있어도 새 화면이 멈추지 않는다
  const old = structuredClone(live); delete old.found.here.byAi;
  assert.equal(newer(old, live), live);
  const next = { ...live, week: '2027-01-03' };
  assert.equal(newer(next, live), next);
});
