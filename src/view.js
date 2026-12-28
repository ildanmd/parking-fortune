// 화면을 HTML 글자로 만든다. 빌드할 때와 브라우저에서 같은 코드를 쓴다.
import { ELEMENTS, DIRECTIONS, dayPillar, luckyNumbers, directionOf, weekdayOf, readBirthday } from './luck.js';
import { drawFortune, duel, lotsNear } from './parking.js';
import { REGIONS, CHECKING, LACKING, MEASURED, TOTAL, regionOf } from './regions.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const two = (n) => String(n).padStart(2, '0');
const won = (n) => (n === null ? '확인 필요' : n === 0 ? '무료' : n.toLocaleString('ko-KR') + '원');
const walk = (n) => (n < 1 ? '바로 앞' : `약 ${n}분`);
const when = (d) => `${d.m}월 ${d.d}일 ${weekdayOf(d)}요일`;
const dayName = (d) => `${ELEMENTS[dayPillar(d).element].name}의 날`;
/** 받침에 맞는 조사 */
const josa = (word, yes, no) => {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  return code >= 0 && code < 11172 && code % 28 ? yes : no;
};

export const placeKey = (p) => `${p.region}-${p.id}`;
export const paths = {
  home: () => '/',
  regions: () => '/regions/',
  pick: (r) => `/pick/?r=${r}`,
  birthday: (p) => `/birthday/?p=${p}`,
  place: (p, e) => `/p/${p}/` + (e === undefined || e === null ? '' : `?e=${ELEMENTS[e].slug}`),
  duel: (p, a, b, d) => `/duel/?p=${p}` + (a !== null && a !== undefined ? `&a=${ELEMENTS[a].slug}` : '') + (b !== null && b !== undefined ? `&b=${ELEMENTS[b].slug}` : '') + (d ? `&d=${d}` : ''),
  gift: (p, e, d) => `/g/?p=${p}&e=${ELEMENTS[e].slug}&d=${d}`,
  region: (r) => `/r/${r}/`,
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
  let x = 0, out = '', h = 7;
  for (let i = 0; i < 26; i++) {
    h = (h * 31 + seed.charCodeAt(i % seed.length)) % 997;
    const w = 1 + (h % 3);
    out += `<rect x="${x}" width="${w}" height="38"/>`;
    x += w + 1 + ((h >> 3) % 2);
  }
  return `<svg class="bars" viewBox="0 0 ${x - 1} 38" preserveAspectRatio="none" aria-hidden="true">${out}</svg>`;
}

const label = (t, no) => `<h2 class="label">${no ? `<span class="no">${no}</span> ` : ''}${t}</h2>`;
const row = (k, v, big) => `<div class="row"><dt>${k}</dt><dd${big ? ' class="big"' : ''}>${v}</dd></div>`;
const rows = (...r) => `<dl class="rows">${r.join('')}</dl>`;
const link = (c, path, t, cls = 'btn') => `<a class="${cls}" href="${c.href(path)}">${t}</a>`;
const out = (url, t, cls = 'btn') => `<a class="${cls}" href="${esc(url)}" target="_blank" rel="noopener">${t}</a>`;
const button = (act, t, cls = 'btn') => `<button type="button" class="${cls}" data-act="${act}">${t}</button>`;
const cell = (c, path, t, on) => `<a class="cell" href="${c.href(path)}"${on ? ' aria-current="true"' : ''}>${t}</a>`;
const cells = (list, name) => `<nav class="cells n${list.length}" aria-label="${name}">${list.join('')}</nav>`;
/** 기운을 고르는 칸과 뽑기 버튼. 칸은 고르기만 하고, 버튼을 눌러야 결과로 간다 */
function picker(c, now = null) {
  const on = now === null ? c.me : c.ui.element ?? null;
  const again = now !== null;
  const cellOf = (e, i) => (i === now ? `<span class="cell now">${e.name}<small>지금</small></span>`
    : `<button type="button" class="cell" data-act="element" data-id="${i}" aria-pressed="${i === on}">${e.name}</button>`);
  return `<div id="picker">${cells(ELEMENTS.map(cellOf), again ? '다른 기운' : '내 기운')}
${on === null ? button('need-element', again ? '바꿀 기운을 먼저 골라 주세요' : '내 기운을 먼저 골라 주세요', 'btn main wait')
    : link(c, paths.place(c.placeKey, on), again ? `${ELEMENTS[on].name} 기운으로 다시 뽑기` : '오늘의 주차운 뽑기', 'btn main')}</div>`;
}
const elementCells = (c, on, path, name) => cells(ELEMENTS.map((e, i) => cell(c, path(i), e.name, i === on)), name);

