// 누른 것에 답하고, 이 브라우저에 남긴 것(지난 표, 기운)을 화면에 보탠다.
// 화면은 서버가 먼저 만들어 보내므로, 이 파일이 늦게 와도 링크는 모두 열리고, 기운도 폼으로 고를 수 있다.
import { readBirthday, todayInKorea, ELEMENTS } from './luck.js';
import { REGIONS } from './regions.js';
import { drawFortune, measure } from './parking.js';
import { render, paths, placeKey, costText, pickAnswer, stateNote, ticketNo } from './view.js';
import { resolve } from './route.js';
import { drawCard, drawRed } from './card.js';

const app = document.getElementById('app');
const store = {
  get(k) { try { return localStorage.getItem('parkfortune.' + k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem('parkfortune.' + k, v); } catch { /* 저장이 막힌 브라우저 */ } },
};
/** 지난 표. 모양이 다른 옛 값은 버린다 */
function readLog() {
  try {
    const list = JSON.parse(store.get('log') || '[]');
    return list.filter((x) => /^\d{8}$/.test(x.d) && /^[a-z0-9-]+$/.test(x.p) && ELEMENTS[x.e] && typeof x.g === 'string' && typeof x.name === 'string').slice(0, 30);
  } catch { return []; }
}
const memory = { region: store.get('region'), place: store.get('place'), log: readLog() };
const remember = (k, v) => { memory[k] = v; store.set(k, v); };
const ui = { q: '', food: '', birthday: store.get('birthday') || '', geo: '', pressed: false, element: null, a: null, b: null, state: '' };

let live = null, last = null, shown = app.innerHTML;
const here = () => new URL(location.href);

function show({ focus = false, animate = false } = {}) {
  if (!live) return;
  if (focus) Object.assign(ui, { element: null, a: null, b: null }); // 화면을 옮기면 고르던 것을 지운다
  const { screen, ctx } = resolve(here(), live, todayInKorea(), memory, ui);
  ctx.animate = animate;
  if (screen === 'place' && ctx.explicit) keep(ctx);
  if (['home', 'place', 'pick', 'duel'].includes(screen) && ctx.chosen) { remember('region', ctx.region.id); remember('place', ctx.placeKey); }
  last = { screen, ctx };
  const page = render(screen, ctx);
  document.title = page.title;
  if (page.html !== shown) { app.innerHTML = page.html; shown = page.html; }
  if (focus) {
    scrollTo(0, 0);
    app.querySelector('h1')?.focus({ preventScroll: true });
  }
}
/** 오늘 뽑은 표를 남긴다. 하루에 한 장, 다시 뽑으면 마지막 것 */
function keep(c) {
  const f = drawFortune(c.place, c.lots, c.me, c.today);
  memory.log = [{ d: c.todayKey, p: c.placeKey, e: c.me, g: f.grade, name: c.place.short, saved: f.why === 'save' ? -f.won : 0 }, ...memory.log.filter((x) => x.d !== c.todayKey)].slice(0, 30);
  c.log = memory.log;
  store.set('log', JSON.stringify(memory.log));
}
/** 글자를 넣거나 칸을 고르는 동안에는 바뀌는 자리만 다시 그린다 */
function patch(...ids) {
  const box = document.createElement('div');
  const { screen, ctx } = resolve(here(), live, todayInKorea(), memory, ui);
  last = { screen, ctx };
  box.innerHTML = render(screen, ctx).html;
  for (const id of ids) {
    const from = box.querySelector('#' + id), to = document.getElementById(id);
    if (from && to) to.innerHTML = from.innerHTML;
  }
  shown = null;
}
function go(path) {
  const from = here(), to = new URL(path, location.href);
  const calm = to.pathname === '/' && from.pathname === '/' && last?.screen === 'home'; // 첫 화면에서 지역만 바꿀 때는 맨 위로 튀지 않는다
  history.pushState(null, '', to);
  document.getElementById('toast').hidden = true;
  if (calm) { ui.element = null; show(); app.querySelector(`a[href="${CSS.escape(to.pathname + to.search)}"]`)?.focus({ preventScroll: true }); return; }
  show({ focus: true, animate: true });
  if (to.hash) document.querySelector(to.hash)?.scrollIntoView();
}

let toastTimer;
function toast(text) {
  const el = document.getElementById('toast');
  el.textContent = text;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 3400);
}
async function share(path, text) {
  const url = new URL(path, location.origin).href;
  if (navigator.share) {
    try { await navigator.share({ title: '오늘의 주차운', text, url }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(`${text} ${url}`); toast('링크를 복사했어요. 붙여넣어 보내 주세요.'); }
  catch { prompt('이 링크를 복사해 보내 주세요.', url); }
}
/** 그림을 만들어 저장하거나, 휴대폰이면 보내기 창을 연다 */
async function saveImage(draw, name, done) {
  let blob;
  try { blob = await draw(); } catch { toast('그림을 만들지 못했어요. 화면을 찍어서 보내 주세요.'); return; }
  const file = new File([blob], name, { type: 'image/png' });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: file.name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  toast(done);
}
function saveCard() {
  const c = last.ctx;
  const f = drawFortune(c.place, c.lots, c.me, c.today);
  return saveImage(() => drawCard({ f, place: c.place, region: c.region, no: ticketNo(c.today, 'place') }), `parking-ticket-${c.todayKey}.png`, '표를 그림으로 저장했어요.');
}
function saveRed() {
  const c = last.ctx;
  const a = pickAnswer(c);
  return saveImage(() => drawRed({ answer: a, region: c.region, lots: c.lots, today: c.today, week: c.live.week }), `red-pen-${c.region.id}-${a.slug}.png`, '빨간펜을 그림으로 저장했어요.');
}

function locate() {
  const denied = () => { ui.geo = 'denied'; show(); };
  if (!navigator.geolocation) { denied(); return; }
  ui.geo = 'asking';
  show();
  navigator.geolocation.getCurrentPosition(({ coords }) => {
    const me = { lat: coords.latitude, lon: coords.longitude };
    const [best] = REGIONS.map((r) => ({ r, km: measure(me, r).meters / 1000 })).sort((a, b) => a.km - b.km);
    ui.geo = '';
    go(paths.homeRegion(best.r.id));
    toast(best.km > 30 ? `열린 지역 중 제일 가까운 ${best.r.name}로 골랐어요.` : `${best.r.name}로 골랐어요.`);
  }, denied, { timeout: 10000, maximumAge: 600000 });
}

const acts = {
  /** 고르지 않고 바로 뽑는다. 생일을 넣은 적이 있으면 그 기운, 뽑은 적이 있으면 지난번 기운, 둘 다 없으면 다섯 가운데 하나를 골라 준다 */
  quick(el) { go(paths.place(el.dataset.p, readBirthday(ui.birthday).element ?? memory.log[0]?.e ?? Math.floor(Math.random() * 5))); },
  element(el) {
    ui.element = Number(el.dataset.id);
    patch('picker');
    document.querySelector(`#picker [data-id="${ui.element}"]`)?.focus();
  },
  'duel-a'(el) { ui.a = Number(el.dataset.id); patch('duelpick'); document.querySelector(`#duelpick [data-act="duel-a"][data-id="${ui.a}"]`)?.focus(); },
  'duel-b'(el) { ui.b = Number(el.dataset.id); patch('duelpick'); document.querySelector(`#duelpick [data-act="duel-b"][data-id="${ui.b}"]`)?.focus(); },
  'need-element'() { document.querySelector('#picker button.cell').focus(); toast('위 칸에서 기운을 하나 골라 주세요.'); },
  'need-duel'() { document.querySelector(`#duelpick [data-act="duel-${last.ctx.pa === null ? 'a' : 'b'}"]`).focus(); toast('운전자와 동승자 기운을 모두 골라 주세요.'); },
  'need-birthday'() { ui.pressed = true; patch('bmsg'); document.getElementById('birthday').focus(); },
  'share-sample'(el) { share(el.dataset.path, el.dataset.text); },
  'share-gift'() {
    const { ctx: c } = last;
    const f = drawFortune(c.place, c.lots, c.me, c.today);
    share(paths.gift(c.placeKey, c.me, c.todayKey), f.spot ? `${f.grade}! ${c.place.short} 갈 때는 ${f.spot.lot.name}. ${costText(f)}.` : `${c.region.name} ${c.place.short} 갈 때 쓸 주차권을 뽑았어요.`);
  },
  'share-duel'() { const { ctx: c } = last; share(paths.duel(c.placeKey, c.a, c.b, c.dateKey), `${c.place.short} 갈 때 누구 운으로 댈지 겨뤘어요.`); },
  'share-invite'() { const { ctx: c } = last; share(paths.duel(c.placeKey, c.pa), `${c.place.short} 갈 때 누구 운으로 댈까? 네 기운도 골라 줘. 진 사람이 커피 사기.`); },
  'share-red'(el) { share(el.dataset.path, el.dataset.text); },
  'save-card': saveCard,
  'save-red': saveRed,
  locate,
};

document.addEventListener('click', (e) => {
  const act = e.target.closest('[data-act]');
  if (act?.dataset.act === 'retry') { e.preventDefault(); start(); return; }
  if (!live) { if (act && !act.name) toast('자료를 받고 있어요. 조금만 기다려 주세요.'); return; }
  if (act) { e.preventDefault(); acts[act.dataset.act]?.(act); return; }
  const a = e.target.closest('a[href]');
  if (!a || a.target || a.origin !== location.origin || /\.\w+$/.test(a.pathname) || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
  e.preventDefault();
  go(a.pathname + a.search + a.hash);
});
document.addEventListener('input', (e) => {
  const key = e.target.dataset.ui;
  if (!key) return;
  if (key === 'birthday') {
    const n = e.target.value.replace(/\D/g, '').slice(0, 8);
    const erasing = e.inputType?.startsWith('delete');
    if (!erasing) e.target.value = [n.slice(0, 4), n.slice(4, 6), n.slice(6)].filter(Boolean).join('. ') + (n.length === 8 ? '.' : '');
    ui.pressed = false;
    ui.birthday = e.target.value;
    const { status } = readBirthday(ui.birthday);
    if (status === 'ok') store.set('birthday', ui.birthday);
    e.target.toggleAttribute('aria-invalid', status === 'invalid' || status === 'future');
    if (live) patch('bmsg', 'bgo', 'bticket');
    return;
  }
  ui[key] = e.target.value;
  if (live) patch(key === 'q' ? 'open' : 'foods');
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.id === 'birthday') document.querySelector('#bgo > *')?.click();
});
addEventListener('popstate', () => show({ focus: true }));

/** 자료 상태를 화면 맨 위에 알린다. 자료를 받기 전에는 서버가 만든 화면에 그 줄만 바꾼다 */
function tell(kind) {
  ui.state = kind;
  const box = document.getElementById('state');
  if (box) box.innerHTML = stateNote(kind, live?.week || box.dataset.week);
  shown = null;
}
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
let asking = false;
/** 자료를 받는다. 2초 반이 넘으면 늦는다고, 세 번 다 실패하면 못 받았다고 알린다 */
async function start() {
  if (asking) return;
  asking = true;
  const slow = setTimeout(() => tell('slow'), ui.state ? 0 : 2500);
  for (let n = 0; n < 3; n++) {
    if (n) await wait(2000);
    try {
      const res = await fetch('/data/live.json', { cache: n || ui.state ? 'reload' : 'default', signal: AbortSignal.timeout(8000) });
      if (!res.ok) throw new Error(String(res.status));
      live = await res.json();
      clearTimeout(slow);
      ui.state = res.headers.get('x-data-state') === 'kept' ? 'kept' : '';
      asking = false;
      show();
      return;
    } catch { /* 다시 받아 본다 */ }
  }
  clearTimeout(slow);
  asking = false;
  tell('failed');
}
start();
