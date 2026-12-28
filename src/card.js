// 뽑은 표를 그림 한 장(1080x1350)으로 그린다. 서버에 보내지 않고 브라우저 안에서만 만든다.
import { DIRECTIONS, ELEMENTS, luckyNumbers } from './luck.js';
import { FEELS, costText, walk, when, won } from './view.js';

const SANS = '"IBM Plex Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
const MONO = `"IBM Plex Mono", ${SANS}`;
const INK = '#111', BLUE = '#0047ab', RED = '#c43a2b', PAPER = '#fafaf8', SOFT = '#5a5a55';

export async function drawCard({ f, place, region, no }) {
  const W = 1080, H = 1350, L = 110, R = W - 110;
  const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const g = canvas.getContext('2d');
  await Promise.all([`700 40px "IBM Plex Sans KR"`, `400 40px "IBM Plex Sans KR"`, `700 40px "IBM Plex Mono"`].map((x) => document.fonts.load(x, `${place.short}${f.spot?.lot.name || ''}대길흉평주차`).catch(() => {})));
  const text = (t, x, y, font, color = INK, align = 'left') => { g.font = font; g.fillStyle = color; g.textAlign = align; g.fillText(t, x, y); };
  const fit = (t, max, size, face, weight = 700) => { let s = size; do { g.font = `${weight} ${s}px ${face}`; s -= 2; } while (g.measureText(t).width > max && s > 24); return `${weight} ${s + 2}px ${face}`; };
  const line = (y, dash = []) => { g.setLineDash(dash); g.beginPath(); g.moveTo(L, y); g.lineTo(R, y); g.stroke(); g.setLineDash([]); };

  g.fillStyle = BLUE; g.fillRect(0, 0, W, H);
  g.fillStyle = PAPER; g.fillRect(60, 60, W - 120, H - 120);
  g.fillStyle = BLUE;
  for (const x of [60, W - 60]) { g.beginPath(); g.arc(x, 1060, 28, 0, 7); g.fill(); }
  g.fillRect(L, 110, 76, 76); text('P', L + 38, 168, `700 56px ${SANS}`, '#fff', 'center');
  text('오늘의 주차운', L + 98, 164, `700 42px ${SANS}`);
  text(`NO. ${no}`, R, 162, `400 28px ${MONO}`, SOFT, 'right');
  g.strokeStyle = INK; g.lineWidth = 4; line(214);

  const name = `${region.name} ${place.short}`;
  text(name, L, 300, fit(name, 560, 62, SANS));
  text(`${when(f.date)} · ${ELEMENTS[f.me].name} 기운`, L, 356, `400 34px ${SANS}`, SOFT);
  const dir = DIRECTIONS[f.direction];
  const big = !f.spot ? '빈 점괘' : dir.angle === null ? '제일 가까운 곳' : `${dir.arrow} ${dir.name}`;
  text(big, L, 530, fit(big, 560, 130, SANS), BLUE);
  if (f.spot) text(f.spot.lot.name, L, 620, fit(f.spot.lot.name, R - L, 58, SANS));

  g.save(); // 도장
  g.translate(835, 350); g.rotate(0.07); g.strokeStyle = RED; g.lineWidth = 8; g.fillStyle = PAPER;
  g.fillRect(-125, -100, 250, 200); g.strokeRect(-125, -100, 250, 200);
  text(f.grade, 0, 28, `700 ${f.grade.length > 2 ? 58 : 96}px ${SANS}`, RED, 'center');
  g.lineWidth = 3; g.beginPath(); g.moveTo(-110, 48); g.lineTo(110, 48); g.stroke();
  text(FEELS[f.grade], 0, 84, `700 30px ${SANS}`, RED, 'center');
  g.restore();

  g.lineWidth = 2; g.strokeStyle = '#b9b9b4';
  const facts = [...(f.spot ? [['걷는 시간', walk(f.spot.minutes)], ['2시간 요금', won(f.spot.won)]] : []), ['재미로 보는 행운 번호', luckyNumbers(f.date).join(', ') + '번 칸']];
  facts.forEach(([k, v], i) => { const y = 712 + i * 80; text(k, L, y, `400 36px ${SANS}`, SOFT); text(v, R, y, `700 44px ${MONO}`, INK, 'right'); line(y + 26); });
  g.fillStyle = INK; g.fillRect(L, 924, R - L, 92);
  text(costText(f), W / 2, 983, fit(costText(f), R - L - 40, 44, SANS), '#fff', 'center');
  g.strokeStyle = '#6d6d67'; g.lineWidth = 3; line(1060, [12, 10]);
  text('내 표도 뽑아 보기', L, 1122, `700 38px ${SANS}`);
  text(location.host, L, 1168, fit(location.host, R - L, 34, MONO, 400), BLUE);
  text('출처: GenRank.com · 전국주차장정보표준데이터', L, 1214, `400 26px ${SANS}`, SOFT);
  text('등록된 자료예요. 실시간 빈자리는 보여주지 않아요.', L, 1250, `400 26px ${SANS}`, RED);
  return new Promise((ok, no2) => canvas.toBlob((b) => (b ? ok(b) : no2(new Error('blob'))), 'image/png'));
}
