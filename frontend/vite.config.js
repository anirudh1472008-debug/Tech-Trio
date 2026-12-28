import { defineConfig } from 'vite';
import { resolve, extname, sep } from 'node:path';
import { readFile, stat, cp, rm } from 'node:fs/promises';

const engineDir = resolve(import.meta.dirname, '../physics-engine');
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml'
};

function servePhysicsEngine(req, res, next) {
  if (!['GET', 'HEAD'].includes(req.method)) return next();
  const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  const target = pathname.endsWith('/') ? `${pathname}index.html` : pathname;
  const file = resolve(engineDir, `.${target}`);
  const mime = types[extname(file)];
  if (!file.startsWith(engineDir + sep) || !mime) return next();
  stat(file).then(async info => {
    if (!info.isFile()) return next();
    const data = await readFile(file);
    res.writeHead(200, {
      'Content-Type': mime,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff'
    });
    res.end(req.method === 'HEAD' ? undefined : data);
  }).catch(() => { res.statusCode = 404; res.end('Not found'); });
}

function physicsEngine() {
  return {
    name: 'inkalive-physics-engine',
    configureServer(server) {
      server.middlewares.use('/physics-engine', servePhysicsEngine);
    },
    configurePreviewServer(server) {
      server.middlewares.use('/physics-engine', servePhysicsEngine);
    },
    async closeBundle() {
      const dest = resolve(import.meta.dirname, 'dist', 'physics-engine');
      await rm(dest, { recursive: true, force: true });
      await cp(engineDir, dest, { recursive: true });
    }
  };
}

export default defineConfig({
  plugins: [physicsEngine()],
  server: { proxy: { '/api': 'http://127.0.0.1:8000' } }
});
