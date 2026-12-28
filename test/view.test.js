import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { REGIONS } from '../src/regions.js';
import { drawFortune } from '../src/parking.js';
import { FEELS, meaning, placeKey, render } from '../src/view.js';
import { resolve } from '../src/route.js';
import { respond } from '../src/site.js';

const read = (f) => JSON.parse(readFileSync(new URL(f, import.meta.url)));
const live = read('../data/live.json'); // 지금 화면에 나가는 자료
const fixed = read('fixtures/live-2026-12-27.json'); // 값을 하나하나 견주는 시험용
const DAYS = [28, 29, 30, 31].map((d) => ({ y: 2026, m: 12, d }));
const TODAY = DAYS[0];
const page = (path, memory, ui, data = fixed) => { const { screen, ctx } = resolve(new URL(path, 'https://x.test'), data, TODAY, memory, ui); return { screen, ...render(screen, ctx) }; };
const get = (path) => respond(new URL(path, 'https://x.test'), fixed, { css: 'body{}', og: ['home', 'r-jeonju', 'jeonju-hankookjip'], version: 'v', now: new Date('2026-12-28T03:00:00Z') });

test('도장 옆에 적은 뜻이 실제 요금과 걷는 시간에 맞는다', () => {
  const seen = new Set();
  for (const r of REGIONS) for (const p of live.regions[r.id].places) for (const date of DAYS) for (let me = 0; me < 5; me++) {
    const f = drawFortune(p, live.regions[r.id].lots, me, date);
    const t = meaning(f);
    assert.ok(t && FEELS[f.grade], p.name);
    seen.add(f.grade);
    if (['no-place', 'no-lot', 'no-fee'].includes(f.why)) { assert.equal(f.grade, '빈 점괘'); continue; }
    const won = f.spot.won - f.nearest.won, more = f.spot.minutes - f.nearest.minutes;
    assert.equal(t.includes('싸'), won < 0, t);
    assert.equal(t.includes('더 들어요'), won > 0, t);
    assert.equal(t.includes('뽑혔어요'), f.spot === f.nearest, t);
    if (f.grade === '대길') assert.ok(won < 0 && more <= 5);
    if (f.grade === '길') assert.ok(f.spot === f.nearest || (won < 0 && more > 5 && t.includes(`${more}분 더`)));
  }
  assert.ok(seen.size >= 3);
});

test('첫 화면은 아무것도 안 골라도 오늘의 본보기와 발견을 보여 준다', () => {
  const { html } = page('/');
  assert.match(html, /오늘의 본보기/);
  assert.match(html, /map\.kakao\.com\/link\/to/);
  assert.match(html, new RegExp(`${fixed.found.here.located}곳 중 ${fixed.found.here.free}곳`));
  assert.match(html, /이번 주 도장판/);
});

test('기운은 고르기만 되고, 버튼을 눌러야 결과로 간다', () => {
  for (const path of ['/', '/p/jeonju-hankookjip/']) {
    const { html } = page(path);
    const picker = html.slice(html.indexOf('id="picker"'), html.indexOf('생일로 찾기'));
    assert.match(picker, /내 기운을 먼저 골라 주세요/);
    assert.equal((picker.match(/data-act="element"/g) || []).length, 5);
    assert.doesNotMatch(picker, /aria-pressed="true"|\?e=/);
  }
  assert.match(page('/', {}, { element: 2 }).html, /href="[^"]*jeonju-hankookjip[^"]*to">오늘의 주차권 뽑기/);
});

test('결과 화면에서 지금 기운은 눌린 칸으로 보이지 않는다', () => {
  const { html } = page('/p/jeonju-hankookjip/?e=to');
  const picker = html.slice(html.indexOf('id="picker"'));
  assert.doesNotMatch(picker, /aria-pressed="true"/);
  assert.match(picker, /토<small>지금<\/small>/);
  assert.match(picker, /바꿀 기운을 먼저 골라 주세요/);
});

