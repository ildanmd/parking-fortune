// 화면을 HTML 글자로 만든다. 서버(worker)와 브라우저에서 같은 코드를 쓴다.
import { ELEMENTS, DIRECTIONS, addDays, dayNumber, dayPillar, directionOf, luckyNumbers, parseDate, readBirthday, toKey, weekdayOf } from './luck.js';
import { drawFortune, duel, freeNear, hoursOn, lotsNear, measure, sampleOf } from './parking.js';
import { REGIONS, CHECKING, LACKING, METHOD_URL, entityUrl, questionUrl, regionOf } from './regions.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const two = (n) => String(n).padStart(2, '0');
const only = (n) => (n === 1 ? '딱 한 곳' : `${n}곳`);
const count = (n) => n.toLocaleString('ko-KR');
export const won = (n) => (n === null ? '요금 확인 필요' : n === 0 ? '무료' : count(n) + '원');
export const walk = (n) => (n < 1 ? '바로 앞' : `약 ${n}분`);
export const when = (d) => `${d.m}월 ${d.d}일 ${weekdayOf(d)}요일`;
const dayName = (d) => `${dayPillar(d).name}일`;
export const weekText = (key) => { const d = parseDate(key); return `${d.y}년 ${d.m}월 ${d.d}일`; };

export const placeKey = (p) => `${p.region}-${p.id}`;
export const paths = {
  home: (p) => (p ? `/?p=${p}` : '/'),
  homeRegion: (r) => `/?r=${r}`,
  regions: () => '/regions/',
  pick: (r) => `/pick/?r=${r}`,
  birthday: (p) => `/birthday/?p=${p}`,
  place: (p, e) => `/p/${p}/` + (e === undefined || e === null ? '' : `?e=${ELEMENTS[e].slug}`),
  duel: (p, a, b, d) => `/duel/?p=${p}` + (a !== null && a !== undefined ? `&a=${ELEMENTS[a].slug}` : '') + (b !== null && b !== undefined ? `&b=${ELEMENTS[b].slug}` : '') + (d ? `&d=${d}` : ''),
  gift: (p, e, d) => `/g/?p=${p}&e=${ELEMENTS[e].slug}&d=${d}`,
  region: (r) => `/r/${r}/`,
  red: (r, ai) => `/red/?r=${r}` + (ai ? `&ai=${ai}` : ''),
  found: () => '/found/',
  method: () => '/method/',
  help: () => '/help/',
};

export function costText(f) {
  if (f.why === 'no-place') return '식당 위치를 확인하고 있어요';
  if (f.why === 'no-lot') return '근처에 등록된 주차장이 없어요';
  if (f.why === 'no-fee') return '요금을 몰라서 견주지 못했어요';
  if (f.why === 'nearest') return '제일 가까운 곳이 오늘의 자리예요';
  const step = f.minutes > 0 ? `${f.minutes}분 더 걷고 ` : '';
  if (f.why === 'save') return `${step}${won(-f.won)} 아껴요`;
  if (f.why === 'more') return `${step}${won(f.won)} 더 내요`;
  return f.minutes > 0 ? `${step}요금은 같아요` : '걷기도 요금도 비슷해요';
}

export const mapLink = (lot) => `https://map.kakao.com/link/to/${encodeURIComponent(lot.name.replace(/,/g, ' '))},${lot.lat},${lot.lon}`;

// 부품 ----------------------------------------------------------------
function barcode(seed) {
  let x = 0, bars = '', h = 7;
  for (let i = 0; i < 26; i++) {
    h = (h * 31 + seed.charCodeAt(i % seed.length)) % 997;
    const w = 1 + (h % 3);
    bars += `<rect x="${x}" width="${w}" height="38"/>`;
    x += w + 1 + ((h >> 3) % 2);
  }
  return `<svg class="bars" viewBox="0 0 ${x - 1} 38" preserveAspectRatio="none" aria-hidden="true">${bars}</svg>`;
}

const label = (t, no) => `<h2 class="label">${no ? `<span class="no">${no}</span> ` : ''}${t}</h2>`;
const row = (k, v, big) => `<div class="row"><dt>${k}</dt><dd${big ? ' class="big"' : ''}>${v}</dd></div>`;
const rows = (...r) => `<dl class="rows">${r.join('')}</dl>`;
const link = (c, path, t, cls = 'btn') => `<a class="${cls}" href="${esc(path)}">${t}</a>`;
const out = (url, t, cls = 'btn') => `<a class="${cls}" href="${esc(url)}" target="_blank" rel="noopener">${t}</a>`;
/** 식당 자료 옆에 붙는 그 식당의 GenRank 페이지 링크. 주소의 이름(slug)은 API가 준 그대로 쓴다 */
const gen = (p, t = 'GenRank ↗', cls = 'gr') => (p?.slug ? `<a class="${cls}" href="${esc(entityUrl(p.slug))}" target="_blank" rel="noopener" aria-label="GenRank에서 ${esc(p.short)} 자료 보기">${t}</a>` : '');
/** 순위와 언급 수를 한 줄로, 바로 옆에 그 식당의 GenRank 링크 */
const srcLine = (p) => `<p class="srcline"><span>${regionOf(p.region).name} AI 추천 ${p.rank}위 · 4주 답 ${p.trials}개 중 ${p.mentions}개</span>${gen(p, `GenRank에서 ${esc(p.short)} 보기 ↗`)}</p>`;
const button = (act, t, cls = 'btn', data = '') => `<button type="button" class="${cls}" data-act="${act}"${data}>${t}</button>`;
const cell = (path, t, on) => `<a class="cell" href="${esc(path)}"${on ? ' aria-current="true"' : ''}>${t}</a>`;
const cells = (list, name) => `<nav class="cells n${list.length}" aria-label="${name}">${list.join('')}</nav>`;
/** 기운을 고르는 폼. 스크립트가 없으면 고른 것을 주소에 담아 같은 화면을 다시 연다. 고르기만 하고 뽑지는 않는다 */
const pickForm = (id, path, keep, body) => `<form id="${id}" method="get" action="${esc(path)}#${id}">${body}${Object.entries(keep).filter(([, v]) => v).map(([k, v]) => `<input type="hidden" name="${k}" value="${esc(v)}">`).join('')}</form>`;
const pressCells = (act, on, name, field) => cells(ELEMENTS.map((e, i) => `<button name="${field}" value="${e.slug}" class="cell" data-act="${act}" data-id="${i}" aria-pressed="${i === on}">${e.name}<small>${e.thing}</small></button>`), name);

/** 기운을 고르는 칸과 뽑기 버튼. 칸은 고르기만 하고, 버튼을 눌러야 결과로 간다 */
function picker(c, now = null, home = false) {
  const again = now !== null;
  const on = again ? c.picked : c.me;
  const cellOf = (e, i) => (i === now ? `<span class="cell now">${e.name}<small>지금</small></span>`
    : `<button name="pick" value="${e.slug}" class="cell" data-act="element" data-id="${i}" aria-pressed="${i === on}">${e.name}<small>${e.thing}</small></button>`);
  return pickForm('picker', home ? '/' : paths.place(c.placeKey), { p: home && c.placeKey, e: again && ELEMENTS[now].slug }, `${cells(ELEMENTS.map(cellOf), again ? '다른 기운' : '내 기운')}
${on === null ? button('need-element', again ? '바꿀 기운을 먼저 골라 주세요' : '내 기운을 먼저 골라 주세요', 'btn main wait')
    : link(c, paths.place(c.placeKey, on), again ? `${ELEMENTS[on].name} 기운으로 다시 뽑기` : '오늘의 주차권 뽑기', 'btn main')}`);
}
const noElement = (c) => `<p class="ask"><span>기운을 모르겠으면</span>${link(c, paths.birthday(c.placeKey), '생일로 찾기 →', 'more')}</p>`;

const stamp = (big, small) => `<div class="stamp${big.length > 2 ? ' long' : ''}"><strong>${big}</strong>${small ? `<span>${small}</span>` : ''}</div>`;
const gradeStamp = (f) => stamp(f.grade, FEELS[f.grade]);

/** 등급의 뜻. 도장 안에는 짧은 말, 도장 옆에는 까닭까지 적는다 */
export const FEELS = { 대길: '아주 좋아요', 길: '좋아요', 평: '보통이에요', 흉: '아쉬워요', '빈 점괘': '못 정했어요' };
const GATE = { 대길: ['wide', '활짝 열렸어요'], 길: ['open', '열렸어요'], 평: ['open', '스르륵 열렸어요'], 흉: ['half', '겨우 열렸어요'], '빈 점괘': ['shut', '아직 안 열려요'] };
export function meaning(f) {
  return {
    nearest: '제일 가까운 주차장이 뽑혔어요.',
    save: f.minutes > 5 ? `제일 가까운 곳보다 요금이 싸요. 대신 ${f.minutes}분 더 걸어요.` : `제일 가까운 곳보다 요금이 싸고, ${f.minutes > 0 ? `${f.minutes}분만 더 걸으면 돼요` : '걷는 시간도 비슷해요'}.`,
    same: '제일 가까운 곳과 요금이 같아요.',
    more: '제일 가까운 곳보다 요금이 더 들어요.',
    'no-fee': '요금을 모르는 주차장이 있어요.',
    'no-lot': '근처에 등록된 주차장이 없어요.',
    'no-place': '식당 위치를 아직 몰라요.',
  }[f.why];
}
const mean = (f) => `<p class="mean"><b>${f.grade}</b> ${FEELS[f.grade]}. ${meaning(f)}</p>`;
/** "가운데"는 제일 가까운 곳이라는 뜻이라 그렇게 적는다 */
/** 주차장 이름. 붙여 쓴 긴 이름은 '주차장' 앞에서만 줄을 바꾼다 */
const lotText = (t) => esc(t).replace(/(\S{3,}?)((?:공영|유료|노상|지하|전용)*주차장)/g, '$1<wbr>$2');
const lotName = (lot) => lotText(lot.name);
/** 가운뎃점으로 잇는 말. 줄이 바뀌어도 점이 끝이나 처음에 홀로 남지 않는다 */
const dots = (...list) => `<span class="dots"><span>${list.map((x) => `<span>${x}</span>`).join(' ')}</span></span>`;
const dirName = (d) => (DIRECTIONS[d].angle === null ? '제일 가까운 곳' : DIRECTIONS[d].name);

