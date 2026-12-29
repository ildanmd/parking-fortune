// 화면 글자를 HTML 문서 하나로 감싼다. 꾸밈 규칙은 문서 안에 바로 넣는다.
import { answersOf, esc, paths } from './view.js';

const FONTS = 'https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;700&family=IBM+Plex+Sans+KR:wght@400;700&family=Nanum+Pen+Script&family=Orbit&display=swap';
// 스크립트를 받는다. 못 받으면 주소를 바꿔 두 번 더 받아 보고, 그래도 안 되면 다시 받기를 보여 준다
export const LOADER = `(function(){var src=document.currentScript.getAttribute('data-src'),html=document.documentElement,n=0;
function get(){var s=document.createElement('script'),done=false,timer;function miss(){if(done||html.dataset.app)return;done=true;clearTimeout(timer);n++;if(n<3){setTimeout(get,n*1000);return}
var t=document.getElementById('toast');t.innerHTML='화면 일부를 못 받았어요. 기운 고르기와 뽑기는 돼요. 저장하기와 보내기는 <a href="">다시 받기</a>를 누른 뒤에 돼요.';t.hidden=false}
s.src=n?src+'?again='+n+'-'+Date.now():src;s.onload=miss;s.onerror=miss;timer=setTimeout(miss,10000);document.body.appendChild(s)}
get()})()`;
// LOADER를 고치면 이 값도 바꾼다. 다르면 시험이 알려 준다
export const LOADER_HASH = 'sha256-PhoHM/RvOBJpNtDcLXkCCVgJmQerX1HSUsFYfahBIfI=';

/** og: 공유 그림이 있는 이름들. 식당 그림이 없으면 지역 그림, 그것도 없으면 첫 그림을 쓴다 */
export function ogImage(screen, ctx, og) {
  const name = { place: ctx.placeKey, gift: ctx.placeKey, duel: 'duel', region: `r-${ctx.region.id}`, pick: `r-${ctx.region.id}`, red: 'red', found: 'found', method: 'method', help: 'help' }[screen] || 'home';
  return [name, `r-${ctx.region.id}`, 'home'].find((n) => og.includes(n)) || 'home';
}
const CANONICAL = { home: () => '/', place: (c) => `/p/${c.placeKey}/`, region: (c) => `/r/${c.region.id}/`, red: (c) => paths.red(c.region.id, answersOf(c.live, c.region.id).find((x) => x.slug === c.ai)?.slug), found: () => '/found/', method: () => '/method/', help: () => '/help/' };

/** 서버가 화면을 만들다 실패했을 때. 다른 모듈의 화면 코드를 쓰지 않는다 */
export const errorPage = (css) => `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>화면을 못 만들었어요 | 오늘의 주차운</title><style>
${css}</style></head><body><div id="app"><div class="sheet"><header class="top"><a class="logo" href="/"><span class="p" aria-hidden="true">P</span>오늘의 주차운</a></header>
<main class="left" id="main"><h1>화면을 못 만들었어요</h1><p class="sub">자료를 읽다가 문제가 생겼어요. 잠시 뒤에 다시 열어 주세요. 급하면 카카오맵에서 가까운 주차장을 찾아보세요.</p>
<a class="btn main" href="">다시 열기</a><a class="btn wide" href="https://map.kakao.com/link/search/%EC%A3%BC%EC%B0%A8%EC%9E%A5" target="_blank" rel="noopener">카카오맵에서 주차장 찾기</a></main></div></div></body></html>
`;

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
${path ? `<link rel="canonical" href="${origin}${esc(path)}">` : '<meta name="robots" content="noindex, follow">'}
<meta property="og:site_name" content="오늘의 주차운">
<meta property="og:type" content="website">
<meta property="og:title" content="${t}">
<meta property="og:description" content="${d}">
<meta property="og:image" content="${image}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
${path ? `<meta property="og:url" content="${origin}${esc(path)}">\n` : ''}<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#0047AB">
<link rel="icon" href="/icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/icon-180.png">
<link rel="manifest" href="/manifest.webmanifest">
<style>
${css}</style>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${FONTS}">
<link rel="preload" as="script" href="/assets/app.${version}.js">
${ld ? `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>` : ''}
</head>
<body>
<div id="app">${page.html}</div>
<div id="toast" role="status" hidden></div>
<script data-src="/assets/app.${version}.js">${LOADER}</script>
</body>
</html>
`;
}
