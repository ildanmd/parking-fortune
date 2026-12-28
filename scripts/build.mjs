// site/ 폴더에 정적 사이트를 만든다. SITE_URL을 주면 대표 주소와 sitemap도 넣는다.
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { render, placeKey, paths } from '../src/view.js';
import { REGIONS } from '../src/regions.js';
import { todayInKorea, toKey } from '../src/luck.js';
import { measure, RADIUS_M } from '../src/parking.js';

const root = new URL('../', import.meta.url);
const site = new URL('site/', root);
const json = async (f) => JSON.parse(await readFile(new URL(f, root), 'utf8'));
const { places } = await json('data/matches.json');
const { lots } = await json('data/parking.json');
const { said } = await json('data/parking-said.json');
const aiParking = (region, name) => (said.some((s) => s.region === region && s.name === name) ? 'AI 한 곳이 주차가 된다고만 했고, 어디에 얼마인지는 없었어요.' : undefined);
const SITE = (process.env.SITE_URL || '').replace(/\/$/, '');

export const regionData = Object.fromEntries(REGIONS.map((r) => {
  const mine = places.filter((p) => p.region === r.id);
  return [r.id, {
    id: r.id,
    places: mine.map(({ region, rank, id, name, short, lat, lon }) => ({ region, rank, id, name, short, lat, lon, aiParking: aiParking(region, name) })),
    lots: lots.filter((l) => mine.some((p) => p.lat !== null && measure(p, l).meters <= RADIUS_M)),
  }];
}));

const today = todayInKorea();
export function context(region, place, over = {}) {
  const data = regionData[region.id];
  const p = place || data.places[0];
  return {
    href: (x) => x, today, todayKey: toKey(today), date: today, dateKey: toKey(today), region, place: p, placeKey: placeKey(p),
    places: data.places, lots: data.lots, me: null, explicit: false, a: null, b: null, ui: {}, ...over,
  };
}
const FONTS = 'https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;700&family=IBM+Plex+Sans+KR:wght@400;700&family=Orbit&display=swap';
export const shell = ({ title, description, html }, { path = '/', head, foot }) => `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="description" content="${description}">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:type" content="website">
<meta name="theme-color" content="#0047AB">
${SITE ? `<link rel="canonical" href="${SITE}${path}">\n<meta property="og:url" content="${SITE}${path}">\n` : ''}<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${FONTS}">
${head}
</head>
<body>
<div id="app">${html}</div>
<div id="toast" role="status" hidden></div>
${foot}
</body>
</html>
`;

if (process.argv[1] && import.meta.url === new URL(process.argv[1], 'file://').href) {
  await rm(site, { recursive: true, force: true });
  await mkdir(new URL('data/', site), { recursive: true });
  for (const f of ['luck', 'parking', 'regions', 'view', 'app']) await cp(new URL(`src/${f}.js`, root), new URL(`assets/${f}.js`, site));
  await cp(new URL('src/style.css', root), new URL('assets/style.css', site));
  await writeFile(new URL('icon.svg', site), '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><path fill="#0047AB" d="M0 0h32v32H0z"/><path fill="#fff" d="M10 6h7.5a6.5 6.5 0 0 1 0 13H14v7h-4zm4 3.7v5.6h3.2a2.8 2.8 0 0 0 0-5.6z"/></svg>\n');
  for (const [id, d] of Object.entries(regionData)) await writeFile(new URL(`data/${id}.json`, site), JSON.stringify(d));

  const urls = [];
  const page = async (path, screen, ctx, listed = true) => {
    const dir = new URL('.' + path, site);
    await mkdir(dir, { recursive: true });
    const html = shell(render(screen, ctx), {
      path,
      head: '<link rel="icon" href="/icon.svg" type="image/svg+xml">\n<link rel="stylesheet" href="/assets/style.css">',
      foot: '<script type="module" src="/assets/app.js"></script>',
    });
    await writeFile(new URL('index.html', dir), html);
    if (listed) urls.push(path);
  };
  const first = context(REGIONS[0]);
  await page('/', 'home', first);
  await page('/method/', 'method', first);
  await page('/help/', 'help', first);
  for (const [s, n] of [['regions', 'regions'], ['pick', 'pick'], ['birthday', 'birthday'], ['duel', 'duel']]) await page(`/${s}/`, n, first, false);
  await page('/g/', 'loading', first, false);
  for (const r of REGIONS) {
    await page(paths.region(r.id), 'region', context(r));
    for (const p of regionData[r.id].places) await page(paths.place(placeKey(p)), 'place', context(r, p));
  }
  await writeFile(new URL('404.html', site), shell(render('missing', first), {
    head: '<link rel="icon" href="/icon.svg" type="image/svg+xml">\n<link rel="stylesheet" href="/assets/style.css">', foot: '',
  }));
  if (SITE) {
    await writeFile(new URL('sitemap.xml', site), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `<url><loc>${SITE}${u}</loc></url>`).join('\n')}\n</urlset>\n`);
    await writeFile(new URL('robots.txt', site), `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);
  }
  console.log(`화면 ${urls.length + 5}개를 site/에 만들었어요.${SITE ? '' : ' SITE_URL이 없어 대표 주소와 sitemap은 뺐어요.'}`);
}