const stamp = (big, small) => `<div class="stamp${big.length > 2 ? ' long' : ''}"><strong>${big}</strong>${small ? `<span>${small}</span>` : ''}</div>`;
const gradeStamp = (f) => stamp(f.grade, FEELS[f.grade]);

/** 등급의 뜻. 도장 안에는 짧은 말, 도장 옆에는 까닭까지 적는다 */
export const FEELS = { 대길: '아주 좋아요', 길: '좋아요', 평: '보통이에요', 흉: '아쉬워요', '빈 점괘': '못 정했어요' };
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
const dirName = (d) => (DIRECTIONS[d].angle === null ? '제일 가까운 곳' : DIRECTIONS[d].name);

function spotBlock(f, tag = 'h2') {
  const dir = DIRECTIONS[f.direction];
  const big = !f.spot ? '<p class="dir words">오늘은 자리를 못 골랐어요</p>'
    : dir.angle === null ? '<p class="dir words">멀리 갈 것 없이<br>제일 가까운 곳!</p>'
      : `<p class="dir"><span aria-hidden="true">${dir.arrow}</span> ${dir.name}</p>`;
  return `<div class="spot"><${tag} class="label plain">오늘의 자리</${tag}>
${big}
${f.spot ? `<p class="lot">${esc(f.spot.lot.name)}</p>` : ''}</div>`;
}
const movedNote = (f) => (f.moved ? '<div class="note"><strong>방향을 옮겼어요</strong><p>그 방향에 주차장이 없어 방향이 제일 가까운 곳으로 옮겼어요.</p></div>' : '');
const factRows = (f) => rows(
  ...(f.spot ? [row('걷는 시간', walk(f.spot.minutes)), row('2시간 요금', won(f.spot.won), true)] : []),
  row('재미로 보는 행운 번호', `${luckyNumbers(f.date).join(', ')}번 칸`),
);
/** 요금을 모르는 주차장의 전화번호 */
const asks = (f) => (f.why !== 'no-fee' ? '' : [...new Set([f.nearest, f.spot].filter((x) => x.won === null).map((x) => x.lot))]
  .filter((x) => x.phone && !/123-?4567$|0000$/.test(x.phone)) // 자료에 섞인 가짜 번호는 뺀다
  .map((x) => `<p class="sub">${esc(x.name)} 요금 문의: <a href="tel:${esc(x.phone)}">${esc(x.phone)}</a></p>`).join(''));
const aiLine = (p) => p.aiParking || '이번 주 AI 답 6개에 이 집의 주차 이야기는 없었어요.';

const sourceStub = (c, extra = '') => `${extra}<div class="src"><div><p>출처: GenRank.com</p><p>${MEASURED} 측정</p><p class="red">실시간 빈자리는 보여주지 않아요.</p></div>
<div class="right">${out(c.region.source, 'GenRank 원본 보기 ↗', 'orig')}${barcode(c.no)}</div></div>`;

/** 화면 틀. left는 왼쪽(휴대폰에서는 위), ticket과 stub은 오른쪽 티켓(휴대폰에서는 아래) */
function frame(c, { left, ticket = '', stub, cls = '' }) {
  return `<div class="sheet ${cls}">
<header class="top"><a class="logo" href="${c.href(paths.home())}"><span class="p" aria-hidden="true">P</span>오늘의 주차운</a>
<nav aria-label="메뉴"><a href="${c.href(paths.duel(c.placeKey, c.me))}">겨루기</a><a href="${c.href(paths.method())}">자료와 방법</a></nav></header>
<p class="ticketno only-m">PARKING TICKET&nbsp; NO. ${c.no}</p>
<main class="left" id="main">${left}</main>
<aside class="ticket" aria-label="주차권"><p class="ticketno only-w">PARKING TICKET&nbsp; NO. ${c.no}</p>
<div class="body">${ticket}</div><div class="perf" aria-hidden="true"><i class="notch l"></i><i class="notch r"></i></div><div class="stub">${stub}</div></aside>
</div>`;
}
const h1 = (t) => `<h1 tabindex="-1">${t}</h1>`;

