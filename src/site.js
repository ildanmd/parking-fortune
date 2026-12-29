// 주소 하나에 답을 만든다. Cloudflare Worker와 내 컴퓨터의 작은 서버가 같이 쓴다.
import { ELEMENTS, parseDate, todayInKorea, toKey } from './luck.js';
import { REGIONS, regionOf } from './regions.js';
import { answersOf, esc, paths, placeKey, render } from './view.js';
import { elementIndex, resolve } from './route.js';
import { LOADER_HASH, documentOf, errorPage } from './page.js';

const HEADERS = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'content-security-policy': `default-src 'self'; script-src 'self' '${LOADER_HASH}'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data: blob:; base-uri 'none'; form-action 'self'; frame-ancestors 'none'`,
};
const reply = (body, type, extra = {}, status = 200) => new Response(body, { status, headers: { ...HEADERS, 'content-type': `${type}; charset=utf-8`, 'cache-control': status < 400 ? 'public, max-age=60' : 'no-store', ...extra } });

/** 새 자료가 쓸 수 있는 모양인지 본다. 하나라도 이상하면 쓰지 않는다 */
export function isLive(x) {
  const num = (v) => typeof v === 'number' && Number.isFinite(v);
  const str = (v) => typeof v === 'string' && v.length > 0;
  return Boolean(x && parseDate(x.week || '') && x.found?.here?.names > 0 && Array.isArray(x.found.here.said) && Array.isArray(x.found.here.byAi) && num(x.found.here.missed) && x.found.korea?.names > 0 && REGIONS.every(({ id }) => {
    const r = x.regions?.[id];
    return r && Array.isArray(r.ais) && r.places?.length === 10 && Array.isArray(r.lots)
      && r.places.every((p) => p.region === id && /^[a-z0-9-]+$/.test(p.id) && str(p.name) && str(p.short) && num(p.rank) && Array.isArray(p.ais) && Array.isArray(p.quotes) && (p.lat === null || (num(p.lat) && num(p.lon))))
      && r.lots.every((l) => str(l.name) && str(l.days) && num(l.spots) && num(l.lat) && num(l.lon));
  }));
}
export const newer = (a, b) => (isLive(a) && a.week.replace(/\D/g, '') >= b.week.replace(/\D/g, '') ? a : b);

const ESC = (s) => s.replace(/[\\;,]/g, '\\$&').replace(/\n/g, '\\n');
/** 가는 날 아침 9시에 알려 주는 일정 파일 */
export function icsFor(url, live, today) {
  const date = parseDate(url.searchParams.get('d') || '');
  const e = elementIndex(url.searchParams.get('e'));
  const key = url.searchParams.get('p') || '';
  const place = live.regions[key.split('-')[0]]?.places.find((p) => placeKey(p) === key);
  if (!date || e === null || !place || toKey(date) < toKey(today)) return null;
  const link = `${url.origin}${paths.place(key, e)}`;
  const day = toKey(date);
  const fold = (l) => { // 한 줄은 75바이트까지
    const enc = new TextEncoder(); let line = '', done = '';
    for (const ch of l) { if (enc.encode(line + ch).length > 73) { done += line + '\r\n '; line = ''; } line += ch; }
    return done + line;
  };
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//parking-fortune//ko', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
    `UID:${day}-${key}-${ELEMENTS[e].slug}@parking-fortune`, `DTSTAMP:${toKey(today)}T000000Z`, `DTSTART:${day}T000000Z`, `DTEND:${day}T001000Z`,
    `SUMMARY:${ESC(`${regionOf(place.region).name} ${place.short} 가는 날, 주차권 뽑기`)}`, `DESCRIPTION:${ESC(`오늘 방향으로 다시 뽑아 보세요.\n${link}`)}`, `URL:${link}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:주차권 뽑기', 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', ''].map(fold).join('\r\n');
}

const LISTED = (live) => ['/', '/found/', '/method/', '/help/', ...REGIONS.flatMap((r) => answersOf(live, r.id).map((a) => paths.red(r.id, a.slug))), ...REGIONS.map((r) => paths.region(r.id)), ...REGIONS.flatMap((r) => live.regions[r.id].places.map((p) => paths.place(placeKey(p))))];

/** 화면 주소가 아니면 null */
/** state가 'kept'면 새 자료를 못 읽어 받아 둔 자료를 쓰는 중이다. 화면 맨 위와 자료 응답에 함께 알린다 */
export function respond(url, live, { css, js, og, version, state = '', now = new Date() }) {
  const today = todayInKorea(now);
  const { pathname, origin } = url;
  if (pathname === '/data/live.json') return reply(JSON.stringify(live), 'application/json', { 'cache-control': state ? 'no-store' : 'public, max-age=300', 'x-data-state': state || 'ok' });
  if (pathname === '/robots.txt') return reply(`User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`, 'text/plain');
  if (pathname === '/sitemap.xml') return reply(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${LISTED(live).map((u) => `<url><loc>${origin}${esc(u)}</loc></url>`).join('\n')}\n</urlset>\n`, 'application/xml');
  if (pathname === '/cal/') {
    const body = icsFor(url, live, today);
    if (body) return reply(body, 'text/calendar', { 'content-disposition': 'attachment; filename="parking-ticket.ics"', 'cache-control': 'no-store' });
  }
  if (pathname.startsWith('/assets/')) {
    if (pathname === `/assets/app.${version}.js` && !url.search) return reply(js, 'text/javascript', { 'cache-control': 'public, max-age=31536000, immutable' });
    // 방금 배포가 바뀌어 옛 주소로 왔거나 다시 받으러 온 때에도 지금 스크립트를 준다. 저장하지는 않는다
    if (/\/app(\.\w+)?\.js$/.test(pathname)) return reply(js, 'text/javascript', { 'cache-control': 'no-store' });
    return reply('없는 파일이에요.', 'text/plain', {}, 404);
  }
  if (/\.[a-z0-9]+$/i.test(pathname)) return null;
  if (!pathname.endsWith('/')) return new Response(null, { status: 301, headers: { location: `${pathname}/${url.search}` } });
  try {
    const { screen, ctx } = resolve(url, live, today);
    ctx.state = state;
    const page = render(screen, ctx);
    return reply(documentOf({ screen, ctx, page }, { css, og, origin, version }), 'text/html', state ? { 'cache-control': 'no-store' } : {}, screen === 'missing' ? 404 : 200);
  } catch (e) {
    console.error(e);
    return reply(errorPage(css), 'text/html', { 'retry-after': '30' }, 503);
  }
}
