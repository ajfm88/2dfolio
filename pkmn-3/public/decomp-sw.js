/*
 * decomp-sw.js — decomp asset Service Worker (ENGINE, outside 1:1).
 *
 * WHY (complement to harness/runtime/decomp-asset-net.ts): the `window.fetch` interceptor
 * sees ONLY fetch requests. Many PNGs are loaded by Phaser via `img.src`, which
 * BYPASSES window.fetch → no cache, no packs for them (measured: ~100+ req/img cold). A
 * Service Worker intercepts ALL network requests (fetch, img, xhr) at the network level:
 * so it serves the img from the SAME packs (public/decomp/packs.json + *.pack) + a
 * persistent cache. NO game file is touched: the game still loads its URLs 1:1, we divert them.
 *
 * It also unlocks offline persistence. (LAN/tunnel: requires HTTPS = secure context.)
 *
 * Coexistence with the fetch interceptor: the SW sits UNDER the JS layer. The fetch-packed assets
 * are already served by the interceptor (it slices before reaching the network); the SW therefore
 * only sees the img, the individual non-packed files, and the .pack/packs.json (pass-through + cache).
 * Slice is byte-identical (same bytes as the original file).
 */
'use strict';

const CACHE = 'decomp-sw-v1';

/** Stable key = pathname (without query ?_cb) → an asset via localhost/127.0.0.1 shares the key. */
function keyOf(url) {
  try { return new URL(url).pathname; } catch (e) { return url; }
}
function isDecomp(url) {
  return url.indexOf('/decomp/') !== -1 && url.indexOf('/m4a/') === -1;
}
function isPackOrManifest(path) {
  return path.indexOf('/decomp/packs/') !== -1 || path === '/decomp/packs.json';
}
function contentType(path) {
  if (path.endsWith('.png')) return 'image/png';
  if (path.endsWith('.json')) return 'application/json';
  return 'application/octet-stream'; // .bin / .4bpp.bin / .pal / .gbapal
}

// ── Pack index (packs.json v2: {packs:[{url, base, files:[[relName,off,len]]}]}) ──
let _packIndex = null;      // { [assetPath]: [packUrl, offset, length] }
let _packIndexP = null;
function loadPackIndex() {
  if (_packIndex) return Promise.resolve(_packIndex);
  if (!_packIndexP) {
    _packIndexP = (async () => {
      const idx = {};
      try {
        const r = await fetch('/decomp/packs.json');
        if (r.ok) {
          const j = await r.json();
          if (Array.isArray(j.packs)) {
            for (const p of j.packs) for (const f of p.files) idx[p.base + f[0]] = [p.url, f[1], f[2]];
          }
        }
      } catch (e) { /* no packs = normal individual fetch */ }
      _packIndex = idx;
      return idx;
    })();
  }
  return _packIndexP;
}

// ── Memoized pack buffers (1 fetch/pack, reused for all its slices) ──
const _packBuffers = new Map(); // packUrl -> Promise<ArrayBuffer>
function getPack(packUrl) {
  let p = _packBuffers.get(packUrl);
  if (!p) {
    p = (async () => {
      const cache = await caches.open(CACHE);
      const hit = await cache.match(packUrl);
      if (hit) return hit.arrayBuffer();
      const r = await fetch(packUrl); // SW-initiated fetch: does NOT re-trigger this handler (no recursion)
      if (r.ok) { try { await cache.put(packUrl, r.clone()); } catch (e) {} }
      return r.arrayBuffer();
    })();
    _packBuffers.set(packUrl, p);
  }
  return p;
}

async function handle(request) {
  const path = keyOf(request.url);
  const cache = await caches.open(CACHE);
  const hit = await cache.match(path);
  if (hit) return hit;

  // .pack / packs.json: network pass-through + cache (NEVER sliced).
  if (isPackOrManifest(path)) {
    const resp = await fetch(request);
    if (resp.ok) { try { await cache.put(path, resp.clone()); } catch (e) {} }
    return resp;
  }

  // Packed asset? Serve ITS slice.
  const idx = await loadPackIndex();
  const entry = idx[path];
  if (entry) {
    const buf = await getPack(entry[0]);
    const slice = buf.slice(entry[1], entry[1] + entry[2]);
    const resp = new Response(slice, { status: 200, headers: { 'Content-Type': contentType(path) } });
    try { await cache.put(path, resp.clone()); } catch (e) {}
    return resp;
  }

  // Otherwise: network + cache.
  const resp = await fetch(request);
  if (resp.ok) { try { await cache.put(path, resp.clone()); } catch (e) {} }
  return resp;
}

self.addEventListener('install', () => { self.skipWaiting(); });
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    // Purge the old SW cache versions.
    const ks = await caches.keys();
    await Promise.all(ks.filter((k) => k.startsWith('decomp-sw-') && k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || !isDecomp(req.url)) return; // let it through normally (src/, HMR, m4a…)
  e.respondWith(handle(req));
});