test('지난번에 뽑은 사람에게는 오늘 표를, 오늘 뽑은 사람에게는 그 표를 보여 준다', () => {
  const x = { p: 'daegu-gugil', e: 1, g: '평', name: '국일따로국밥', saved: 0 };
  const key = placeKey(fixed.regions.daegu.places.find((p) => p.short === '국일따로국밥'));
  const log = (d) => ({ region: 'daegu', place: key, log: [{ ...x, p: key, d }] });
  assert.match(page('/', log('20261227')).html, /지난번 그대로 오늘 표 뽑기/);
  assert.doesNotMatch(page('/', log('20261227')).html, /aria-pressed="true"/); // 지난번 기운을 눌린 채로 두지 않는다
  assert.match(page('/', log('20261228')).html, /오늘 뽑은 표/);
});

test('겨루기는 두 사람이 다 고르고 버튼을 눌러야 결과가 나온다', () => {
  const half = page('/duel/?p=jeonju-hankookjip&a=geum');
  assert.doesNotMatch(half.html, /class="duelcard/);
  assert.match(half.html, /동승자 기운을 골라 주세요/);
  assert.match(page('/duel/?p=jeonju-hankookjip&a=geum', {}, { b: 4 }).html, /표 두 장 한꺼번에 뽑기/);
  assert.match(page('/duel/?p=jeonju-hankookjip&a=geum&b=su').html, /동승자 운이 800원 아껴 줬어요/);
});

test('모든 화면이 열리고, 실시간 빈자리를 말하지 않으며, 출처가 있다', () => {
  const paths = ['/', '/regions/', '/pick/?r=daegu', '/birthday/', '/duel/', '/found/', '/method/', '/help/', `/g/?p=${placeKey(live.regions.jeonju.places[0])}&e=to&d=20261220`, ...REGIONS.map((r) => `/r/${r.id}/`),
    ...REGIONS.flatMap((r) => live.regions[r.id].places.flatMap((p) => ['', '?e=mok', '?e=su'].map((q) => `/p/${placeKey(p)}/${q}`)))];
  for (const path of paths) {
    const { screen, html, title, description } = page(path, {}, {}, live);
    assert.notEqual(screen, 'missing', path);
    assert.match(html, /출처: GenRank\.com/, path);
    assert.match(html, /실시간 빈자리는 보여주지 않아요/, path);
    assert.ok(title.length > 5 && description.length > 10, path);
    assert.doesNotMatch(html + title + description, /undefined|NaN|\[object|null/, path);
  }
});

test('주소마다 첫 HTML에 내용, 꾸밈 규칙, 제목, 공유 그림이 들어 있다', async () => {
  const res = get('/p/jeonju-hankookjip/?e=geum');
  const html = await res.text();
  assert.equal(res.status, 200);
  assert.match(html, /<title>대길! 전주 한국집 갈 때는 오거리/);
  assert.match(html, /<style>\nbody\{\}<\/style>/);
  assert.match(html, /og:image" content="https:\/\/x\.test\/og\/jeonju-hankookjip\.png"/);
  assert.match(html, /canonical" href="https:\/\/x\.test\/p\/jeonju-hankookjip\/"/);
  assert.match(html, /3분 더 걷고 1,200원 아껴요/);
  assert.match(await get('/p/daegu-wanggeomi/').text(), /og\/home\.png/);
  assert.equal(get('/p/jeonju-none/').status, 404);
  assert.equal(get('/r/busan/').status, 404);
  assert.equal(get('/method').headers.get('location'), '/method/');
  assert.equal(get('/assets/v/app.js'), null);
  assert.match(await get('/sitemap.xml').text(), /https:\/\/x\.test\/found\//);
});

test('주소로 들어온 글자는 화면에 그대로 박히지 않는다', async () => {
  const html = await get('/?p=%3Cscript%3Ealert(1)%3C/script%3E&r=%22%3E%3Cimg%3E').text();
  assert.doesNotMatch(html, /<script>alert|"><img>/);
});

test('가는 날 캘린더는 그날 아침 9시이고, 지난 날은 만들지 않는다', async () => {
  const res = get('/cal/?p=jeonju-hankookjip&e=geum&d=2027-01-02');
  assert.match(res.headers.get('content-type'), /text\/calendar/);
  const ics = (await res.text()).replace(/\r\n /g, '');
  assert.match(ics, /DTSTART:20270102T000000Z/);
  assert.match(ics, /URL:https:\/\/x\.test\/p\/jeonju-hankookjip\/\?e=geum/);
  assert.equal(get('/cal/?p=jeonju-hankookjip&e=geum&d=2026-12-27').status, 404);
});
