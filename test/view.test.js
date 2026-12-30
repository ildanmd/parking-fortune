import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { REGIONS, entityUrl } from '../src/regions.js';
import { drawFortune } from '../src/parking.js';
import { FEELS, answersOf, meaning, placeKey, render, stateNote } from '../src/view.js';
import { resolve } from '../src/route.js';
import { respond } from '../src/site.js';
import { LOADER, LOADER_HASH } from '../src/page.js';
import { bundle } from '../scripts/lib/bundle.mjs';
import { createHash } from 'node:crypto';
import vm from 'node:vm';

const read = (f) => JSON.parse(readFileSync(new URL(f, import.meta.url)));
const live = read('../data/live.json'); // 지금 화면에 나가는 자료
const fixed = read('fixtures/live-2026-12-27.json'); // 값을 하나하나 견주는 시험용
const DAYS = [28, 29, 30, 31].map((d) => ({ y: 2026, m: 12, d }));
const TODAY = DAYS[0];
const page = (path, memory, ui, data = fixed) => { const { screen, ctx } = resolve(new URL(path, 'https://x.test'), data, TODAY, memory, ui); return { screen, ...render(screen, ctx) }; };
const get = (path) => respond(new URL(path, 'https://x.test'), fixed, { css: 'body{}', js: 'go()', og: ['home', 'r-jeonju', 'jeonju-hankookjip'], version: 'v', now: new Date('2026-12-28T03:00:00Z') });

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

test('첫 화면에서 아무것도 안 골라도 한 번 눌러 진짜 표로 간다', () => {
  const { html } = page('/');
  const [, path] = html.match(/<a class="btn main" href="([^"]+)" data-act="quick"[^>]*>내 운 바로 뽑기/);
  assert.equal(page(path).screen, 'place');
  assert.match(page(path).html, /다른 기운으로 다시 뽑기[\s\S]*식당 바꾸기/); // 뽑은 뒤에 기운과 식당을 바꿀 수 있다
  assert.match(page('/?p=jeonju-sambaekjip').html, /data-p="jeonju-sambaekjip">내 운 바로 뽑기/); // 고른 식당이 있으면 그 식당으로 뽑는다
});

test('다시 온 사람에게 어제 운과 오늘 운을 나란히 보여 주고, 오늘 것은 뽑기 전에 알려 주지 않는다', () => {
  const x = (d, e, g, saved, p = 'jeonju-hankookjip') => ({ d, p, e, g, name: p === 'jeonju-hankookjip' ? '한국집' : '삼백집', saved });
  const pairOf = (log) => page('/', { region: 'jeonju', place: log[0].p, log }).html.match(/<div class="pair">.*?<\/div><\/div>/s)?.[0] || '';
  const mon = { y: 2026, m: 12, d: 27 };
  const f = drawFortune(fixed.regions.jeonju.places[0], fixed.regions.jeonju.lots, 4, mon);
  const before = pairOf([x('20261227', 4, f.grade, 1200)]);
  assert.match(before, /어제<\/b> <span class="nb">12월 27일[\s\S]*1,200원 아껴요[\s\S]*오늘<\/b>[\s\S]*<b class="d">\?<\/b>/);
  assert.match(pairOf([x('20261225', 4, '길', 0)]), /지난번<\/b>/);
  const both = pairOf([x('20261228', 3, '대길', 2000, 'jeonju-sambaekjip'), x('20261227', 4, '길', 0)]);
  assert.match(both, /한국집[\s\S]*삼백집[\s\S]*2,000원 아껴요/);
  assert.doesNotMatch(both, /\?<\/b>/);
  assert.equal(pairOf([x('20261228', 3, '대길', 2000)]), ''); // 처음 뽑은 날에는 견줄 것이 없다
});