const car = '<svg class="car" viewBox="0 0 92 40" aria-hidden="true"><path fill="#0047ab" d="M4 20c0-4 2-6 6-6h9l9-10c2-2 4-3 7-3h20c3 0 6 1 8 3l9 10h10c5 0 7 3 7 7v9c0 2-1 3-3 3H7c-2 0-3-1-3-3z"/><path fill="#fafaf8" d="M27 14l7-8c1-1 2-1 3-1h8v9zM50 5h6c2 0 3 0 4 1l7 8H50z"/><circle cx="24" cy="32" r="8" fill="#111"/><circle cx="24" cy="32" r="3" fill="#fafaf8"/><circle cx="70" cy="32" r="8" fill="#111"/><circle cx="70" cy="32" r="3" fill="#fafaf8"/></svg>';
/** 주차장 차단기. 도장에 따라 열리는 만큼이 다르다 */
function gate(f) {
  const [how, say] = GATE[f.grade];
  const stripes = Array.from({ length: 11 }, (_, i) => `<rect x="${i * 30}" width="30" height="11" fill="${i % 2 ? '#fff' : '#c43a2b'}"/>`).join('');
  return `<div class="gate ${how}" role="img" aria-label="차단기가 ${say}"><p class="say" aria-hidden="true">차단기가<br><b>${say}</b></p>${car}<i class="post"></i><svg class="arm" viewBox="0 0 330 11" preserveAspectRatio="none" aria-hidden="true">${stripes}<rect width="330" height="11" fill="none" stroke="#111" stroke-width="2"/></svg></div>`;
}

function spotBlock(f, tag = 'h2') {
  const dir = DIRECTIONS[f.direction];
  const big = !f.spot ? '<p class="dir words">오늘은 자리를 못 골랐어요</p>'
    : dir.angle === null ? '<p class="dir words">멀리 갈 것 없이<br>제일 가까운 곳!</p>'
      : `<p class="dir"><span aria-hidden="true">${dir.arrow}</span> ${dir.name}</p>`;
  return `<div class="spot"><${tag} class="label plain">오늘의 자리</${tag}>
${big}
${f.spot ? `<p class="lot">${lotName(f.spot.lot)}</p>` : ''}</div>`;
}
const movedNote = (f) => (f.moved ? '<div class="note"><strong>방향을 옮겼어요</strong><p>그 방향에 주차장이 없어 방향이 제일 가까운 곳으로 옮겼어요.</p></div>' : '');
const twoFacts = (f) => (f.spot ? `<p class="two"><span>걷기 <b>${walk(f.spot.minutes)}</b></span><span>2시간 <b>${won(f.spot.won)}</b></span></p>` : '');
const smallRows = (f) => rows(...(f.spot ? [row('등록된 운영 시간', hoursOn(f.spot.lot, f.date) || '확인 필요')] : []), row('재미로 보는 행운 번호', `${luckyNumbers(f.date).join(', ')}번\u00a0칸`));
const factRows = (f) => rows(
  ...(f.spot ? [
    row('걷는 시간', walk(f.spot.minutes)), row('2시간 요금', won(f.spot.won), true),
    row('등록된 운영 시간', hoursOn(f.spot.lot, f.date) || '확인 필요'),
  ] : []),
  row('재미로 보는 행운 번호', `${luckyNumbers(f.date).join(', ')}번\u00a0칸`),
);
const nearLine = (x) => `<div class="near"><strong>${lotName(x.lot)}</strong><b>${walk(x.minutes)} · ${won(x.won)}</b></div>`;
/** 요금을 모르는 주차장의 전화번호 */
const asks = (f) => (f.why !== 'no-fee' ? '' : [...new Set([f.nearest, f.spot].filter((x) => x.won === null).map((x) => x.lot))]
  .filter((x) => x.phone && !/123-?4567$|0000$/.test(x.phone)) // 자료에 섞인 가짜 번호는 뺀다
  .map((x) => `<p class="sub">${esc(x.name)} 요금 문의: <a href="tel:${esc(x.phone)}">${esc(x.phone)}</a></p>`).join(''));

const AI_SHORT = [[/claude/i, 'Claude', 'claude'], [/gemini/i, 'Gemini', 'gemini'], [/gpt/i, 'GPT', 'gpt'], [/google/i, 'Google AI', 'google'], [/naver.*(brief|overview)/i, '네이버 브리핑', 'naver-briefing'], [/naver/i, '네이버 AI탭', 'naver-tab']];
export const shortAi = (name) => AI_SHORT.find(([re]) => re.test(name))?.[1] || name;
export const aiSlug = (name) => AI_SHORT.find(([re]) => re.test(name))?.[2] || name.toLowerCase().replace(/[^a-z0-9]+/g, '-');

/** 이름 뒤의 이/가 */
const iga = (t) => { const n = t.charCodeAt(t.length - 1) - 0xac00; return t + (n >= 0 && n < 11172 && n % 28 ? '이' : '가'); };

// AI 답에 빨간펜 --------------------------------------------------------
// 검은 글씨는 AI 답 그대로, 굵은 빨간 글씨는 우리가 주차장 자료에서 채운 말이다. 둘을 섞지 않는다.
export const saidOf = (p, ai) => (p.parkingSaid || []).find((x) => x.ai === ai && !x.raw);
/** 그 식당에 채울 주차 정보. free는 걸어서 10분 안에 언제나 무료인 곳이 있을 때만 참 */
export function redFill(p, lots, today) {
  if (p.lat === null) return { free: false, main: '여긴 우리도 위치를 확인하는 중이에요', sub: '식당에 먼저 물어보세요' };
  const x = freeNear(p, lots);
  if (x) return { free: true, main: x.minutes < 1 ? '바로 앞이 무료 주차장!' : `걸어서 ${x.minutes}분, 무료 주차장!`, sub: x.lot.name };
  const near = lotsNear(p, lots, today)[0];
  if (!near) return { free: false, main: '근처에 등록된 주차장이 없어요', sub: '출발 전에 식당에 물어보세요' };
  return { free: false, main: `주차는 걸어서 ${walk(near.minutes)}`, sub: `${near.lot.name}, 2시간\u00a0${won(near.won)}` };
}
/** 답 한 줄. 주차를 말했으면 그 말에 동그라미를 친다 */
function quoteText(q, said) {
  if (!q?.text) return '<span class="none">이름만 나왔어요</span>';
  const t = esc(q.text) + (q.cut ? ' …' : '');
  const hit = said?.quote && t.includes(esc(said.quote)) ? esc(said.quote) : null;
  return hit ? t.replace(hit, `<mark>${hit}</mark>`) : t;
}
/** 주차가 된다고 한 줄에는 빠진 것(어디에, 얼마)을 채운다 */
export const penWords = (fill, said) => (said ? ['주차 된다고 했어요! 그런데 어디에?', `${fill.main}, ${fill.sub}`] : [fill.main, fill.sub]);
const pen = (fill, said) => { const [a, b] = penWords(fill, said).map(lotText); return `<p class="pen"><span class="vh">빨간펜: </span><b>${a}</b> <span class="to">${b}</span></p>`; };
/** 답안지에 몇 줄만 실을 때: 무료 주차장을 빠뜨린 줄부터, 그 안에서는 순위대로 */
export const firstPicks = (picks, lots, n) => [...picks].sort((a, b) => Boolean(freeNear(b, lots)) - Boolean(freeNear(a, lots)) || a.rank - b.rank).slice(0, n);
/** 그 지역에서 상위 10곳을 한 곳이라도 추천한 AI의 답들 */
export function answersOf(live, regionId) {
  const R = live.regions[regionId];
  return R.ais.map((ai) => ({ ai, slug: aiSlug(ai), talks: (R.talks || []).includes(ai), picks: R.places.filter((p) => p.ais.includes(ai)) }))
    .filter((x) => x.picks.length)
    .map((x) => ({ ...x, free: x.picks.filter((p) => freeNear(p, R.lots)).length, said: x.picks.filter((p) => saidOf(p, x.ai)).length }));
}
/** 주소에 적힌 AI의 답. 없으면 무료 주차장을 제일 많이 빠뜨린 답 */
export const pickAnswer = (c) => { const all = answersOf(c.live, c.region.id); return all.find((x) => x.slug === c.ai) || [...all].sort((x, y) => y.free - x.free)[0]; };
/** 첫 화면에 거는 답. 무료 주차장을 세 곳 넘게 빠뜨린 답 가운데 날마다 다음 것 */
export function answerOfDay(live, today) {
  const all = REGIONS.flatMap((region) => answersOf(live, region.id).filter((x) => !x.said && !x.talks).map((x) => ({ ...x, region })));
  const top = [3, 2, 1, 0].map((n) => all.filter((x) => x.free >= n)).find((x) => x.length);
  return top ? top[dayNumber(today) % top.length] : null;
}
/** 답안지 한 장. 문제와 답한 AI를 적고, 추천한 식당마다 답 한 줄과 빨간펜을 붙인다 */
function redSheet(c, { region, ai, picks }, { max = 99, h = 'h2' } = {}) {
  const R = c.live.regions[region.id];
  const list = max < picks.length ? firstPicks(picks, R.lots, max) : picks;
  return `<div class="exam"><div class="ask1"><p><b>질문</b> ${region.name} 맛집 추천해 줘</p><p><b>답</b> ${esc(shortAi(ai))}</p></div>
<ol>${list.map((p) => `<li><${h} class="who"><a href="${esc(paths.place(placeKey(p)))}">${esc(p.short)}</a></${h}>${gen(p)}<blockquote>${quoteText((p.quotes || []).find((q) => q.ai === ai), saidOf(p, ai))}</blockquote>${pen(redFill(p, R.lots, c.today), saidOf(p, ai))}</li>`).join('')}</ol></div>`;
}
const penRule = '<p class="tiny">검은 글씨는 AI 답에서 그 식당을 말한 줄이에요. 꾸밈 기호와 링크만 빼고 말은 그대로 뒀고, 긴 줄은 …로 줄였어요. 빨간 글씨는 우리가 주차장 자료로 채웠어요. 질문에서 주차를 묻지는 않았어요.</p>';
/** AI마다 무료 주차장을 몇 번 빠뜨렸나 */
const missTable = ({ here: H, week }) => `<table class="miss"><caption>${weekText(week)} 주, AI마다 세면</caption><thead><tr><th scope="col">AI</th><th scope="col">추천</th><th scope="col">무료 주차장 있던 집</th><th scope="col">주차를 말함</th></tr></thead><tbody>${H.byAi.map((x) => `<tr><th scope="row">${esc(shortAi(x.ai))}</th><td>${x.picked}번</td><td>${x.free}번</td><td>${x.told}번</td></tr>`).join('')}</tbody><tfoot><tr><th scope="row">모두</th><td>${H.picked}번</td><td>${H.missed + H.told}번</td><td>${H.told}번</td></tr></tfoot></table>`;
/** 첫 화면의 빨간펜 */
function redBlock(c) {
  const a = answerOfDay(c.live, c.today);
  if (!a) return '';
  const H = c.live.found.here;
  return `<section class="redpen" id="redpen">${label('AI 답에 빨간펜')}
<p class="big1">무료 주차장이 있는 집을 <b>${H.missed}번</b> 추천하면서, <span class="nb">그 말은</span> <b class="nb">${H.told ? '거의' : '한 번도'}</b> 안 했어요.</p>
${redSheet(c, a, { max: 2, h: 'h3' })}
${link(c, paths.red(a.region.id, a.slug), `${esc(shortAi(a.ai))} 답 끝까지 보기 →`, 'btn wide')}</section>`;
}

