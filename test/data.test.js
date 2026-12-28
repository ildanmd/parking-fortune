import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { REGIONS, TOTAL } from '../src/regions.js';

const read = (f) => JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url)));
const { week, places } = read('matches.json');
const said = read('parking-said.json');
const answers = Object.fromEntries(REGIONS.map((r) => [r.id, read(`genrank/${week}/places-dining--${r.id}.json`)]));

test('화면의 숫자는 받은 GenRank 답에서 센 값과 같다', () => {
  for (const r of REGIONS) {
    const a = answers[r.id].answers;
    assert.equal(a.length, r.answers, r.name);
    assert.equal(new Set(a.flatMap((x) => x.names)).size, r.names, r.name);
    assert.deepEqual(said.said.filter((s) => s.region === r.id).map((s) => s.name), r.withParking);
  }
  assert.equal(TOTAL.answers, 18);
});

test('주차를 말한 문장이 답에 그대로 있고, 빠뜨린 "주차" 문장이 없다', () => {
  assert.equal(said.week, week);
  const all = [...said.said, ...said.askedToCheck];
  for (const s of all) assert.ok(answers[s.region].answers.some((a) => a.ai === s.ai && a.text.includes(s.quote)), s.quote);
  const lines = REGIONS.flatMap((r) => answers[r.id].answers.flatMap((a) => a.text.split('\n').filter((l) => l.includes('주차'))));
  assert.equal(lines.length, all.length);
});

test('식당의 언급 수는 GenRank 4주 값과 같다', () => {
  for (const p of places) {
    const counts = answers[p.region].mentions4w.counts;
    const name = p.name.startsWith('현대옥') ? p.name.replace(/ (.+)/, ' ($1)') : p.name;
    assert.equal(counts[name], p.mentions, p.name);
  }
});

test('확인된 식당은 상가정보 번호나 주소 근거가 있다', () => {
  for (const p of places) {
    if (p.status === '확인됨') assert.ok(p.bizesId && p.address && p.lat > 33 && p.lon > 124, p.name);
    else assert.ok(p.lat === null && p.note, p.name);
  }
});