test('손글씨 글꼴을 쓰지 않고, 우리가 채운 말은 굵은 빨간 글씨다', async () => {
  const all = ['src/style.css', 'src/page.js', 'src/card.js', 'src/view.js', 'tools/og.mjs'].map((f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8')).join('');
  assert.doesNotMatch(all, /Nanum|\bcursive|손글씨/);
  assert.match(all, /\.pen \{[^}]*color: var\(--red\)[^}]*font-weight: 700/);
});

test('겨루기는 두 사람이 다 고르고 버튼을 눌러야 결과가 나온다', () => {
  const half = page('/duel/?p=jeonju-hankookjip&a=geum');
  assert.doesNotMatch(half.html, /class="duelcard/);
  assert.match(half.html, /동승자 기운을 골라 주세요/);
  assert.match(page('/duel/?p=jeonju-hankookjip&a=geum', {}, { b: 4 }).html, /표 두 장 한꺼번에 뽑기/);
  assert.match(page('/duel/?p=jeonju-hankookjip&a=geum&b=su').html, /동승자 운이 800원 아껴 줬어요/);
});

test('모든 화면이 열리고, 실시간 빈자리를 말하지 않으며, 출처가 있다', () => {
  const paths = ['/', '/regions/', '/pick/?r=daegu', '/birthday/', '/duel/', '/found/', '/red/', '/red/?r=cheongju&ai=naver-tab', '/method/', '/help/', `/g/?p=${placeKey(live.regions.jeonju.places[0])}&e=to&d=20261220`, ...REGIONS.map((r) => `/r/${r.id}/`),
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

test('못 받은 답은 저장하지 않고, 옛 주소로 와도 지금 스크립트를 준다', async () => {
  const cache = (path) => get(path).headers.get('cache-control');
  assert.match(cache('/assets/app.v.js'), /immutable/);
  for (const path of ['/assets/55d23e2f46/app.js', '/assets/app.old.js', '/assets/app.v.js?again=1']) {
    assert.equal(await get(path).text(), 'go()');
    assert.equal(cache(path), 'no-store', path);
  }
  for (const path of ['/assets/55d23e2f46/regions.js', '/none/', '/p/jeonju-none/']) {
    assert.equal(get(path).status, 404);
    assert.equal(cache(path), 'no-store', path);
  }
});

test('스크립트는 파일 하나이고, 받는 코드는 보안 규칙의 값과 맞는다', async () => {
  const js = await bundle();
  new vm.Script(js);
  assert.doesNotMatch(js, /^(import|export)\b/m);
  assert.equal(LOADER_HASH, `sha256-${createHash('sha256').update(LOADER).digest('base64')}`);
  const html = await get('/').text();
  assert.ok(html.includes(`<script data-src="/assets/app.v.js">${LOADER}</script>`));
  assert.ok(get('/').headers.get('content-security-policy').includes(LOADER_HASH));
});

test('스크립트가 없어도 폼으로 기운을 고르고, 뽑기는 따로 눌러야 한다', () => {
  const plain = page('/p/jeonju-hankookjip/').html;
  assert.match(plain, /<form id="picker" method="get" action="\/p\/jeonju-hankookjip\/#picker">/);
  assert.doesNotMatch(plain, /aria-pressed="true"/);
  const picked = page('/p/jeonju-hankookjip/?pick=geum').html;
  assert.match(picked, /value="geum"[^>]*aria-pressed="true"/);
  assert.match(picked, /href="\/p\/jeonju-hankookjip\/\?e=geum">오늘의 주차권 뽑기/);
  assert.doesNotMatch(picked, /오늘의 자리/);
  assert.match(page('/?p=daegu-wanggeomi&pick=su').html, /href="\/p\/daegu-wanggeomi\/\?e=su">오늘의 주차권 뽑기/);
  const one = page('/duel/?p=jeonju-hankookjip&pa=geum').html;
  assert.match(one, /name="pa" value="geum"[^>]*aria-pressed="true"/);
  assert.match(one, /<input type="hidden" name="pa" value="geum">/);
  assert.match(page('/duel/?pb=su&p=jeonju-hankookjip&pa=geum').html, /표 두 장 한꺼번에 뽑기/);
});

test('식당 자료를 보여 주는 곳마다 그 식당의 GenRank 링크가 붙는다', () => {
  const at = (p) => entityUrl(p.slug).replace(/&/g, '&#38;');
  const all = REGIONS.flatMap((r) => fixed.regions[r.id].places);
  for (const p of all) {
    assert.ok(p.slug, p.name);
    for (const path of [`/p/${placeKey(p)}/`, `/p/${placeKey(p)}/?e=geum`, `/?p=${placeKey(p)}`, `/pick/?r=${p.region}`, `/r/${p.region}/`, `/duel/?p=${placeKey(p)}`, `/g/?p=${placeKey(p)}&e=su&d=20261228`]) assert.ok(page(path).html.includes(`href="${at(p)}"`), `${path} ${p.name}`);
  }
  const rows = page('/found/').html.match(/<ul class="free">.*?<\/ul>/s)[0].match(/<li>/g).length;
  const links = page('/found/').html.match(/<ul class="free">.*?<\/ul>/s)[0].match(/class="gr"/g).length;
  assert.equal(links, rows);
});

test('자료를 못 받으면 첫 HTML과 자료 응답에 함께 알리고 저장하지 않는다', async () => {
  const ask = (path, more, data = fixed) => respond(new URL(path, 'https://x.test'), data, { css: '', js: '', og: ['home'], version: 'v', now: new Date('2026-12-28T03:00:00Z'), ...more });
  const kept = ask('/', { state: 'kept' });
  assert.equal(kept.headers.get('cache-control'), 'no-store');
  assert.match(await kept.text(), /새 자료를 못 읽었어요.*2026년 12월 27일 측정.*다시 받기/s);
  assert.equal(ask('/data/live.json', { state: 'kept' }).headers.get('x-data-state'), 'kept');
  assert.doesNotMatch(await ask('/', {}).text(), /class="state/);
  assert.match(await ask('/', { now: new Date('2027-01-08T03:00:00Z') }).text(), /새 주 자료가 아직 안 왔어요/);
  for (const [kind, say] of [['slow', '늦게 오고'], ['failed', '못 받았어요']]) assert.ok(stateNote(kind, '2026-12-27').includes(say));
  assert.equal(stateNote('', '2026-12-27'), '');
  const log = console.error; console.error = () => {};
  const broken = ask('/', {}, { ...fixed, regions: {} });
  console.error = log;
  assert.equal(broken.status, 503);
  assert.equal(broken.headers.get('cache-control'), 'no-store');
  assert.match(await broken.text(), /화면을 못 만들었어요/);
});

test('빨간펜: AI 답은 저장한 원문 그대로이고, 우리가 채운 말과 섞이지 않는다', async () => {
  const flat = (s) => s.replace(/\s*\(\[[^\]]*\]\([^)]*(?:\([^)]*\)[^)]*)*\)\)/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\s*\[\d+(?:,\s*\d+)*\]/g, '').replace(/\*\*/g, '').replace(/[\s|]/g, '');
  let n = 0;
  for (const r of REGIONS) {
    const raw = read(`../data/genrank/${live.week}/places-dining--${r.id}.json`);
    for (const p of live.regions[r.id].places) {
      assert.deepEqual(p.quotes.map((q) => q.ai), p.ais, p.name);
      for (const q of p.quotes) {
        const answer = flat(raw.answers.find((a) => a.ai === q.ai).text);
        assert.ok(answer.includes(flat(q.text)), `${p.name} ${q.ai}: ${q.text}`);
        assert.ok(q.text.length <= 110, `${p.name}: 한 줄만 싣는다`);
        if (q.text) n++;
      }
    }
  }
  assert.ok(n > 0);
  const { html } = page('/red/?r=jeonju&ai=claude');
  for (const quote of html.match(/<blockquote>.*?<\/blockquote>/gs)) assert.doesNotMatch(quote, /class="pen"|무료 주차장/);
  assert.match(html, /<blockquote>[^<]*1952년.*?<p class="pen">.*?무료 주차장!/s);
  assert.match(html, /질문에서 주차를 묻지는 않았어요/);
});

test('빨간펜: 주차를 말한 답은 말 안 했다고 적지 않는다', () => {
  const daegu = page('/red/?r=daegu&ai=claude').html;
  assert.match(daegu, /<mark>주차가 가능합니다<\/mark>/);
  assert.match(daegu, /주차 된다고 했어요/);
  for (const path of ['/red/?r=daegu&ai=claude', '/red/?r=cheongju&ai=gpt', '/red/?r=cheongju&ai=google']) {
    assert.doesNotMatch(page(path).html, /주차가 빠졌어요/, path);
    assert.match(page(path).html, /주차라는 말은 있어요|주차가 된다고 했어요/, path);
  }
  assert.match(page('/red/?r=jeonju&ai=gpt').html, /주차가 빠졌어요/);
  // 아직 읽지 않은 새 주에는 원문에서 확인하라고만 한다
  const next = structuredClone(fixed); next.week = '2027-01-03';
  for (const r of REGIONS) for (const p of next.regions[r.id].places) if (p.parkingSaid) p.parkingSaid = [{ ai: p.ais[0], raw: true }];
  const raw = page('/red/?r=daegu&ai=claude', {}, {}, next).html;
  assert.match(raw, /무슨 말인지는 원문에서 확인해 주세요/);
  assert.doesNotMatch(raw, /주차가 빠졌어요|<mark>/);
});

test('빨간펜: AI마다 센 숫자는 화면의 식당과 자료에서 다시 세어도 같다', () => {
  const H = live.found.here;
  if (live.week !== live.found.week) return;
  let picked = 0, free = 0;
  for (const r of REGIONS) for (const a of answersOf(live, r.id)) { picked += a.picks.filter((p) => p.lat !== null).length; free += a.free; }
  assert.deepEqual([picked, free], [H.picked, H.missed + H.told]);
  assert.equal(H.byAi.reduce((t, x) => t + x.free, 0), H.missed + H.told);
  assert.ok(page('/').html.includes(`${H.missed}번`));
});

test('빨간펜: 지역과 AI마다 주소와 공유 제목이 있고, 자료가 없는 옛 모양에서도 열린다', async () => {
  const map = await get('/sitemap.xml').text();
  assert.ok(map.includes('/red/?r=jeonju&#38;ai=claude'));
  const html = await get('/red/?r=jeonju&ai=claude').text();
  assert.match(html, /<title>Claude의 전주 맛집 답에 빨간펜/);
  assert.match(html, /canonical" href="https:\/\/x\.test\/red\/\?r=jeonju&#38;ai=claude"/);
  const old = structuredClone(fixed);
  for (const r of REGIONS) { delete old.regions[r.id].talks; for (const p of old.regions[r.id].places) delete p.quotes; }
  for (const path of ['/', '/red/?r=daegu&ai=none', '/p/jeonju-hankookjip/']) assert.doesNotMatch(page(path, {}, {}, old).html, /undefined|NaN/, path);
});

test('긴 주차장 이름은 주차장 앞에서만 줄이 바뀌고, 글자는 그대로다', () => {
  const { html } = page('/p/daegu-kkangine/?e=su');
  assert.match(html, /앞산맛둘레길제3<wbr>공영주차장/);
  assert.match(html.replaceAll('<wbr>', ''), /<p class="lot">앞산맛둘레길제3공영주차장<\/p>/);
});

test('첫 화면 표는 방향 대신 말이 올 때 줄을 바꿀 수 있어 도장과 겹치지 않는다', () => {
  const at = (p, e, g) => page('/', { log: [{ d: '20261228', p, e, g, name: 'x', saved: 0 }] }).html;
  assert.match(at('daegu-hyomokgol', 0, '빈 점괘'), /<p class="dir words">자리를 못 골랐어요<\/p>/);
  assert.match(at('daegu-hyomokgol', 0, '빈 점괘'), /got long"><b>월<\/b><span>빈<br>점괘/);
});