/** 이번 주 AI 답에 이 집이 나왔는지, 주차를 말했는지. 답 한 줄씩 옮기고 빨간펜으로 채운다 */
function aiSays(c, tag = label) {
  const { place: p, region: r, live } = c;
  const all = live.regions[r.id].ais;
  const talked = p.parkingSaid || [];
  const off = all.filter((ai) => !p.ais.includes(ai));
  const fill = redFill(p, c.lots, c.today);
  return `<section class="ais">${tag('AI는 이 집 주차를 말했을까')}
<p>${talked.some((x) => x.raw) ? `이번 주 AI ${all.length}곳 중 ${p.ais.length}곳이 추천했고, 주차를 말한 줄이 있어요. 무슨 말인지는 원문에서 확인해 주세요.` : talked.length ? `이번 주 AI ${all.length}곳 중 ${p.ais.length}곳이 추천했고, ${talked.length}곳만 주차가 된다고 했어요. 어디에 얼마인지는 없었어요.` : p.ais.length ? `이번 주 AI ${all.length}곳 중 ${p.ais.length}곳이 추천했는데, 주차 이야기는 한 번도 없었어요. 그래서 빨간펜으로 채웠어요.` : '이번 주 AI 답에는 이 집이 안 나왔어요. 지난 4주 답으로 순위에 들었어요.'}</p>
<div class="exam one">${p.ais.length ? `<div class="ask1"><p><b>질문</b> ${r.name} 맛집 추천해 줘</p></div><ol>${p.ais.map((ai) => `<li><p class="who"><a href="${esc(paths.red(r.id, aiSlug(ai)))}">${esc(shortAi(ai))}</a></p><blockquote>${quoteText((p.quotes || []).find((q) => q.ai === ai), saidOf(p, ai))}</blockquote></li>`).join('')}</ol>` : ''}${pen(fill)}</div>
<p class="sub">4주 동안은 답 ${p.trials}개 중 ${p.mentions}개에 나왔어요.${off.length && p.ais.length ? ` 이번 주 ${off.map((x) => esc(shortAi(x))).join(', ')} 답에는 없었어요.` : ''} 질문에서 주차를 묻지는 않았어요.</p>
<p class="links">${p.slug ? out(entityUrl(p.slug), `GenRank에서 ${esc(p.short)} 보기 ↗`, 'more') : ''}${out(questionUrl(r.id), 'AI 답 원문 보기 ↗', 'more')}</p></section>`;
}
/** 식당 둘레의 등록 주차장 모두 */
function lotTable(c, date) {
  const near = lotsNear(c.place, c.lots, date);
  if (near.length < 2) return '';
  const top = near.slice(0, 8);
  return `<details class="all"><summary>${esc(c.place.short)} 둘레 주차장 ${near.length}곳${near.length > 8 ? ' 중 가까운 8곳' : ''} 모두 보기</summary><table><thead><tr><th scope="col">주차장</th><th scope="col">방향, 걷기</th><th scope="col">2시간 요금</th></tr></thead><tbody>${top.map((x) => `<tr><th scope="row">${out(mapLink(x.lot), lotName(x.lot), '')}</th><td>${compass(x.angle)} <span class="nb">${walk(x.minutes)}</span></td><td>${won(x.won)}</td></tr>`).join('')}</tbody></table><p class="tiny">직선 700m 안, 10면 이상, ${when(date)}에 여는 곳이에요. 거주자우선 자리는 뺐어요.</p></details>`;
}
const compass = (angle) => ['북쪽', '동쪽', '남쪽', '서쪽'][Math.round(angle / 90) % 4];

/** 가는 날을 캘린더에 담기 */
function calendar(c) {
  const next = addDays(c.today, 1);
  const value = `${next.y}-${two(next.m)}-${two(next.d)}`;
  const now = directionOf(dayPillar(c.today).order, c.me), then = directionOf(dayPillar(next).order, c.me);
  return `<section class="again">${label('가는 날이 오늘이 아니면')}<p>방향은 날마다 바뀌어요. ${ELEMENTS[c.me].name} 기운은 오늘 ${dirName(now)}, 내일은 ${dirName(then)}이에요. 가는 날을 넣으면 그날 아침 9시에 다시 뽑으라고 알려 줘요.</p>
<form class="cal" action="/cal/" method="get"><input type="hidden" name="p" value="${c.placeKey}"><input type="hidden" name="e" value="${ELEMENTS[c.me].slug}"><label for="day">가는 날</label><div><input id="day" type="date" name="d" value="${value}" min="${value}" required><button class="btn">캘린더에 담기</button></div></form></section>`;
}

/** 이번 주 도장판. 뽑은 날마다 도장이 하나씩 찍힌다 */
function stampCard(c) {
  const w = '월화수목금토일'.indexOf(weekdayOf(c.today));
  const days = Array.from({ length: 7 }, (_, i) => addDays(c.today, i - w));
  const of = (d) => c.log.find((x) => x.d === toKey(d));
  const mine = days.map(of).filter(Boolean);
  const saved = mine.reduce((t, x) => t + Math.max(0, x.saved || 0), 0);
  const old = c.log.filter((x) => x.d !== c.todayKey).slice(0, 3);
  return `<section id="stamps">${label('이번 주 도장판')}
<ul class="bays week">${days.map((d, i) => { const x = of(d); return `<li class="${i === w ? 'today' : ''}${x ? ` got${x.g.length > 2 ? ' long' : ''}` : ''}"><b>${weekdayOf(d)}</b><span>${x ? esc(x.g).replace(' ', '<br>') : i === w ? '오늘' : ''}</span></li>`; }).join('')}</ul>
<p class="sub">${mine.length ? `이번 주 ${mine.length}장 뽑았어요.${saved ? ` 표대로 댔다면 ${won(saved)} 아꼈어요.` : ''} 방향은 내일 또 바뀌어요.` : '방향과 행운 번호가 날마다 바뀌어요. 하루 한 장 뽑으면 도장이 찍히고, 이 브라우저에만 남아요.'}</p>
${old.length ? `<ul class="old">${old.map((x) => { const d = parseDate(x.d); return `<li><a href="${esc(paths.gift(x.p, x.e, x.d))}"><span>${d.m}.${two(d.d)}</span><strong>${esc(x.name)}</strong><b>${esc(x.g)}</b></a></li>`; }).join('')}</ul>` : ''}</section>`;
}


/** 지난번 운과 오늘 운을 나란히. 지난번 도장과 아낀 돈은 그날 남긴 기록대로 적고, 오늘 것을 아직 안 뽑았으면 비워 둔다 */
function pair(c, last, now) {
  const d = parseDate(last.d);
  const where = now && now.p !== last.p; // 식당이 다르면 이름을 적어 헷갈리지 않게 한다
  const way = (n) => (DIRECTIONS[n].angle === null ? '<b class="d long">제일 가까운 곳</b>' : `<b class="d"><span aria-hidden="true">${DIRECTIONS[n].arrow}</span> ${DIRECTIONS[n].name}</b>`);
  const box = (cls, name, date, x, order) => `<div class="${cls}"><p class="t"><b>${name}</b> <span class="nb">${date.m}월 ${date.d}일</span></p>${where ? `<p class="where">${esc(x.name)}</p>` : ''}${x ? `${way(directionOf(order, x.e))}<p class="m"><b>${esc(x.g)}</b>${x.saved > 0 ? `${won(x.saved)} 아껴요` : FEELS[x.g] || ''}</p>` : '<b class="d">?</b><p class="m">방향이 새로<br>바뀌었어요</p>'}</div>`;
  const before = last.d === toKey(addDays(c.today, -1)) ? '어제' : '지난번';
  return `<div class="pair">${box('', before, d, last, dayPillar(d).order)}${box(now ? 'now1' : 'now1 none1', '오늘', c.today, now, dayPillar(c.today).order)}</div>`;
}