// 화면 ----------------------------------------------------------------
const screens = {
  home(c) {
    const { region: r, place: p, me } = c;
    return {
      no: 1, title: '오늘의 주차운: AI가 맛집은 알려 줬는데, 차는 어디에 대죠?',
      cls: 'home',
      left: `${h1('AI가 맛집은 알려 줬는데,<br><em>차는 어디에 대죠?</em>')}
<p class="sub">맛집 갈 때 어디에 주차할지, 오늘의 운으로 골라 드려요</p>
<section>${label('어디로 가요?', '01')}${cells([...REGIONS.map((x) => `<button type="button" class="cell" data-act="region" data-id="${x.id}" aria-pressed="${x.id === r.id}">${x.name}</button>`), cell(c, paths.regions(), '지역 더 보기')], '지역')}</section>
<section>${label(`${r.name} 맛집 · AI 추천 순위`, '02')}<div class="pickrow"><span class="rank">${p.rank}위</span><strong>${esc(p.short)}</strong>${link(c, paths.pick(r.id), '바꾸기', 'btn small')}</div></section>
<section>${label('내 기운을 고르고 뽑아요', '03')}${picker(c)}
<p class="ask"><span>기운을 모르겠으면</span>${link(c, paths.birthday(c.placeKey), '생일로 찾기 →', 'more')}</p></section>
<p class="only-w tiny">출처: GenRank.com · ${MEASURED} 측정</p>`,
      ticket: `<div class="only-w" id="picked"><p class="h">${r.name} ${esc(p.short)} 주차운</p><p class="sub">${me === null ? '기운을 골라 주세요' : `${ELEMENTS[me].name} 기운을 골랐어요`}</p></div>`,
      stub: `<p class="lead">뽑으면 이런 걸 알려 드려요.</p><p class="sub">오늘 댈 주차장과 걷는 시간, 2시간 요금이 나와요.</p>
<div class="only-w" id="picks">${rows(row('지역', r.name), row('식당', `${esc(p.short)} · AI 추천 ${p.rank}위`), row('내 기운', me === null ? '아직' : ELEMENTS[me].name))}</div>
<div class="src mid"><div>${barcode(c.no)}<p>${c.no}</p></div><p class="red right">실시간 빈자리는<br>보여주지 않아요.</p></div>
<div class="src line only-m"><div><p>출처: GenRank.com</p><p>${MEASURED} 측정</p></div>${out(r.source, 'GenRank 원본 보기 ↗', 'orig')}</div>
<p class="fin">PARKING FORTUNE</p>`,
    };
  },

  regions(c) {
    const q = (c.ui.q || '').trim();
    const open = REGIONS.filter((x) => !q || x.name.includes(q) || q.includes(x.name));
    const off = (list) => `<ul class="cells off n${list.length}">${list.map((n) => `<li class="cell">${n}</li>`).join('')}</ul>`;
    const known = [...CHECKING, ...LACKING].some((n) => q && (n.includes(q) || q.includes(n)));
    const others = (tag) => `<div class="${tag}">${label('자료를 확인하는 지역 · 확인 끝나면 열려요')}${off(CHECKING)}${label('주차장 자료가 모자란 지역 · 아직 추천할 만큼 모이지 않았어요')}${off(LACKING)}</div>`;
    return {
      no: 2, title: '지역 고르기 | 오늘의 주차운',
      left: `${h1('어느 지역으로 가요?')}
<label for="q">지역 이름</label><input id="q" type="search" data-ui="q" value="${esc(c.ui.q)}" placeholder="예: 청주" autocomplete="off">
${button('locate', c.ui.geo === 'asking' ? '위치를 확인하고 있어요' : '내 위치로 찾기', 'btn wide')}
<p class="tiny">누른 사람에게만 위치를 물어봐요. 위치는 보내지 않아요.</p>
${c.ui.geo === 'denied' ? '<div class="note" role="status"><strong>위치를 몰라도 괜찮아요</strong><p>지역을 직접 골라 주세요.</p></div>' : ''}
<section id="open" aria-live="polite">${label('지금 열린 지역 · 바로 고를 수 있어요')}${open.length ? cells(open.map((x) => `<button type="button" class="cell" data-act="region" data-id="${x.id}" data-go="home" aria-pressed="${x.id === c.region.id}">${x.name}</button>`), '열린 지역') : `<p class="sub">${known ? '아직 열지 않은 지역이에요. 아래에서 상태를 볼 수 있어요.' : '이 이름의 지역은 아직 없어요. 전주, 대구, 청주부터 열었어요.'}</p>`}</section>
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
      no: 3, title: `${r.name} 맛집, AI 추천 10곳 | 오늘의 주차운`,
      left: `${h1(`${r.name} 맛집, AI 추천 10곳`)}
<label for="food">식당 이름</label><input id="food" type="search" data-ui="food" value="${esc(c.ui.food)}" placeholder="예: ${esc(c.places[0].short)}" autocomplete="off">
<div id="foods" aria-live="polite">${list.length ? `<ol class="foods">${list.map((x) => `<li><button type="button" data-act="food" data-id="${placeKey(x)}"${placeKey(x) === c.placeKey ? ' aria-current="true"' : ''}><span class="rank">${x.rank}위</span><strong>${esc(x.name)}</strong><span aria-hidden="true">›</span></button></li>`).join('')}</ol>` : '<p class="sub">추천 10곳 안에는 없는 이름이에요.</p>'}</div>`,
      ticket: `<div class="only-w"><p class="h">${r.name} ${esc(c.place.short)} 주차운</p><p class="sub">식당을 고르면 점괘를 뽑을 수 있어요.</p>${rows(row('지역', r.name), row('식당', `${esc(c.place.short)} · AI 추천 ${c.place.rank}위`), row('다음', '내 기운 고르기'))}</div>`,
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
      no: 4, title: '생일로 내 기운 찾기 | 오늘의 주차운',
      left: `${h1('생일로 내 기운 찾기')}<p class="sub">양력으로 입력해 주세요. 생일은 이 브라우저에만 남고, 어디에도 보내지 않아요.</p>
<p class="sub">태어난 날의 일간으로 봐요. 센 기운이나 태어난 달로 본 기운과는 다를 수 있어요.</p>
<label for="birthday">태어난 날 (양력)</label><input id="birthday" type="text" inputmode="numeric" data-ui="birthday" value="${esc(c.ui.birthday)}" placeholder="1990. 03. 04." autocomplete="bday" maxlength="14" aria-describedby="bmsg"${error ? ' aria-invalid="true"' : ''}>
<div id="bmsg" aria-live="polite">${error ? `<p class="error"><span aria-hidden="true">!</span>${error}</p>` : ''}<div class="only-m">${result}</div></div>
<div id="bgo">${ok ? link(c, paths.place(c.placeKey, b.element), '오늘의 주차운 뽑기', 'btn main') : button('need-birthday', '오늘의 주차운 뽑기', 'btn main')}</div>
<p class="tiny">입력한 날짜는 공유 링크에도 담기지 않아요.</p>`,
      ticket: `<div class="only-w" id="bticket"><p class="h">당신의 기운</p>${ok ? `<p class="sub">생일로 찾은 기운이에요.</p><div class="mine bare"><p class="el">${e.name}, ${e.thing}</p>${stamp(e.name)}</div>${rows(row('오늘의 방향', dirName(directionOf(dayPillar(c.today).element, b.element))), row('다음', '주차운 뽑기'))}` : '<p class="sub">생일을 넣으면 여기에 찍혀요.</p>'}</div>`,
      stub: sourceStub(c),
    };
  },

  place(c) {
    const { region: r, place: p, me } = c;
    const name = `${r.name} ${esc(p.short)}`;
    const title = `${r.name} ${p.short} 주차, 오늘은 어디에 댈까 | 오늘의 주차운`;
    if (me === null || !c.explicit) {
      const near = lotsNear(p, c.lots, c.today)[0];
      return {
        no: 5, title,
        left: `${h1(`${name} 주차운`)}<p class="sub">${when(c.today)} · ${dayName(c.today)}</p>
<p>${aiLine(p)}</p>${near ? `${label('제일 가까운 곳')}<div class="near"><strong>${esc(near.lot.name)}</strong><b>${walk(near.minutes)} · ${won(near.won)}</b></div>` : `<div class="note"><strong>빈 점괘</strong><p>${p.lat === null ? '식당 위치를 확인하고 있어요. 식당에 먼저 물어보세요.' : `${name} 근처에 등록된 주차장이 없어요. 식당에 먼저 물어보세요.`}</p></div>`}
<section>${label('내 기운을 고르고 뽑아요')}${picker(c)}<p class="ask"><span>기운을 모르겠으면</span>${link(c, paths.birthday(c.placeKey), '생일로 찾기 →', 'more')}</p></section>
${link(c, paths.pick(r.id), '식당 바꾸기', 'btn wide')}`,
        ticket: `<div class="only-w"><p class="h">${name}</p><p class="sub">뽑으면 오늘 댈 주차장이 나와요.</p></div>`,
        stub: sourceStub(c),
      };
    }
    const f = drawFortune(p, c.lots, me, c.today);
    const none = !f.spot;
    return {
      no: 5, title, cls: 'printing',
      left: `<div class="headline"><div>${h1(`${name} 주차운`)}<p class="date">${when(c.today)} · ${dayName(c.today)}</p><p class="sub">${name} · ${ELEMENTS[me].name} 기운</p></div><div class="only-m">${gradeStamp(f)}</div></div>
${mean(f)}
<div class="print">${spotBlock(f)}<p class="sub">${aiLine(p)}</p>
${movedNote(f)}
<div class="only-m">${none ? '' : factRows(f)}</div>
<p class="bar">${costText(f)}</p>
${none ? `<p class="sub">${f.why === 'no-place' ? '지점이 여러 곳이거나 이름이 비슷한 가게가 있어 아직 자리를 못 정했어요. 식당에 먼저 물어보세요.' : `${name} 근처 700m 안에 10면이 넘는 등록 주차장이 없어요. 식당에 먼저 물어보세요.`}</p>`
        : `${label('제일 가까운 곳')}<div class="near"><strong>${esc(f.nearest.lot.name)}</strong><b>${walk(f.nearest.minutes)} · ${won(f.nearest.won)}</b></div><p class="sub under">${f.why === 'nearest' ? '오늘은 운도 여기를 골랐어요.' : '운을 안 믿으면 여기로 가면 돼요.'}</p>`}
${asks(f)}</div>
<div class="acts">${none ? link(c, paths.pick(r.id), '다른 식당 고르기', 'btn main') : out(mapLink(f.spot.lot), '길 찾기 →', 'btn main')}
${none ? '' : link(c, paths.duel(c.placeKey, me), '동승자랑 겨루기')}${button('share-gift', '점괘 보내기')}</div>
<section>${label('다른 기운으로 다시 뽑기')}${picker(c, me)}</section>${none ? '' : link(c, paths.pick(r.id), '식당 바꾸기', 'btn wide')}`,
      ticket: `<div class="only-w headline"><div><p class="h">${name}</p><p class="sub">${c.today.m}.${two(c.today.d)} ${weekdayOf(c.today)}요일 · ${ELEMENTS[me].name} 기운</p></div>${gradeStamp(f)}</div>`,
      stub: `<div class="only-w print">${spotBlock(f, 'p')}${factRows(f)}</div>${sourceStub(c, '<p class="fun">뽑기는 재미로, 자리와 요금은 등록된 자료로 정해요.</p>')}`,
    };
  },

  duel(c) {
    const { place: p } = c;
    const date = c.date;
    const [a, b] = [c.a, c.b].map((e) => (e === null ? null : drawFortune(p, c.lots, e, date)));
    const both = a && b;
    const win = both ? duel(a, b) : null;
    const who = win < 0 ? '운전자' : '동승자';
    const d = c.shared ? c.dateKey : null;
    const title2 = !both ? '누구 운으로 댈까?' : win === null ? '못 겨뤄요' : win === 0 ? '비겼어요!' : `${who} 운으로!`;
    const best = both && win !== null ? (win <= 0 ? a : b) : null;
    const card = (f, name, won2) => `<div class="duelcard${won2 ? ' win' : ''}"><p class="sub">${name}${f ? `, ${ELEMENTS[f.me].name}` : ''}</p>${won2 ? `<span class="badge">${name} 승</span>` : ''}
${f ? `<div class="in">${gradeStamp(f)}<div><strong>${f.spot ? esc(f.spot.lot.name) : '자리 없음'}</strong><p class="cost">${costText(f)}</p></div></div>` : '<p class="sub">기운을 골라 주세요.</p>'}</div>`;
    const cards = `${card(a, '운전자', win < 0)}${card(b, '동승자', win > 0)}`;
    return {
      no: 6, title: '누구 운으로 댈까 | 오늘의 주차운',
      left: `${h1(`${esc(p.short)} 갈 때는 <span class="nb">${title2}</span>`)}
<section>${label('운전자')}${elementCells(c, c.a, (i) => paths.duel(c.placeKey, i, c.b, d), '운전자 기운')}</section>
<section>${label('동승자')}${elementCells(c, c.b, (i) => paths.duel(c.placeKey, c.a, i, d), '동승자 기운')}</section>
<div class="only-m duels" aria-live="polite">${cards}</div>
<p class="sub">${both && win === null ? '등록된 주차장이나 요금을 몰라 견줄 수 없어요. 다른 식당으로 겨뤄 보세요.' : win === 0 && both ? '돈도 걷는 시간도 같아요. 이번에는 가위바위보로 정해요.' : '돈이 덜 드는 쪽이 이겨요. 같으면 덜 걷는 쪽이 이겨요.'}</p>
<div class="acts one">${best ? `${out(mapLink(best.spot.lot), win === 0 ? '운전자 자리로 길 찾기' : '이긴 자리로 길 찾기', 'btn main')}${button('share-duel', '결과 보내기')}` : ''}${link(c, paths.pick(c.region.id), '식당 바꾸기')}</div>`,
      ticket: `<div class="only-w"><p class="h">겨루기 결과</p><p class="sub">${when(date)} · ${dayName(date)}</p><div class="duels">${cards}</div></div>`,
      stub: sourceStub(c),
    };
  },

  gift(c) {
    const { region: r, place: p } = c;
    const f = drawFortune(p, c.lots, c.me, c.date);
    const name = `${r.name} ${esc(p.short)}`;
    const old = c.dateKey !== c.todayKey;
    return {
      no: 7, title: '받은 점괘 | 오늘의 주차운',
      left: `${h1(`${esc(p.short)} 갈 때 쓸 <span class="nb">점괘를 받았어요</span>`)}
<div class="card giftcard"><div class="headline"><div><p class="sub">${when(c.date)}, ${dayName(c.date)}</p><p><b>${name}, ${ELEMENTS[c.me].name} 기운</b></p></div><div class="only-m">${gradeStamp(f)}</div></div>
${mean(f)}
${old ? `<p class="note">${when(c.date)}에 뽑은 점괘예요. 오늘은 방향이 다를 수 있어요.</p>` : ''}<p class="sub only-m">${aiLine(p)}</p>${spotBlock(f)}${movedNote(f)}<div class="only-m">${f.spot ? factRows(f) : ''}</div><p class="bar">${costText(f)}</p></div>
<div class="acts one">${f.spot ? out(mapLink(f.spot.lot), '이 자리로 길 찾기', 'btn main') : ''}${link(c, paths.place(c.placeKey), '나도 뽑아 보기')}</div>
<p class="tiny">보낸 사람의 생일은 담겨 있지 않아요.</p>`,
      ticket: `<div class="only-w"><div class="headline"><div><p class="h">${name}</p><p class="sub">${c.date.m}.${two(c.date.d)} ${weekdayOf(c.date)}요일 · ${ELEMENTS[c.me].name} 기운</p></div>${gradeStamp(f)}</div><p class="sub">${aiLine(p)}</p>${factRows(f)}</div>`,
      stub: sourceStub(c),
    };
  },

  region(c) {
    const { region: r } = c;
    const n = r.withParking.length;
    const line = (p) => {
      const x = lotsNear(p, c.lots, c.today)[0];
      const none = p.lat === null ? '위치 확인 중' : '등록된 곳 없음';
      return `<tr><th scope="row"><a href="${c.href(paths.place(placeKey(p)))}">${p.rank}위 ${esc(p.short)}</a></th><td>${x ? esc(x.lot.name) : none}</td><td>${x ? `<span class="nb">${walk(x.minutes)}</span> · <span class="nb">${won(x.won)}</span>` : '-'}</td></tr>`;
    };
    return {
      no: 9, title: `${r.name} 맛집 주차, 차는 어디에 댈까 | 오늘의 주차운`,
      description: `AI가 추천한 ${r.name} 맛집 10곳에서 제일 가까운 주차장과 걷는 시간, 2시간 요금을 모았어요.`,
      left: `${h1(`${r.name} 맛집, 차는 어디에 댈까`)}
<div class="fact"><p>AI 답 ${r.answers}개 · 가게 이름 ${r.names}개</p><strong>주차가 된다고 한 곳은 ${n}곳</strong></div>
<table><thead><tr><th scope="col">식당</th><th scope="col">가까운 주차장</th><th scope="col">걷기 · 2시간 요금</th></tr></thead><tbody>${c.places.map(line).join('')}</tbody></table>
<div class="only-m">${link(c, paths.place(placeKey(c.places[0])), '점괘 뽑으러 가기', 'btn main')}</div><p class="tiny">검색으로 들어온 사람도 바로 식당을 고를 수 있어요.</p>`,
      ticket: `<div class="only-w"><p class="h">${r.name} 요약</p><p class="sub">검색으로 들어와도 바로 고를 수 있어요.</p>${rows(row('AI 답', `${r.answers}개`), row('가게 이름', `${r.names}개`), row('주차 된다고 한 곳', `${n}곳${n ? ` (${r.withParking.join(', ')})` : ''}`, !n))}${link(c, paths.place(placeKey(c.places[0])), '점괘 뽑으러 가기', 'btn main')}</div>`,
      stub: sourceStub(c),
    };
  },

  method(c) {
    const item = (n, t, d) => `<li><span class="num" aria-hidden="true">${n}</span><div><h2>${t}</h2><p class="sub">${d}</p></div></li>`;
    const src = `<ul class="srcs"><li>출처: GenRank.com</li><li>소상공인시장진흥공단 상가(상권)정보</li><li>전국주차장정보표준데이터</li></ul>`;
    return {
      no: 10, title: '자료와 방법 | 오늘의 주차운',
      left: `${h1('이렇게 뽑아요')}<ol class="steps">
${item(1, 'AI가 빠뜨린 주차', `전주·대구·청주 맛집 답 ${TOTAL.answers}개에 가게 이름이 ${TOTAL.names}개 나왔고, 주차가 된다고 한 곳은 ${TOTAL.withParking}곳이에요. 질문에서 주차를 묻지는 않았어요.`)}
${item(2, '방향은 재미로', '오늘의 기운과 내 기운을 견주어 동, 남, 서, 북 중 어느 쪽 주차장에 댈지 정해요. 가운데가 나오면 제일 가까운 곳이에요. 행운 번호도 재미로 보는 숫자이고, 그 칸이 비어 있다는 뜻은 아니에요. 전통 택일법은 아니에요.')}
${item(3, '도장은 실제 자료로', `제일 가까운 주차장과 견주어 도장을 찍어요.</p><dl class="grades">${[['대길', '요금이 더 싸고, 더 걸어도 5분까지예요.'], ['길', '제일 가까운 주차장이거나, 요금은 싸지만 5분 넘게 더 걸어요.'], ['평', '요금이 같아요.'], ['흉', '요금이 더 들어요.'], ['빈 점괘', '주차장이나 요금, 식당 위치를 몰라요.']].map(([g, t]) => `<div><dt>${g}</dt><dd><b>${FEELS[g]}.</b> ${t}</dd></div>`).join('')}</dl><p class="sub">`)}
${item(4, '모르는 것', `실시간 빈자리는 자료에 없어요. 걷는 시간은 직선거리로 어림한 값이에요. 지점을 가려내지 못한 식당은 자리를 지어내지 않고 빈 점괘로 둬요. 설날과 추석처럼 날짜가 바뀌는 공휴일은 알아채지 못해요.`)}</ol>
<div class="card only-m"><h2>출처</h2>${src}${out(c.region.source, 'GenRank 원본 보기 ↗', 'more')}</div>
<p class="tiny">${link(c, paths.help(), '안 될 때 보이는 말 →', 'more')}</p>`,
      ticket: `<div class="only-w"><p class="h">출처</p><p class="sub">${MEASURED} 측정 · 매주 새로 바뀌어요.</p>${src}${out(c.region.source, 'GenRank 원본 보기', 'btn wide')}</div>`,
      stub: sourceStub(c),
    };
  },

  help(c) {
    const box = (t, h, d, b = '') => `<section>${label(t)}<div class="card"><h3>${h}</h3><p class="sub">${d}</p>${b}</div></section>`;
    const rest = (cls) => `<div class="${cls}">${box('위치를 거절했을 때', '위치를 몰라도 괜찮아요', '지역을 직접 골라 주세요.', link(c, paths.regions(), '지역 고르기'))}
<section>${label('자료가 늦게 올 때')}<div class="card">${skeleton}</div></section>
${box('자료를 못 받았을 때', '자료를 못 받았어요', '인터넷을 확인하고 다시 눌러 주세요.', button('reload', '다시 받기'))}</div>`;
    return {
      no: 8, title: '안 될 때 보이는 말 | 오늘의 주차운',
      left: `${h1('안 될 때 보이는 말')}<p class="sub">실패해도 다음 행동이 보이게 해요.</p>
${box('근처에 주차장이 없을 때', '빈 점괘', '청주 백송식당 근처에 등록된 주차장이 없어요. 식당에 먼저 물어보세요.', link(c, paths.pick('cheongju'), '다른 식당 고르기'))}
${box('요금을 모를 때', '빈 점괘', '요금을 몰라서 좋은지 나쁜지 정하지 못했어요. 자리와 걷는 시간은 보여 드려요.')}
${box('그 방향에 없을 때', '방향을 옮겼어요', '그 방향에 주차장이 없어 방향이 제일 가까운 곳으로 옮겼어요.')}${rest('only-m')}`,
      ticket: `<div class="only-w"><p class="h">나머지 상태</p><p class="sub">실패해도 다음 행동이 보여요.</p></div>${rest('only-w')}`,
      stub: sourceStub(c),
    };
  },

  loading: () => ({ no: 0, title: '오늘의 주차운', left: `${h1('자료를 받고 있어요')}<div class="card" role="status">${skeleton}</div>` }),
  failed: () => ({
    no: 0, title: '자료를 못 받았어요 | 오늘의 주차운',
    left: `${h1('자료를 못 받았어요')}<div class="card" role="alert"><p class="sub">인터넷을 확인하고 다시 눌러 주세요.</p>${button('reload', '다시 받기')}</div>`,
  }),
  missing: (c) => ({
    no: 0, title: '없는 화면이에요 | 오늘의 주차운',
    left: `${h1('없는 화면이에요')}<p class="sub">주소가 바뀌었거나 잘못 적혔어요.</p>${link(c, paths.home(), '처음으로', 'btn main')}`,
  }),
};
const skeleton = '<div class="sk" aria-hidden="true"><i></i><i></i><i></i></div><p class="sub">식당 자료를 받고 있어요. 조금만 기다려 주세요.</p>';

/** 화면 하나를 만든다. { title, description, html } */
export function render(screen, ctx) {
  const no = { home: 1, regions: 2, pick: 3, birthday: 4, place: 5, duel: 6, gift: 7, help: 8, region: 9, method: 10 }[screen] || 0;
  const c = { ui: {}, region: REGIONS[0], ...ctx };
  c.no = `${c.today.y}-${two(c.today.m)}${two(c.today.d)}-${two(no)}`;
  const s = screens[screen](c);
  return {
    title: s.title,
    description: s.description || 'AI가 추천한 맛집에 갈 때, 오늘 내 운에 맞는 주차 자리를 실제 주차장 자료로 뽑아 주는 점괘 주차권이에요.',
    html: frame(c, { stub: sourceStub(c), ...s }),
  };
}
export { regionOf };
