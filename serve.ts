// Tiny static server for game/ (Node 22, standard library only), a dev
// convenience for play-testing: `node serve.ts` serves game/ on
// http://localhost:8080. Nothing here is part of the entry's grading.
import { createReadStream, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('./game', import.meta.url)));
const args = process.argv.slice(2);
const portIndex = args.indexOf('--port');
const requested = portIndex === -1 ? 8080 : Number(args[portIndex + 1]);
const port = Number.isInteger(requested) && requested > 0 && requested < 65536 ? requested : 8080;

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
};

createServer((request, response) => {
  const urlPath = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname);
  const filePath = resolve(join(root, normalize(urlPath).replace(/^(\.\.[/\\])+/, '')));
  if (!filePath.startsWith(root + sep) && filePath !== root) {
    response.writeHead(403);
    response.end('forbidden');
    return;
  }
  let target = filePath;
  try {
    if (statSync(target).isDirectory()) target = join(target, 'index.html');
    const stream = createReadStream(target);
    response.writeHead(200, { 'Content-Type': MIME[extname(target)] ?? 'application/octet-stream' });
    stream.pipe(response);
  } catch {
    response.writeHead(404);
    response.end('not found');
  }
}).listen(port, () => {
  console.log(`NEON HARVEST dev server: http://localhost:${port}/`);
});