/** 표 바로 아래의 큰 뽑기 버튼. 스크립트가 없으면 오늘 간지의 기운으로 뽑는다 */
const quick = (path, t, say, data = '') => `<div class="quick"><a class="btn main" href="${esc(path)}"${data}>${t}</a><p class="sub">${say}</p></div>`;

/** 첫 화면의 작은 주차권 */
function miniTicket(c, { place, f, region }, { title, note, acts, more = '', after = '' }) {
  return `<section class="machine" id="slot"><h2 class="slot"><span>${title}</span><i aria-hidden="true"></i></h2>
<div class="paper"><div class="headline"><div><p class="for">${dots(`${region.name} ${esc(place.short)}`, `${ELEMENTS[f.me].name} 기운`)}</p>${!f.spot ? '<p class="dir words">자리를 못 골랐어요</p>' : DIRECTIONS[f.direction].angle === null ? '<p class="dir words">제일 <span class="nb">가까운 곳</span></p>' : `<p class="dir"><span aria-hidden="true">${DIRECTIONS[f.direction].arrow}</span> ${DIRECTIONS[f.direction].name}</p>`}</div>${gradeStamp(f)}</div>
${f.spot ? `<p class="lot">${lotName(f.spot.lot)}</p>` : ''}
${twoFacts(f)}
<p class="bar">${costText(f)}</p>
<p class="sub">${f.moved ? '그 방향에 주차장이 없어 방향이 제일 가까운 곳으로 옮겼어요. ' : ''}${note}</p>
${more}<div class="acts">${acts}</div><p class="srcline"><span>${region.name} AI 추천 ${place.rank}위 · 답 ${place.trials}개 중 ${place.mentions}개</span>${gen(place)}</p></div>${after}</section>`;
}

/** 주차칸 그림: 칸 하나가 AI가 말한 가게 하나, 파란 칸이 주차가 된다고 한 가게 */
function bayMap(found) {
  const W = 20, H = 30, cols = 23;
  const total = found.names;
  const lit = new Set(found.said.map((_, i) => Math.floor(((i + 0.5) * total) / found.said.length)));
  const height = Math.ceil(total / cols) * (H + 5) - 3;
  let lines = '', cars = '';
  for (let i = 0; i < total; i++) {
    const x = (i % cols) * W, y = Math.floor(i / cols) * (H + 5);
    lines += `M${x + 1} ${y + H}V${y + 1}H${x + W + 1}V${y + H}`;
    if (lit.has(i)) cars += `<rect x="${x + 1}" y="${y + 1}" width="${W}" height="${H - 1}" fill="#0047ab"/><text x="${x + 1 + W / 2}" y="${y + 21}" text-anchor="middle" fill="#fff" font-size="15" font-weight="700">P</text>`;
  }
  return `<svg class="lotmap" viewBox="0 0 ${cols * W + 2} ${height}" role="img" aria-label="주차칸 ${total}개 중 ${found.said.length}개만 파란색">${cars}<path d="${lines}" fill="none" stroke="#111" stroke-width="1.2"/></svg>`;
}

const sourceStub = (c, extra = '') => `${extra}<div class="src"><div><p>출처: GenRank.com</p><p>${weekText(c.live.week)} 측정</p><p class="red">실시간 빈자리는 보여주지 않아요.</p>${link(c, paths.method(), '자료와 방법 →', 'orig')}</div>
<div class="right">${out(questionUrl(c.region.id), 'GenRank 원본 보기 ↗', 'orig')}${barcode(c.no)}</div></div>`;

/** 자료를 받는 중이거나 못 받았을 때 화면 맨 위에 뜨는 말. 잠깐 떴다 사라지지 않고, 다음에 할 일을 같이 적는다 */
export function stateNote(kind, week) {
  const [title, text] = {
    slow: ['자료가 늦게 오고 있어요', `아직 받는 중이에요. 지금 보이는 ${weekText(week)} 측정 자료는 그대로 써도 돼요.`],
    failed: ['자료를 못 받았어요', `자료 요청이 실패해서 먼저 받아 둔 ${weekText(week)} 측정 자료를 보여 드려요. 고르기와 뽑기, 길 찾기는 돼요.`],
    kept: ['새 자료를 못 읽었어요', `새 자료 요청이 실패해서 받아 둔 ${weekText(week)} 측정 자료를 보여 드려요. 순위가 GenRank와 다를 수 있어요.`],
    old: ['새 주 자료가 아직 안 왔어요', `${weekText(week)} 측정 자료를 보여 드려요. 순위가 GenRank와 다를 수 있어요.`],
  }[kind] || [];
  if (!title) return '';
  return `<div class="state ${kind}"><p><strong>${title}</strong> ${text}</p>${kind === 'failed' || kind === 'kept' ? '<a class="btn small" href="" data-act="retry">다시 받기</a>' : ''}</div>`;
}
/** 측정한 지 열흘이 넘었으면 새 주 자료가 늦는 것이다 */
const lateWeek = (c) => dayNumber(c.today) - dayNumber(parseDate(c.live.week)) > 10;
const stateOf = (c) => stateNote(c.ui.state || c.state || (lateWeek(c) ? 'old' : ''), c.live.week);

const top = (c) => `<header class="top"><a class="logo" href="/"><span class="p" aria-hidden="true">P</span>오늘의 주차운</a>
<nav aria-label="메뉴"><a class="r" href="${esc(paths.red(c.region.id))}">빨간펜</a><a href="${esc(paths.duel(c.placeKey))}">겨루기</a><a href="${paths.found()}">발견</a><a class="wide" href="${paths.method()}">방법</a></nav></header>
<div id="state" role="status" data-week="${c.live.week}">${stateOf(c)}</div>`;

/** 화면 틀. left는 왼쪽(휴대폰에서는 위), ticket과 stub은 오른쪽 티켓(휴대폰에서는 아래) */
function frame(c, { left, ticket = '', stub, cls = '' }) {
  return `<div class="sheet ${cls}">
${top(c)}
<p class="ticketno only-m">PARKING TICKET&nbsp; NO. ${c.no}</p>
<main class="left" id="main">${left}</main>
<aside class="ticket" aria-label="주차권"><p class="ticketno only-w">PARKING TICKET&nbsp; NO. ${c.no}</p>
<div class="body">${ticket}</div><div class="perf" aria-hidden="true"><i class="notch l"></i><i class="notch r"></i></div><div class="stub">${stub}</div></aside>
</div>`;
}
const h1 = (t) => `<h1 tabindex="-1">${t}</h1>`;

