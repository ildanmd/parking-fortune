// 화면 글자를 HTML 문서 하나로 감싼다. 꾸밈 규칙은 문서 안에 바로 넣는다.
import { esc } from './view.js';

const FONTS = 'https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;700&family=IBM+Plex+Sans+KR:wght@400;700&family=Orbit&display=swap';
const MODULES = ['luck', 'parking', 'regions', 'view', 'route', 'card'];

/** og: 공유 그림이 있는 이름들. 식당 그림이 없으면 지역 그림, 그것도 없으면 첫 그림을 쓴다 */
export function ogImage(screen, ctx, og) {
  const name = { place: ctx.placeKey, gift: ctx.placeKey, duel: 'duel', region: `r-${ctx.region.id}`, pick: `r-${ctx.region.id}`, found: 'found', method: 'method', help: 'help' }[screen] || 'home';
  return [name, `r-${ctx.region.id}`, 'home'].find((n) => og.includes(n)) || 'home';
}
const CANONICAL = { home: () => '/', place: (c) => `/p/${c.placeKey}/`, region: (c) => `/r/${c.region.id}/`, found: () => '/found/', method: () => '/method/', help: () => '/help/' };

export function documentOf({ screen, ctx, page }, { css, og, origin, version }) {
  const image = `${origin}/og/${ogImage(screen, ctx, og)}.png`;
  const path = CANONICAL[screen]?.(ctx);
  const t = esc(page.title), d = esc(page.description);
  const ld = path && { '@context': 'https://schema.org', '@type': screen === 'home' ? 'WebApplication' : 'WebPage', name: page.title, description: page.description, url: origin + path, inLanguage: 'ko', ...(screen === 'home' ? { applicationCategory: 'TravelApplication', operatingSystem: 'Web', offers: { '@type': 'Offer', price: '0', priceCurrency: 'KRW' } } : {}) };
  return `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${t}</title>
<meta name="description" content="${d}">
${path ? `<link rel="canonical" href="${origin}${path}">` : '<meta name="robots" content="noindex, follow">'}
<meta property="og:site_name" content="오늘의 주차운">
<meta property="og:type" content="website">
<meta property="og:title" content="${t}">
<meta property="og:description" content="${d}">
<meta property="og:image" content="${image}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
${path ? `<meta property="og:url" content="${origin}${path}">\n` : ''}<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#0047AB">
<link rel="icon" href="/icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/icon-180.png">
<link rel="manifest" href="/manifest.webmanifest">
<style>
${css}</style>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${FONTS}">
${MODULES.map((m) => `<link rel="modulepreload" href="/assets/${version}/${m}.js">`).join('\n')}
${ld ? `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>` : ''}
</head>
<body>
<div id="app">${page.html}</div>
<div id="toast" role="status" hidden></div>
<script type="module" src="/assets/${version}/app.js"></script>
</body>
</html>
`;
}
