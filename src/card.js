// 뽑은 표를 그림 한 장(1080x1350)으로 그린다. 서버에 보내지 않고 브라우저 안에서만 만든다.
import { DIRECTIONS, ELEMENTS, luckyNumbers } from './luck.js';
import { FEELS, costText, firstPicks, penWords, redFill, saidOf, shortAi, walk, weekText, when, won } from './view.js';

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
  const mid = (t, y, font) => { g.font = font; const m = g.measureText(t); text(t, 0, y + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2, font, RED, 'center'); }; // 글자 모양의 한가운데를 y에 맞춘다
  mid(f.grade, -25, `700 ${f.grade.length > 2 ? 62 : 96}px ${SANS}`);
  g.lineWidth = 3; g.beginPath(); g.moveTo(-110, 48); g.lineTo(110, 48); g.stroke();
  mid(FEELS[f.grade], 72, `700 30px ${SANS}`);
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

/** AI 답 한 장에 빨간펜을 넣은 그림(1080x1350). 검은 글씨는 AI 답 그대로, 빨간 손글씨는 우리가 채운 말 */
export async function drawRed({ answer, region, lots, today, week }) {
  const W = 1080, H = 1350, L = 104, R = W - 104, PEN = `"Nanum Pen Script", ${SANS}`;
  const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const g = canvas.getContext('2d');
  const list = firstPicks(answer.picks, lots, 3).map((p) => ({ p, q: (p.quotes || []).find((x) => x.ai === answer.ai), words: penWords(redFill(p, lots, today), saidOf(p, answer.ai)) }));
  const all = list.map((x) => `${x.p.short}${x.q?.text || ''}${x.words.join('')}`).join('') + '주차가 빠졌어요!채워 봤어요질문답맛집 추천해 줘';
  await Promise.all(['700 40px "IBM Plex Sans KR"', '400 40px "IBM Plex Sans KR"', '400 60px "Nanum Pen Script"'].map((x) => document.fonts.load(x, all).catch(() => {})));
  const text = (t, x, y, font, color = INK, align = 'left') => { g.font = font; g.fillStyle = color; g.textAlign = align; g.fillText(t, x, y); };
  const fit = (t, max, size, face, weight = 700) => { let s = size; do { g.font = `${weight} ${s}px ${face}`; s -= 2; } while (g.measureText(t).width > max && s > 24); return `${weight} ${s + 2}px ${face}`; };
  /** 낱말 사이에서 줄을 바꾸고, n줄을 넘으면 …로 끝낸다 */
  const wrap = (t, max, n) => {
    const lines = ['']; let cut = false;
    for (const w of t.split(' ')) {
      const next = lines.at(-1) ? `${lines.at(-1)} ${w}` : w;
      if (g.measureText(next).width <= max - (lines.length === n ? 40 : 0)) lines[lines.length - 1] = next;
      else if (lines.length < n) lines.push(w); else { cut = true; break; }
    }
    if (cut) lines[lines.length - 1] += ' …';
    return lines;
  };
  g.fillStyle = BLUE; g.fillRect(0, 0, W, H);
  g.fillStyle = '#fff'; g.fillRect(50, 50, W - 100, H - 100);
  g.fillStyle = BLUE; g.fillRect(L, 92, 60, 60); text('P', L + 30, 138, `700 44px ${SANS}`, '#fff', 'center');
  text('오늘의 주차운', L + 78, 135, `700 34px ${SANS}`);
  text('AI 답에 빨간펜', R, 134, `400 30px ${SANS}`, SOFT, 'right');
  const quiet = !answer.said && !answer.talks;
  const head = `${shortAi(answer.ai)}의 ${region.name} 맛집 답,`;
  text(head, L, 238, fit(head, R - L, 62, SANS));
  g.save(); g.translate(L, 348); g.rotate(-0.025); text(quiet ? '주차가 빠졌어요!' : '주차를 채워 봤어요', 0, 0, `400 116px ${PEN}`, RED); g.restore();
  g.strokeStyle = INK; g.lineWidth = 3; g.strokeRect(L, 380, R - L, 58);
  text(`질문  ${region.name} 맛집 추천해 줘`, L + 20, 419, `400 29px ${SANS}`); text(`답  ${shortAi(answer.ai)}`, R - 20, 419, `400 29px ${SANS}`, INK, 'right');
  list.forEach(({ p, q, words }, i) => {
    const y = 488 + (3 - list.length) * 60 + i * 220;
    text(`${i + 1}. ${p.short}`, L, y, `700 34px ${SANS}`);
    g.font = `400 27px ${SANS}`;
    wrap(q?.text ? q.text + (q.cut ? ' …' : '') : '이름만 나왔어요', R - L - 40, 2).forEach((t, k) => text(t, L + 40, y + 43 + k * 36, `400 27px ${SANS}`));
    g.save(); g.translate(L + 40, y + 134); g.rotate(-0.012);
    g.strokeStyle = RED; g.lineWidth = 5; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(12, -16, 20, -34); g.quadraticCurveTo(30, -14, 44, -4); g.stroke();
    text(words[0], 60, 2, fit(words[0], R - L - 110, 62, PEN, 400), RED);
    text(words[1], 60, 38, fit(words[1], R - L - 110, 44, PEN, 400), RED); g.restore();
    if (i < list.length - 1) { g.strokeStyle = '#b9b9b4'; g.lineWidth = 2; g.beginPath(); g.moveTo(L, y + 182); g.lineTo(R, y + 182); g.stroke(); }
  });
  const sum = answer.free ? `${answer.picks.length}곳 중 ${answer.free}곳, 10분 안에 무료 주차장` : `${answer.picks.length}곳에 가까운 주차장을 채웠어요`;
  g.fillStyle = INK; g.fillRect(L, 1118, R - L, 70); text(sum, W / 2, 1165, fit(sum, R - L - 40, 36, SANS), '#fff', 'center');
  text(location.host, L, 1224, `700 25px ${MONO}`, BLUE);
  text(`출처: GenRank.com ${weekText(week)} 주 답, 전국주차장정보표준데이터`, L, 1254, `400 22px ${SANS}`, SOFT);
  text('질문에서 주차를 묻지는 않았어요. 실시간 빈자리는 보여주지 않아요.', L, 1282, `400 22px ${SANS}`, SOFT);
  return new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error('blob'))), 'image/png'));
}