const NAME = '오늘의 주차운';
// 화면 ----------------------------------------------------------------
const screens = {
  home(c) {
    const { region: r, place: p, live } = c;
    const today = c.log.find((x) => x.d === c.todayKey);
    const last = c.log[0];
    const before = c.log.find((x) => x.d !== c.todayKey);
    const again = (x) => { const [id] = x.p.split('-'); const region = regionOf(id); const place = live.regions[id]?.places.find((y) => placeKey(y) === x.p); return place && { region, place }; };
    let slot = '';
    if (today && again(today)) {
      const { region, place } = again(today);
      const f = drawFortune(place, live.regions[region.id].lots, today.e, c.today);
      slot = miniTicket(c, { place, region, f }, { title: '오늘 뽑은 표', note: `${when(c.today)}에 뽑았어요. 내일은 방향이 바뀌어요.`, more: before ? pair(c, before, today) : '', after: c.chosen && c.placeKey !== today.p ? quick(paths.place(c.placeKey, today.e), `${esc(p.short)} 표 뽑기`, '방금 고른 식당으로 다시 뽑아요. 오늘 표는 마지막에 뽑은 것이 남아요.') : '', acts: `${f.spot ? out(mapLink(f.spot.lot), '길 찾기 →', 'btn main') : ''}${link(c, paths.place(today.p, today.e), '표 크게 보기')}${link(c, paths.duel(today.p, today.e), '동승자랑 겨루기')}` });
    } else if (last && again(last) && !c.chosen) {
      const { region, place } = again(last);
      slot = `<section class="machine" id="slot"><h2 class="slot"><span>오늘 표는 아직이에요</span><i aria-hidden="true"></i></h2><div class="paper blank"><p class="for">${region.name} ${esc(place.short)} · ${ELEMENTS[last.e].name} 기운</p>${pair(c, last, null)}<div class="acts one">${link(c, paths.place(last.p, last.e), `지난번 그대로 오늘 표 뽑기`, 'btn main')}</div></div></section>`;
    } else {
      const s = sampleOf(REGIONS.map((x) => live.regions[x.id]), c.today);
      const region = regionOf(s.place.region);
      const q = c.chosen ? p : s.place;
      slot = miniTicket(c, { ...s, region }, {
        title: '오늘의 본보기',
        after: quick(paths.place(placeKey(q), dayPillar(c.today).element), '내 운 바로 뽑기', `${esc(q.short)} 갈 때 쓸 표가 바로 나와요. 기운은 대신 골라 주고, 식당과 기운은 뽑은 뒤에 바꿔요.`, ` data-act="quick" data-p="${esc(placeKey(q))}"`),
        note: s.f.why === 'save' ? `진짜 결과예요. 제일 가까운 곳은 <span class="nb">${won(s.f.nearest.won)}이에요.</span>` : '오늘 나오는 진짜 결과예요.',
        acts: `${out(mapLink(s.f.spot.lot), '길 찾기 →', 'btn')}${button('share-sample', '이 표 보내기', 'btn', ` data-path="${esc(paths.gift(placeKey(s.place), s.f.me, c.todayKey))}" data-text="${esc(`${region.name} ${s.place.short} 갈 때는 ${s.f.spot.lot.name}. ${costText(s.f)}.`)}"`)}`,
      });
    }
    const F = live.found;
    return {
      title: '오늘의 주차운: AI가 맛집은 알려 줬는데, 차는 어디에 대죠?', bare: true, cls: 'home',
      body: `<main id="main"><div class="intro">${h1('AI가 맛집은 알려 줬는데,<br><em class="fill">차는 어디에 대죠?</em>')}
<p class="lead">맛집 근처 주차장을 오늘의 운으로 뽑아 드려요.</p></div>
${slot}
${redBlock(c)}
<div class="steps1" id="draw"><section>${label('어디로 가요?', '01')}${cells([...REGIONS.map((x) => cell(paths.homeRegion(x.id), x.name, x.id === r.id)), cell(paths.regions(), '지역 더 보기')], '지역')}</section>
<section>${label(`${r.name} 맛집 · AI 추천 순위`, '02')}<div class="pickrow"><span class="rank">${p.rank}위</span><strong>${esc(p.short)}<small>AI 답 ${p.trials}개 중 ${p.mentions}개에 나온 집</small></strong>${link(c, paths.pick(r.id), '바꾸기', 'btn small')}</div><p class="srcline end">${gen(p, `GenRank에서 ${esc(p.short)} 보기 ↗`)}</p></section>
<section>${label('내 기운을 고르고 뽑아요', '03')}${picker(c, null, true)}${noElement(c)}</section></div>
${stampCard(c)}
${foundBlock(c, F)}</main>
<footer class="foot">${sourceStub(c, '<p class="fun">뽑기는 재미로, 자리와 요금은 등록된 자료로 정해요.</p>')}</footer>`,
    };
  },

  regions(c) {
    const q = (c.ui.q || '').trim();
    const open = REGIONS.filter((x) => !q || x.name.includes(q) || q.includes(x.name));
    const off = (list) => `<ul class="cells off n${list.length}">${list.map((n) => `<li class="cell">${n}</li>`).join('')}</ul>`;
    const known = [...CHECKING, ...LACKING].some((n) => q && (n.includes(q) || q.includes(n)));
    const others = (tag) => `<div class="${tag}">${label('자료를 확인하는 지역 · 확인 끝나면 열려요')}${off(CHECKING)}${label('주차장 자료가 모자란 지역 · 아직 추천할 만큼 모이지 않았어요')}${off(LACKING)}</div>`;
    return {
      title: `지역 고르기 | ${NAME}`,
      left: `${h1('어느 지역으로 가요?')}
<label for="q">지역 이름</label><input id="q" type="search" data-ui="q" value="${esc(c.ui.q)}" placeholder="예: 청주" autocomplete="off">
${button('locate', c.ui.geo === 'asking' ? '위치를 확인하고 있어요' : '내 위치로 찾기', 'btn wide')}
<p class="tiny">누른 사람에게만 위치를 물어봐요. 위치는 보내지 않아요.</p>
${c.ui.geo === 'denied' ? '<div class="note" role="status"><strong>위치를 몰라도 괜찮아요</strong><p>지역을 직접 골라 주세요.</p></div>' : ''}
<section id="open" aria-live="polite">${label('지금 열린 지역 · 바로 고를 수 있어요')}${open.length ? cells(open.map((x) => cell(paths.homeRegion(x.id), x.name, x.id === c.region.id)), '열린 지역') : `<p class="sub">${known ? '아직 열지 않은 지역이에요. 아래에서 상태를 볼 수 있어요.' : '이 이름의 지역은 아직 없어요. 전주, 대구, 청주부터 열었어요.'}</p>`}</section>
${others('only-m')}`,
      ticket: `<div class="only-w"><p class="h">지역 상태</p><p class="sub">열린 지역부터 골라 주세요.</p></div>${others('only-w')}`,
      stub: sourceStub(c),
    };
  },

  pick(c) {
    const { region: r } = c;
    const q = (c.ui.food || '').trim();
    const list = c.places.filter((x) => !q || x.name.includes(q));
    return {
      title: `${r.name} 맛집, AI 추천 10곳 | ${NAME}`,
      left: `${h1(`${r.name} 맛집, AI 추천 10곳`)}
<label for="food">식당 이름</label><input id="food" type="search" data-ui="food" value="${esc(c.ui.food)}" placeholder="예: ${esc(c.places[0].short)}" autocomplete="off">
<div id="foods" aria-live="polite">${list.length ? `<ol class="foods">${list.map((x) => `<li><a href="${esc(paths.home(placeKey(x)))}"${placeKey(x) === c.placeKey ? ' aria-current="true"' : ''}><span class="rank">${x.rank}위</span><strong>${esc(x.name)}</strong><span aria-hidden="true">›</span></a>${gen(x)}</li>`).join('')}</ol>` : '<p class="sub">추천 10곳 안에는 없는 이름이에요.</p>'}</div>`,
      ticket: `<div class="only-w"><p class="h">${r.name} ${esc(c.place.short)} 주차운</p><p class="sub">식당을 고르면 주차권을 뽑을 수 있어요.</p>${rows(row('지역', r.name), row('식당', `${esc(c.place.short)} · ${gen(c.place, `AI 추천 ${c.place.rank}위 ↗`, 'inline')}`), row('다음', '내 기운 고르기'))}</div>`,
      stub: sourceStub(c),
    };
  },

  birthday(c) {
    const b = readBirthday(c.ui.birthday || '', c.today);
    const ok = b.status === 'ok';
    const e = ok && ELEMENTS[b.element];
    const error = { invalid: '달력에 없는 날이에요. 다시 확인해 주세요.', future: '아직 오지 않은 날이에요. 다시 확인해 주세요.' }[b.status] || (c.ui.pressed && !ok ? '태어난 날을 여덟 자리로 넣어 주세요.' : '');
    const result = ok ? `<div class="mine"><div><p class="sub">당신의 기운</p><p class="el">${e.name}, ${e.thing}</p></div>${stamp(e.name)}</div>` : '';
    return {
      title: `생일로 내 기운 찾기 | ${NAME}`,
      left: `${h1('생일로 내 기운 찾기')}<p class="sub">양력으로 입력해 주세요. 생일은 이 브라우저에만 남고, 어디에도 보내지 않아요.</p>
<p class="sub">태어난 날의 일간으로 봐요. 센 기운이나 태어난 달로 본 기운과는 다를 수 있어요.</p>
<label for="birthday">태어난 날 (양력)</label><input id="birthday" type="text" inputmode="numeric" data-ui="birthday" value="${esc(c.ui.birthday)}" placeholder="1990. 03. 04." autocomplete="bday" maxlength="14" aria-describedby="bmsg"${error ? ' aria-invalid="true"' : ''}>
<div id="bmsg" aria-live="polite">${error ? `<p class="error"><span aria-hidden="true">!</span>${error}</p>` : ''}<div class="only-m">${result}</div></div>
<div id="bgo">${ok ? link(c, paths.place(c.placeKey, b.element), '오늘의 주차권 뽑기', 'btn main') : button('need-birthday', '오늘의 주차권 뽑기', 'btn main')}</div>
<p class="tiny">입력한 날짜는 공유 링크에도 담기지 않아요.</p>`,
      ticket: `<div class="only-w" id="bticket"><p class="h">당신의 기운</p>${ok ? `<p class="sub">생일로 찾은 기운이에요.</p><div class="mine bare"><p class="el">${e.name}, ${e.thing}</p>${stamp(e.name)}</div>${rows(row('다음', '주차권 뽑기'))}` : '<p class="sub">생일을 넣으면 여기에 찍혀요.</p>'}</div>`,
      stub: sourceStub(c),
    };
  },

  place(c) {
    const { region: r, place: p, me } = c;
    const name = `${r.name} ${esc(p.short)}`;
    const near = lotsNear(p, c.lots, c.today)[0];
    const plain = `${r.name} ${p.short}`;
    if (me === null || !c.explicit) {
      return {
        title: `${plain} 주차, 어디에 댈까 | ${NAME}`,
        description: near ? `${plain}에서 제일 가까운 등록 주차장은 ${near.lot.name}, 걸어서 ${walk(near.minutes)}, 2시간 ${won(near.won)}이에요. 오늘의 운으로 한 곳을 뽑아 보세요.` : `${plain}에 갈 때 어디에 댈지 오늘의 운으로 뽑아 보세요.`,
        left: `${h1(`${name} 주차,<br>오늘은 어디에 댈까`)}<p class="sub">${when(c.today)} · ${dayName(c.today)} · ${gen(p, `AI 추천 ${p.rank}위 ↗`, 'inline')}</p>
<section>${label('내 기운을 고르고 뽑아요')}${picker(c)}${noElement(c)}</section>
${near ? `${label('뽑지 않아도 아는 것: 제일 가까운 곳')}${nearLine(near)}<p class="sub under">등록된 운영 시간 ${hoursOn(near.lot, c.today) || '확인 필요'}</p>` : `<div class="note"><strong>빈 점괘</strong><p>${p.lat === null ? '식당 위치를 확인하고 있어요. 식당에 먼저 물어보세요.' : `${name} 근처에 등록된 주차장이 없어요. 식당에 먼저 물어보세요.`}</p></div>`}
${lotTable(c, c.today)}
<div class="only-m">${aiSays(c)}</div>
${link(c, paths.pick(r.id), '식당 바꾸기', 'btn wide')}`,
        ticket: `<div class="only-w">${aiSays(c)}</div>`,
        stub: sourceStub(c),
      };
    }
    const f = drawFortune(p, c.lots, me, c.today);
    const none = !f.spot;
    return {
      title: f.spot ? `${f.grade}! ${plain} 갈 때는 ${f.spot.lot.name} | ${NAME}` : `${plain} 주차, 어디에 댈까 | ${NAME}`, cls: c.animate ? 'printing' : '',
      description: f.spot ? `${ELEMENTS[me].name} 기운으로 뽑은 ${when(c.today)} 주차권이에요. 걸어서 ${walk(f.spot.minutes)}, 2시간 ${won(f.spot.won)}. ${costText(f)}.` : undefined,
      left: `${gate(f)}<div class="headline"><div>${h1(`${name} <span class="nb">주차운</span>`)}<p class="date">${dots(when(c.today), dayName(c.today))}</p><p class="sub">${gen(p, `AI 추천 ${p.rank}위 ↗`, 'inline')} · ${ELEMENTS[me].name} 기운</p></div><div class="only-m">${gradeStamp(f)}</div></div>
<div class="print">${spotBlock(f)}${twoFacts(f)}${movedNote(f)}
<p class="bar">${costText(f)}</p>
${none ? `<p class="sub">${f.why === 'no-place' ? '지점이 여러 곳이거나 이름이 비슷한 가게가 있어 아직 자리를 못 정했어요. 식당에 먼저 물어보세요.' : `${name} 근처 700m 안에 10면이 넘는 등록 주차장이 없어요. 식당에 먼저 물어보세요.`}</p>` : ''}
<div class="acts">${none ? link(c, paths.pick(r.id), '다른 식당 고르기', 'btn main') : out(mapLink(f.spot.lot), '길 찾기 →', 'btn main')}
${none ? '' : link(c, paths.duel(c.placeKey, me), '동승자랑 겨루기')}${button('share-gift', '이 표 보내기')}${none ? '' : button('save-card', '표를 그림으로 저장')}</div>
${mean(f)}<div class="only-m">${none ? '' : smallRows(f)}</div>
${f.backup ? `${label('가 봤더니 꽉 찼으면')}${nearLine(f.backup)}<p class="sub under">${f.why === 'nearest' ? '다음으로 가까운 곳이에요.' : '제일 가까운 곳이에요. 운을 안 믿으면 여기부터 가도 돼요.'} ${out(mapLink(f.backup.lot), '여기로 길 찾기', 'inline')}</p>` : ''}
${asks(f)}</div>
<div class="only-m">${aiSays(c)}</div>
${calendar(c)}
<section>${label('다른 기운으로 다시 뽑기')}${picker(c, me)}</section>${lotTable(c, c.today)}${none ? '' : link(c, paths.pick(r.id), '식당 바꾸기', 'btn wide')}`,
      ticket: `<div class="only-w headline"><div><p class="h">${name}</p><p class="sub">${c.today.m}.${two(c.today.d)} ${weekdayOf(c.today)}요일 · ${ELEMENTS[me].name} 기운</p></div>${gradeStamp(f)}</div>`,
      stub: `<div class="only-w print">${spotBlock(f, 'p')}${factRows(f)}</div><div class="only-w">${aiSays(c, (t) => `<p class="label">${t}</p>`)}</div>${sourceStub(c, '<p class="fun">뽑기는 재미로, 자리와 요금은 등록된 자료로 정해요.</p>')}`,
    };
  },

  duel(c) {
    const { place: p } = c;
    const date = c.date;
    const d = c.shared ? c.dateKey : null;
    const both = c.a !== null && c.b !== null;
    const [a, b] = both ? [c.a, c.b].map((e) => drawFortune(p, c.lots, e, date)) : [null, null];
    const win = both ? duel(a, b) : null;
    const { pa, pb } = c;
    const slug = (i) => ELEMENTS[i]?.slug;
    const fresh = both && pa === c.a && pb === c.b;
    const who = win < 0 ? '운전자' : '동승자';
    const best = both && win !== null ? (win <= 0 ? a : b) : null;
    const lose = best === a ? b : a;
    const gap = best && win ? lose.spot.won - best.spot.won : 0;
    const title2 = !both ? '누구 운으로 댈까?' : win === null ? '못 겨뤄요' : win === 0 ? '비겼어요!' : `${who} 운으로!`;
    const card = (f, name, w) => `<div class="duelcard${w ? ' win' : ''}"><p class="sub">${name}, ${ELEMENTS[f.me].name}</p>${w ? `<span class="badge">${name} 승</span>` : ''}
<div class="in">${gradeStamp(f)}<div><strong>${f.spot ? lotName(f.spot.lot) : '자리 없음'}</strong><p class="cost">${f.spot ? `${walk(f.spot.minutes)} · ${won(f.spot.won)}` : costText(f)}</p></div></div></div>`;
    const cards = both ? `<div class="duels${c.animate ? ' printing' : ''}">${card(a, '운전자', win < 0)}${card(b, '동승자', win > 0)}</div>
<p class="bar">${win === null ? '이 식당에서는 견줄 수 없어요' : win === 0 ? '돈도 걷는 시간도 같아요' : gap ? `${who} 운이 ${won(gap)} 아껴 줬어요` : `${who} 운이 덜 걸어요`}</p>` : '<div class="duels wait2"><p>두 사람 기운을 고르고 버튼을 누르면<br>표 두 장이 한꺼번에 나와요.</p></div>';
    const invited = c.a !== null && c.b === null;
    return {
      title: both && win ? `${p.short} 갈 때는 ${who} 운으로! | ${NAME}` : `${p.short} 갈 때 누구 운으로 댈까 | ${NAME}`,
      description: `운전자와 동승자의 운을 겨뤄서 ${c.region.name} ${p.short} 갈 때 댈 주차장을 정해요. 돈이 덜 드는 쪽이 이겨요.`,
      left: `${h1(`${esc(p.short)} 갈 때는 <span class="nb">${title2}</span>`)}
<p class="sub">${invited ? `운전자는 ${ELEMENTS[c.a].name} 기운을 골랐어요. 동승자 차례예요.` : '진 사람이 커피 사기 어때요? 돈이 덜 드는 쪽이 이기고, 같으면 덜 걷는 쪽이 이겨요.'}</p>
${srcLine(p)}
<div class="only-m" aria-live="polite">${both ? cards : ''}</div>
${pickForm('duelpick', '/duel/', { p: c.placeKey, a: slug(c.a), b: slug(c.b), d, pa: slug(pa), pb: slug(pb) }, `<section>${label('운전자 기운')}${pressCells('duel-a', pa, '운전자 기운', 'pa')}</section>
<section>${label('동승자 기운')}${pressCells('duel-b', pb, '동승자 기운', 'pb')}</section>
${pa === null || pb === null ? button('need-duel', pa === null ? '운전자 기운을 골라 주세요' : '동승자 기운을 골라 주세요', 'btn main wait') : fresh ? '' : link(c, paths.duel(c.placeKey, pa, pb, d), both ? '바꿔서 다시 겨루기' : '표 두 장 한꺼번에 뽑기', 'btn main')}
${pa !== null && pb === null ? button('share-invite', '동승자에게 보내서 고르게 하기', 'btn wide') : ''}`)}
<div class="acts one">${best ? `${out(mapLink(best.spot.lot), win === 0 ? '운전자 자리로 길 찾기' : '이긴 자리로 길 찾기', 'btn main')}${button('share-duel', '결과 보내기')}` : ''}${link(c, paths.pick(c.region.id), '식당 바꾸기')}</div>`,
      ticket: `<div class="only-w"><p class="h">겨루기</p><p class="sub">${when(date)} · ${dayName(date)}</p>${cards}</div>`,
      stub: sourceStub(c),
    };
  },

  gift(c) {
    const { region: r, place: p } = c;
    const f = drawFortune(p, c.lots, c.me, c.date);
    const name = `${r.name} ${esc(p.short)}`;
    const old = c.dateKey !== c.todayKey;
    return {
      title: f.spot ? `${f.grade}! ${r.name} ${p.short} 갈 때는 ${f.spot.lot.name} | ${NAME}` : `받은 주차권 | ${NAME}`,
      description: `${when(c.date)}, ${ELEMENTS[c.me].name} 기운으로 뽑은 주차권이에요. ${costText(f)}. 내 표도 뽑아 보세요.`,
      left: `${h1(`${esc(p.short)} 갈 때 쓸 <span class="nb">주차권을 받았어요</span>`)}
<div class="card giftcard"><div class="headline"><div><p class="sub">${dots(when(c.date), dayName(c.date))}</p><p><b>${dots(name, `${ELEMENTS[c.me].name} 기운`)}</b></p></div><div class="only-m">${gradeStamp(f)}</div></div>
${mean(f)}
${old ? `<p class="note">${when(c.date)}에 뽑은 표예요. 오늘은 방향이 달라요.</p>` : ''}${spotBlock(f)}${movedNote(f)}<div class="only-m">${f.spot ? factRows(f) : ''}</div><p class="bar">${costText(f)}</p></div>
<div class="acts one">${f.spot ? out(mapLink(f.spot.lot), '이 자리로 길 찾기', 'btn main') : ''}${link(c, paths.place(c.placeKey), '나도 뽑아 보기')}${link(c, paths.duel(c.placeKey, c.me), '이 사람이랑 겨루기')}</div>
${srcLine(p)}
<p class="tiny">보낸 사람의 생일은 담겨 있지 않아요.</p>`,
      ticket: `<div class="only-w"><div class="headline"><div><p class="h">${name}</p><p class="sub">${c.date.m}.${two(c.date.d)} ${weekdayOf(c.date)}요일 · ${ELEMENTS[c.me].name} 기운</p></div>${gradeStamp(f)}</div>${factRows(f)}</div>`,
      stub: sourceStub(c),
    };
  },

  region(c) {
    const { region: r, live } = c;
    const R = live.regions[r.id];
    const n = c.places.filter((p) => p.parkingSaid?.length).length;
    const line = (p) => {
      const x = lotsNear(p, c.lots, c.today)[0];
      const none = p.lat === null ? '위치 확인 중' : '등록된 곳 없음';
      return `<tr><th scope="row"><a href="${esc(paths.place(placeKey(p)))}">${p.rank}위 ${esc(p.short)}</a>${gen(p)}</th><td>${x ? lotName(x.lot) : none}</td><td>${x ? `<span class="nb">${walk(x.minutes)}</span><i> · </i><span class="nb">${won(x.won)}</span>` : '-'}</td></tr>`;
    };
    return {
      title: `${r.name} 맛집 주차, 차는 어디에 댈까 | ${NAME}`,
      description: `AI가 추천한 ${r.name} 맛집 10곳에서 제일 가까운 등록 주차장과 걷는 시간, 2시간 요금을 모았어요.`,
      left: `${h1(`${r.name} 맛집, 차는 어디에 댈까`)}
<div class="fact"><p>${weekText(live.week)} 주 · AI 답 ${R.answers}개 · 가게 이름 ${R.names}개</p><strong>추천 10곳 중 AI가 주차를 말한 곳은 ${n}곳</strong></div>
<table><thead><tr><th scope="col">식당</th><th scope="col">가까운 주차장</th><th scope="col">걷기 · 2시간 요금</th></tr></thead><tbody>${c.places.map(line).join('')}</tbody></table>
<div class="only-m">${link(c, paths.homeRegion(r.id), '주차권 뽑으러 가기', 'btn main')}</div><p class="tiny">${when(c.today)}에 여는 등록 주차장이에요. 식당 이름을 누르면 둘레 주차장을 모두 볼 수 있고, GenRank를 누르면 그 식당의 순위 자료로 가요.</p>`,
      ticket: `<div class="only-w"><p class="h">${r.name} 요약</p>${rows(row('AI 답', `${R.answers}개`), row('가게 이름', `${R.names}개`), row('추천 10곳 중 주차를 말한 곳', `${n}곳`))}${link(c, paths.homeRegion(r.id), '주차권 뽑으러 가기', 'btn main')}</div>`,
      stub: sourceStub(c),
    };
  },

  red(c) {
    const { region: r, live } = c;
    const all = answersOf(live, r.id);
    const a = all.find((x) => x.slug === pickAnswer(c).slug);
    const name = shortAi(a.ai);
    const H = live.found.here;
    const quiet = !a.said && !a.talks;
    const sum = a.free ? `${a.picks.length}곳 중 ${a.free}곳, 10분 안에 무료 주차장` : `${a.picks.length}곳에 가까운 주차장을 채웠어요`;
    const text = a.free && quiet ? `${iga(name)} 추천한 ${r.name} 맛집 ${a.picks.length}곳 중 ${a.free}곳은 걸어서 10분 안에 무료 주차장이 있는데, 그 말이 없어서 빨간펜으로 채웠어요.` : `${iga(name)} 추천한 ${r.name} 맛집에 빨간펜으로 주차장을 채웠어요.`;
    return {
      title: `${name}의 ${r.name} 맛집 답에 빨간펜 | ${NAME}`,
      description: `AI가 추천한 ${r.name} 맛집 답에 빠진 주차 정보를 빨간펜으로 채웠어요. ${a.free ? `추천한 ${a.picks.length}곳 중 ${a.free}곳은 걸어서 10분 안에 무료 주차장이 있어요.` : `${sum}.`}`,
      left: `${h1(`${esc(name)}의 ${r.name} 맛집 답,<br><em class="fill">${quiet ? '주차가 빠졌어요!' : '주차를 채워 봤어요'}</em>`)}
<div class="pickai">${cells(REGIONS.map((x) => cell(paths.red(x.id, a.slug), x.name, x.id === r.id)), '지역')}
${cells(all.map((x) => cell(paths.red(r.id, x.slug), `${esc(shortAi(x.ai))}`, x === a)), '답한 AI')}</div>
${redSheet(c, { ...a, region: r })}
<p class="bar">${sum}</p>
${a.talks ? `<p class="sub talk">${a.said ? '이 답은 한 곳이 주차가 된다고 했어요. 동그라미 친 곳이에요.' : live.found.week === live.week ? '이 답에도 주차라는 말은 있어요. 확인해 보라는 말이거나 다른 가게 이야기라 여기에는 안 나와요.' : '이 답에는 주차라는 말이 있어요. 무슨 말인지는 원문에서 확인해 주세요.'} ${out(questionUrl(r.id), '답 원문 ↗', 'inline')}</p>` : ''}
<div class="acts">${button('share-red', '빨간펜 보내기', 'btn main', ` data-text="${esc(text)}" data-path="${esc(paths.red(r.id, a.slug))}"`)}${button('save-red', '그림으로 저장')}${link(c, paths.homeRegion(r.id), '주차권 뽑기')}</div>
${penRule}<div class="only-m">${missTable(live.found)}<p class="links">${link(c, paths.found(), '어떻게 셌는지 보기 →', 'more')}${out(questionUrl(r.id), `${r.name} 답 원문 ↗`, 'more')}</p></div>`,
      ticket: `<div class="only-w"><p class="h">무료 주차장, ${H.missed}번 빠졌어요</p><p class="sub">전주·대구·청주 상위 맛집을 AI들이 ${H.picked}번 추천했고, 그중 ${H.missed}번은 걸어서 10분 안에 무료 주차장이 있는 집이었어요.</p>${missTable(live.found)}<p class="links">${link(c, paths.found(), '어떻게 셌는지 보기 →', 'more')}${out(questionUrl(r.id), `${r.name} 답 원문 ↗`, 'more')}</p></div>`,
      stub: sourceStub(c),
    };
  },

  found(c) {
    const { here: H, korea: K, week } = c.live.found;
    const pct = ((K.said / K.names) * 100).toFixed(1);
    const of = (x) => c.live.regions[x.region]?.places.find((p) => p.short === x.name || p.name === x.name);
    const zero = K.byRegion.filter((x) => !x.said).length;
    const lines = (list) => list.map((x) => `<tr><th scope="row">${out(questionUrl(x.slug), `${esc(x.name)} ↗`, '')}</th><td>${count(x.names)}곳</td><td>${x.said}곳</td></tr>`).join('');
    return {
      title: `AI가 추천한 맛집 ${H.located}곳 중 ${H.free}곳은 10분 안에 무료 주차장이 있어요 | ${NAME}`,
      description: `전주·대구·청주 맛집을 추천한 AI 답 ${H.answers}개는 그 무료 주차장을 한 번도 말하지 않았어요. 전국 ${K.regions}개 지역 답 ${K.answers}개도 세어 봤어요.`,
      left: `${h1('AI가 말해 주지 않은 <span class="nb">무료 주차장</span>')}
<p class="big1"><b class="nb">${H.located}곳 중 ${H.free}곳</b>은 걸어서 10분 안에 무료 주차장이 있어요.</p>
<p>전주·대구·청주에서 AI가 추천한 맛집 30곳 가운데 위치를 확인한 ${H.located}곳을 등록된 주차장과 맞춰 봤어요. 그 맛집을 추천한 AI 답 ${H.answers}개 중 이 무료 주차장을 말한 답은 0개였어요.</p>
${bayMap(H)}
<p class="sub">칸 하나가 AI가 말한 가게 하나예요. ${H.names}곳 중 주차가 된다고 한 파란 칸은 ${H.said.length}곳이에요.</p>
<div class="only-m">${label(`무료 주차장이 있던 ${H.free}곳`)}${freeRows(c, H.freeList)}</div>
${label('주차가 된다고 한 두 곳은 이렇게 말했어요')}<ul class="quotes">${H.said.map((x) => `<li><b>${regionOf(x.region).name} ${esc(x.name)}</b><q>${esc(x.quote)}</q><span>${esc(shortAi(x.ai))} · ${out(questionUrl(x.region), '답 원문 ↗', 'inline')}${of(x) ? ` · ${gen(of(x), 'GenRank에서 이 집 보기 ↗', 'inline')}` : ''}</span></li>`).join('')}</ul>
${label('AI마다 무료 주차장을 몇 번 빠뜨렸나')}${missTable(c.live.found)}
<p class="sub">무료 주차장이 있는 집을 AI들이 모두 ${H.missed}번 추천했어요. ${link(c, paths.red(c.region.id), 'AI 답에 빨간펜으로 채운 것 보기 →', 'inline')}</p>
${label(`전국 ${K.regions}개 지역으로 넓혀 보면`)}
<div class="three"><div><b>${count(K.names)}곳</b><span>AI 답 ${K.answers}개에 나온 가게</span></div><div><b>${K.said}곳</b><span>주차가 된다고 한 가게 (${pct}%)</span></div><div><b>${K.won.length}곳</b><span>요금을 원으로 말한 가게</span></div></div>
<p>요금까지 말한 ${only(K.won.length)}은 ${K.won.map((x) => `${esc(x.regionName)} ${esc(x.name)}의 ${esc(x.what)}(${out(questionUrl(x.region), `${esc(x.regionName)} 답 원문 ↗`, 'inline')})`).join(', ')}이에요. 한 곳도 주차를 말하지 않은 지역은 ${zero}곳이에요.</p>
<details class="all"><summary>지역별로 보기 (GenRank 질문 ${K.regions}개)</summary><table><thead><tr><th scope="col">지역</th><th scope="col">가게 이름</th><th scope="col">주차 된다고 함</th></tr></thead><tbody>${lines(K.byRegion)}</tbody></table></details>
${label('어떻게 셌나요')}
<ul class="how"><li>${weekText(week)} 주에 GenRank.com이 받은 “지역 이름 + 맛집 추천해 줘” 답을 API로 받아서 우리가 직접 셌어요. GenRank의 발표는 아니에요.</li><li>질문에서 주차를 묻지는 않았어요. 묻지 않으면 거의 말해 주지 않는다는 뜻이에요.</li><li>“주차”나 “발렛”이 나온 ${K.lines}줄을 하나씩 읽었어요. “주차 정보가 안내돼 있어요”처럼 흐린 말도 된다고 한 것으로 셌고, “확인해 보세요”나 “불편해요”는 뺐어요.</li><li>무료 주차장은 전국주차장정보표준데이터에 무료로 등록된 10면 이상이에요. 걷는 시간은 직선거리로 어림했고, 평일, 토요일, 공휴일 모두 여는 곳만 셌어요.</li></ul>
<div class="only-m">${link(c, paths.home(), '내 주차권 뽑으러 가기', 'btn main')}</div>`,
      ticket: `<div class="only-w"><p class="h">무료 주차장이 있던 ${H.free}곳</p><p class="sub">걸어서 10분 안, 가까운 순서로 한 곳씩</p>${freeRows(c, H.freeList)}${link(c, paths.home(), '내 주차권 뽑으러 가기', 'btn main')}</div>`,
      stub: sourceStub(c),
    };
  },

  method(c) {
    const H = c.live.found.here;
    const item = (n, t, d) => `<li><span class="num" aria-hidden="true">${n}</span><div><h2>${t}</h2><p class="sub">${d}</p></div></li>`;
    const src = `<ul class="srcs"><li>출처: GenRank.com <small>AI 답, 가게 이름, 순위, 언급 수</small></li><li>소상공인시장진흥공단 상가(상권)정보 <small>식당 위치</small></li><li>전국주차장정보표준데이터 <small>주차장 위치, 면수, 요일과 시간, 요금</small></li></ul>`;
    return {
      title: `자료와 방법 | ${NAME}`,
      description: '맛집 순서는 GenRank.com에서, 자리와 요금은 전국주차장정보표준데이터에서 가져와요. 방향을 정하는 재미용 규칙과 대길, 길, 평, 흉을 찍는 기준을 적었어요.',
      left: `${h1('이렇게 뽑아요')}<ol class="steps">
${item(1, '맛집은 AI가 추천한 순서로', `GenRank.com이 매주 AI들에게 묻는 “전주 맛집 추천해 줘” 같은 질문의 순위를 그대로 써요. 지금은 ${weekText(c.live.week)} 주 자료예요. 새 주가 나오면 저절로 받아 오고, 새로 들어온 식당은 위치를 확인할 때까지 빈 점괘로 둬요.`)}
${item(2, '방향은 재미로, 날마다 바뀌게', '오늘의 간지가 60갑자 중 몇 번째인지와 내 기운으로 동, 남, 서, 북, 제일 가까운 곳 중 하나를 정해요. 같은 날 다섯 기운은 서로 다른 방향을 받아요. 행운 번호도 재미로 보는 숫자이고, 그 칸이 비어 있다는 뜻은 아니에요. 전통 택일법은 아니에요.')}
${item(3, '도장은 실제 자료로', `제일 가까운 주차장과 견주어 도장을 찍어요.</p><dl class="grades">${[['대길', '요금이 더 싸고, 더 걸어도 5분까지예요.'], ['길', '제일 가까운 주차장이거나, 요금은 싸지만 5분 넘게 더 걸어요.'], ['평', '요금이 같아요.'], ['흉', '요금이 더 들어요.'], ['빈 점괘', '주차장이나 요금, 식당 위치를 몰라요.']].map(([g, t]) => `<div><dt>${g}</dt><dd><b>${FEELS[g]}.</b> ${t}</dd></div>`).join('')}</dl><p class="sub">`)}
${item(4, '모르는 것', '실시간 빈자리는 자료에 없어요. 그래서 꽉 찼을 때 갈 다음 주차장을 같이 보여 줘요. 걷는 시간은 직선거리로 어림한 값이에요. 요금과 시간은 등록된 값이라 현장과 다를 수 있어요. 설날과 추석처럼 날짜가 바뀌는 공휴일은 알아채지 못해요.')}</ol>
<div class="card only-m"><h2>출처</h2>${src}${out(questionUrl(c.region.id), 'GenRank 원본 보기 ↗', 'more')}</div>
<p class="links">${link(c, paths.found(), `AI 답 ${H.answers}개를 센 방법 →`, 'more')}${out(METHOD_URL, 'GenRank가 재는 방법 ↗', 'more')}${link(c, paths.help(), '안 될 때 보이는 말 →', 'more')}</p>`,
      ticket: `<div class="only-w"><p class="h">출처</p><p class="sub">${weekText(c.live.week)} 측정 · 매주 새로 바뀌어요.</p>${src}${REGIONS.map((r) => out(questionUrl(r.id), `${r.name} 맛집 원본 보기 ↗`, 'btn wide')).join('')}</div>`,
      stub: sourceStub(c),
    };
  },

  help(c) {
    const box = (t, h, d, b = '') => `<section>${label(t)}<div class="card"><h3>${h}</h3><p class="sub">${d}</p>${b}</div></section>`;
    const rest = (cls) => `<div class="${cls}">${box('꽉 찼을 때', '가 봤더니 꽉 찼으면', '표마다 다음으로 갈 주차장이 하나 더 적혀 있어요.')}
${box('위치를 거절했을 때', '위치를 몰라도 괜찮아요', '지역을 직접 골라 주세요.', link(c, paths.regions(), '지역 고르기'))}
<section>${label('자료 요청이 느리거나 실패했을 때')}<p class="sub">화면 맨 위에 이렇게 떠요. 자료를 받으면 저절로 사라져요.</p>${['slow', 'failed', 'kept', 'old'].map((k) => stateNote(k, c.live.week).replace(/<a class="btn small"[^>]*>(.*?)<\/a>/, '<span class="btn small">$1</span>')).join('')}</section>
${box('화면을 못 만들었을 때', '화면을 못 만들었어요', '다시 열기 버튼과 카카오맵에서 주차장을 찾는 버튼이 나와요.')}</div>`;
    return {
      title: `안 될 때 보이는 말 | ${NAME}`,
      description: '가 봤더니 꽉 찼을 때, 근처에 등록된 주차장이 없을 때, 자료를 못 받았을 때 무엇을 하면 되는지 모았어요.',
      left: `${h1('안 될 때 보이는 말')}<p class="sub">막혀도 다음에 할 일이 보이게 해요.</p>
${box('근처에 주차장이 없을 때', '빈 점괘', '청주 백송식당 근처에 등록된 주차장이 없어요. 식당에 먼저 물어보세요.', link(c, paths.pick('cheongju'), '다른 식당 고르기'))}
${box('요금을 모를 때', '빈 점괘', '요금을 몰라서 좋은지 나쁜지 정하지 못했어요. 자리와 걷는 시간은 보여 드려요.')}
${box('그 방향에 없을 때', '방향을 옮겼어요', '그 방향에 주차장이 없어 방향이 제일 가까운 곳으로 옮겼어요.')}${rest('only-m')}`,
      ticket: `<div class="only-w"><p class="h">나머지 상태</p></div>${rest('only-w')}`,
      stub: sourceStub(c),
    };
  },

  missing: (c) => ({
    title: `없는 화면이에요 | ${NAME}`,
    left: `${h1('없는 화면이에요')}<p class="sub">주소가 바뀌었거나, 이번 주 추천 10곳에서 빠진 식당일 수 있어요.</p>${link(c, paths.home(), '처음으로', 'btn main')}`,
  }),
};

