import { defineConfig, type Plugin } from 'vite';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeFile, mkdir, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';

const here = dirname(fileURLToPath(import.meta.url));
const { decompRoot: getDecompRoot } = createRequire(import.meta.url)('./scripts/lib/decomp-root.cjs');
const decompRoot = getDecompRoot();
const memoryRoot = resolve(here, '.dev-reports');

/** Dev-only plugin for Claude helpers (= sub-agent audit + debug):
 *  - POST /__dev/audit-reports/<filename>.md  → writes to .dev-reports/<filename>
 *  - GET  /__decomp/<path>                    → reads a decomp source file
 *  Skipped in prod (= vite build). No risk of collision with app routes. */
function claudeDevHelpersPlugin(): Plugin {
  return {
    name: 'claude-dev-helpers',
    apply: 'serve',
    configureServer(server) {
      // Relay "which game instance has focus" (harness/m4a/audio-arbiter.ts).
      // BroadcastChannel does not cross two browsers (app pane ⟷ Chrome
      // user) → the server rebroadcasts to ALL HMR clients; the emitter
      // self-filters by id. Bug "2 BGM": two instances were sounding together.
      server.ws.on('m4a:audio-focus', (data) => {
        server.ws.send('m4a:audio-focus', data);
      });
      server.middlewares.use(async (req, res, next) => {
        if (!req.url) return next();

        // POST /__dev/audit-reports/<filename> → save to memory/
        if (req.method === 'POST' && req.url.startsWith('/__dev/audit-reports/')) {
          const filename = req.url.slice('/__dev/audit-reports/'.length).split('?')[0];
          if (!/^[a-zA-Z0-9_.-]+\.md$/.test(filename)) {
            res.statusCode = 400;
            return res.end('invalid filename');
          }
          let body = '';
          req.setEncoding('utf-8');
          req.on('data', (chunk) => { body += chunk; });
          req.on('end', async () => {
            try {
              if (!existsSync(memoryRoot)) await mkdir(memoryRoot, { recursive: true });
              const target = join(memoryRoot, filename);
              await writeFile(target, body, 'utf-8');
              console.log(`[claude-dev-helpers] saved audit report → ${target}`);
              res.statusCode = 200;
              res.end(JSON.stringify({ saved: target, bytes: body.length }));
            } catch (e) {
              res.statusCode = 500;
              res.end(String(e));
            }
          });
          return;
        }

        // GET /__decomp/<path> → read decomp file
        if (req.method === 'GET' && req.url.startsWith('/__decomp/')) {
          const reqPath = req.url.slice('/__decomp/'.length).split('?')[0];
          if (reqPath.includes('..')) {
            res.statusCode = 400;
            return res.end('no traversal');
          }
          try {
            const target = join(decompRoot, reqPath);
            const content = await readFile(target, 'utf-8');
            res.setHeader('Content-Type', 'text/plain; charset=utf-8');
            res.statusCode = 200;
            return res.end(content);
          } catch (e) {
            res.statusCode = 404;
            return res.end(String(e));
          }
        }

        return next();
      });
    },
  };
}

export default defineConfig({
  plugins: [claudeDevHelpersPlugin()],
  build: {
    rollupOptions: {
      input: {
        main: resolve(here, 'index.html')
      }
    }
  },
  server: {
    port: 5173,
    open: '/'
  }
});
