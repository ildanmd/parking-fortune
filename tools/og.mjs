// 공유 그림과 아이콘을 만든다. 사이트를 돌리는 데는 필요 없고, 식당이 바뀌었을 때만 손으로 돌린다.
// Playwright와 IBM Plex Sans KR, IBM Plex Mono 글꼴이 있어야 한다: PLAYWRIGHT=모듈경로 CHROME=크롬경로 node tools/og.mjs
import { mkdir, readFile, readdir, rm } from 'node:fs/promises';
import { REGIONS } from '../src/regions.js';
import { freeNear, lotsNear } from '../src/parking.js';
import { todayInKorea } from '../src/luck.js';
import { esc, placeKey, redFill, shortAi, walk } from '../src/view.js';

const { default: pw } = await import(process.env.PLAYWRIGHT || 'playwright');
const root = new URL('../', import.meta.url);
const live = JSON.parse(await readFile(new URL('data/live.json', root), 'utf8'));
const today = todayInKorea();
const H = live.found.here;
const stamp = (a, b) => `<div class="stamp"><b>${a}</b><i>${b}</i></div>`;
const card = ({ small, big, line, foot, mark }) => `<div class="t"><header><s>P</s>오늘의 주차운<u>PARKING TICKET</u></header><p class="s">${small}</p><h1>${big}</h1><p class="l">${line}</p>${mark}<footer>${foot}</footer><em class="n1"></em><em class="n2"></em></div>`;
const css = `*{margin:0;box-sizing:border-box}body{width:1200px;height:630px;background:#0047ab;padding:44px;font-family:"IBM Plex Sans KR";color:#111;word-break:keep-all}
.t{position:relative;height:542px;background:#fafaf8;padding:36px 52px}header{display:flex;align-items:center;gap:16px;font-weight:700;font-size:32px;padding-bottom:20px;border-bottom:4px solid #111}s{display:flex;align-items:center;justify-content:center;width:56px;height:56px;background:#0047ab;color:#fff;text-decoration:none;font-size:38px}
u{margin-left:auto;font:400 22px "IBM Plex Mono";color:#5a5a55;text-decoration:none}.s{margin-top:34px;font-size:32px;color:#5a5a55}h1{width:740px;font-size:66px;line-height:1.22;letter-spacing:-.03em;margin-top:6px}h1 span:not(.pen){color:#0047ab}.l{position:absolute;left:52px;bottom:104px;font-size:33px;font-weight:700}
footer{position:absolute;left:52px;right:52px;bottom:26px;padding-top:16px;border-top:3px dashed #6d6d67;font-size:23px;color:#5a5a55}.stamp{position:absolute;right:64px;top:190px;width:250px;height:214px;padding:0 14px;display:flex;flex-direction:column;border:8px solid #c43a2b;color:#c43a2b;text-align:center;transform:rotate(5deg)}.stamp b{flex:1;display:flex;align-items:center;justify-content:center;padding-top:4px;font-size:92px;line-height:1;white-space:nowrap}.stamp i{height:62px;border-top:3px solid;font:700 28px/56px "IBM Plex Sans KR"}
.pen{color:#c43a2b;font:400 124px/.9 "Nanum Pen Script","Nanum Pen";-webkit-text-stroke:1px;letter-spacing:-.01em;display:inline-block;transform:rotate(-2deg)}.q{position:absolute;right:52px;top:166px;width:440px;padding:14px 24px;border:3px solid #111;background:#fff;font-size:25px;line-height:1.45}.q b{display:block;font-size:28px}.q small{display:block;margin-top:10px;font-size:20px;color:#5a5a55}.q i{display:block;margin-top:4px;color:#c43a2b;font:400 46px/1 "Nanum Pen Script","Nanum Pen";transform:rotate(-1.5deg)}
em{position:absolute;bottom:66px;width:44px;height:44px;border-radius:50%;background:#0047ab}.n1{left:-22px}.n2{right:-22px}`;
const foot = '출처: GenRank.com · 등록된 자료예요. 실시간 빈자리는 보여주지 않아요.';
const jobs = {
  home: { small: '맛집 정하고 시동 걸기 전', big: 'AI가 맛집은 알려 줬는데,<br><span class="pen">차는 어디에 대죠?</span>', line: '오늘의 운으로 주차장 한 곳을 뽑아 드려요', mark: stamp('대길', '아주 좋아요') },
  found: { small: '전주·대구·청주 AI 추천 맛집', big: `${H.located}곳 중 <span>${H.free}곳</span>은 10분 안에 무료 주차장이 있어요`, line: `AI 답 ${H.answers}개는 한 번도 말하지 않았어요`, mark: stamp('무료', '걸어서 10분') },
  red: { small: 'AI 답에 빨간펜', big: '맛집 답에<br><span class="pen">주차가 없네!</span>', line: `무료 주차장 말이 ${H.missed}번 빠졌어요`, mark: `<div class="q">${live.regions.jeonju.places.filter((p) => p.quotes?.[0]?.text && p.quotes[0].text.length < 56 && freeNear(p, live.regions.jeonju.lots)).slice(0, 1).map((p) => `<b>${esc(p.short)}</b>${esc(p.quotes[0].text.replace(`${p.short}: `, ''))}<i>^ ${esc(redFill(p, live.regions.jeonju.lots, today).main)}</i>`).join('')}<small>전주 맛집 추천해 줘, ${esc(shortAi(live.regions.jeonju.places[0].quotes[0].ai))} 답</small></div>` },
  duel: { small: '운전자와 동승자', big: '맛집 갈 때<br><span>누구 운으로 댈까?</span>', line: '돈이 덜 드는 쪽이 이겨요', mark: stamp('승?', '진 사람이 커피') },
  method: { small: '재미로 뽑고, 자료로 정해요', big: '대길과 흉은<br><span>요금과 거리로 찍어요</span>', line: '방향은 날마다 바뀌는 재미용 규칙이에요', mark: stamp('방법', '이렇게 뽑아요') },
  help: { small: '가 봤더니 꽉 찼을 때', big: '안 되면<br><span>이렇게 해 보세요</span>', line: '표마다 다음으로 갈 주차장이 적혀 있어요', mark: stamp('도움', '다음에 할 일') },
};
for (const r of REGIONS) {
  const { places, lots } = live.regions[r.id];
  jobs[`r-${r.id}`] = { small: `AI가 추천한 ${r.name} 맛집 10곳`, big: `${r.name} 맛집,<br><span>차는 어디에 댈까</span>`, line: '가까운 주차장과 2시간 요금을 모았어요', mark: stamp(r.name, '맛집 주차') };
  for (const p of places) {
    const near = lotsNear(p, lots, today);
    jobs[placeKey(p)] = { small: `AI 추천 ${r.name} 맛집 ${p.rank}위`, big: `${esc(p.short)} 갈 때<br><span>차는 어디에 댈까</span>`, line: near.length ? `둘레 주차장 ${near.length}곳, 제일 가까운 곳은 걸어서 ${walk(near[0].minutes)}` : '둘레 주차장을 확인하고 있어요', mark: stamp('?', '오늘의 운') };
  }
}
const dir = new URL('static/og/', root);
await mkdir(dir, { recursive: true });
for (const f of await readdir(dir)) if (!jobs[f.replace('.png', '')]) await rm(new URL(f, dir));
const browser = await pw.chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ['--no-sandbox', '--no-zygote', '--headless=shell', '--font-render-hinting=none'] } : {});
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
for (const [name, j] of Object.entries(jobs)) {
  await page.setContent(`<style>${css}</style>${card({ foot, ...j })}`);
  await page.screenshot({ path: new URL(`${name}.png`, dir).pathname });
}
for (const n of [180, 512]) {
  await page.setViewportSize({ width: n, height: n });
  await page.setContent(`<style>*{margin:0}svg{display:block;width:100vw;height:100vh}</style>${await readFile(new URL('static/icon.svg', root), 'utf8')}`);
  await page.screenshot({ path: new URL(`static/icon-${n}.png`, root).pathname });
}
await browser.close();
console.log(`공유 그림 ${Object.keys(jobs).length}개`);
