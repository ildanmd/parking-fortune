// 서버 없이 여는 파일 하나짜리 미리보기를 만든다: node scripts/preview.mjs 저장할경로.html
import { readFile, writeFile } from 'node:fs/promises';
import { render } from '../src/view.js';
import { REGIONS } from '../src/regions.js';
import { context, regionData, shell } from './build.mjs';

const src = (f) => readFile(new URL(`../src/${f}`, import.meta.url), 'utf8');
const strip = (s) => s.replace(/^import .*$/gm, '').replace(/^export \{.*\};?$/gm, '').replace(/^export (?=const|function|async)/gm, '');
const wrap = [];
const names = { luck: 'ELEMENTS,DIRECTIONS,dayPillar,directionOf,luckyDigit,luckyNumbers,weekdayOf,todayInKorea,toKey,parseDate,readBirthday', regions: 'MEASURED,REGIONS,CHECKING,LACKING,regionOf,TOTAL', parking: 'measure,lotsNear,drawFortune,duel', view: 'render,paths,placeKey' };
for (const f of ['luck', 'regions', 'parking', 'view']) wrap.push(`const {${names[f]}} = (() => {\n${strip(await src(f + '.js'))}\nreturn {${names[f]}};\n})();`);
wrap.push(`(() => {\n${strip(await src('app.js'))}\n})();`);
const safe = (s) => s.replace(/<\/(script)/gi, '<\\/$1');
const html = shell(render('home', context(REGIONS[0], null, { href: (p) => '#' + p })), {
  head: `<style>\n${await src('style.css')}</style>`,
  foot: `<script type="module">\nglobalThis.__PREVIEW__ = true;\nglobalThis.__DATA__ = ${safe(JSON.stringify(regionData))};\n${safe(wrap.join('\n'))}\n</script>`,
});
await writeFile(process.argv[2], html);
console.log(`미리보기를 만들었어요: ${process.argv[2]}`);