/** 순위에서 빠진 식당은 화면이 없으므로 링크 없이 적는다 */
const freeRows = (c, list) => `<ul class="free">${list.map((x) => { const on = c.live.regions[x.p.split('-')[0]]?.places.find((p) => placeKey(p) === x.p); const t = `<strong>${esc(x.name)}</strong><span>${lotText(x.lot)}</span><b>${walk(x.minutes)}</b>`; return `<li>${on ? `<a href="${esc(paths.place(x.p))}">${t}</a>` : `<div>${t}</div>`}${gen(on)}</li>`; }).join('')}</ul>`;
/** 첫 화면에 보이는 발견 */
function foundBlock(c, { here: H, korea: K, week }) {
  return `<section class="found" id="found">${label('AI가 말해 주지 않은 것')}
<p class="big1">AI가 고른 맛집 <b class="nb">${H.located}곳 중 ${H.free}곳</b>은 걸어서 10분 안에 무료 주차장이 있어요. <span class="nb">AI 답 ${H.answers}개는</span> 한 번도 말하지 않았어요.</p>
${bayMap(H)}
<p class="sub">칸 하나가 AI가 말한 가게 하나예요. ${H.names}곳 중 주차가 된다고 한 파란 칸은 ${H.said.length}곳뿐이에요. 전국 ${K.regions}개 지역으로 넓혀도 ${count(K.names)}곳 중 ${K.said}곳이고, 요금을 원으로 말한 곳은 ${only(K.won.length)}이었어요.</p>
<p class="tiny">${weekText(week)} 주 GenRank.com 답을 우리가 직접 셌어요. 질문에서 주차를 묻지는 않았어요.</p>
<p class="links">${link(c, paths.found(), '어떻게 셌는지 보기 →', 'more')}${REGIONS.map((r) => out(questionUrl(r.id), `${r.name} 답 원문 ↗`, 'more')).join('')}</p></section>`;
}

const NUMBERS = { home: 1, regions: 2, pick: 3, birthday: 4, place: 5, duel: 6, gift: 7, help: 8, region: 9, method: 10, found: 11, red: 12 };
export const ticketNo = (today, screen) => `${today.y}-${two(today.m)}${two(today.d)}-${two(NUMBERS[screen] || 0)}`;

/** 화면 하나를 만든다. { title, description, html } */
/** 화살표와 말줄임표가 다음 줄에 홀로 떨어지지 않게 */
const tight = (html) => html.replace(/ (?=[→↗…](?:<|$))/g, '\u00a0');
export function render(screen, ctx) {
  const c = { ui: {}, log: [], ...ctx, no: ticketNo(ctx.today, screen) };
  const s = screens[screen](c);
  return {
    title: s.title,
    description: s.description || 'AI가 추천한 맛집에 갈 때 차를 어디에 댈지, 실제 주차장 자료와 오늘의 운으로 한 곳을 뽑아 주는 주차권이에요.',
    html: tight(s.bare ? `<div class="sheet ${s.cls}">${top(c)}${s.body}</div>` : frame(c, { stub: sourceStub(c), ...s })),
  };
}
