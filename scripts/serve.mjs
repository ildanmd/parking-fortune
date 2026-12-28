// 내 컴퓨터에서 열어 보는 작은 서버: http://localhost:4173 (Worker와 같은 코드로 답한다)
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from './build.mjs';
import { respond } from '../src/site.js';

const values = await build();
const site = fileURLToPath(new URL('../site', import.meta.url));
const types = { '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const port = Number(process.env.PORT) || 4173;
// TODAY=2027-01-02처럼 주면 그날의 화면을 볼 수 있다
const now = () => (process.env.TODAY ? new Date(`${process.env.TODAY}T03:00:00Z`) : new Date());
createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${port}`);
  try {
    const answer = respond(url, values.bundled, { ...values, now: now() });
    if (answer) { res.writeHead(answer.status, Object.fromEntries(answer.headers)).end(await answer.text()); return; }
    const body = await readFile(join(site, normalize(decodeURIComponent(url.pathname))));
    res.writeHead(200, { 'content-type': types[extname(url.pathname)] || 'application/octet-stream' }).end(body);
  } catch (e) {
    res.writeHead(e.code === 'ENOENT' ? 404 : 500, { 'content-type': 'text/plain; charset=utf-8' }).end(e.code === 'ENOENT' ? '없는 파일이에요.' : e.stack);
  }
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port} 에서 열어 보세요.`));
