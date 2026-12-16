// ─────────────────────────────────────────────────────────────
//  On-device clothing recognition (free, private, offline after
//  the first download). Uses Marqo-FashionSigLIP, a vision model
//  trained on fashion photos, running in the browser via
//  onnxruntime-web. It reads the photo and picks the closest
//  garment type, color and pattern from the app's own catalog.
// ─────────────────────────────────────────────────────────────
const ORT = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/';
const BASE = new URL('../ai/', import.meta.url).href;
const MODEL = BASE + 'vision.onnx';
const CACHE = 'atelier-ai-v1';

let ready = null;
let progressCb = null;

function loadScript(src) {
  return new Promise((res, rej) => {
    if (window.ort) return res();
    const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s);
  });
}

async function fetchModel() {
  let cache = null;
  try { cache = await caches.open(CACHE); const hit = await cache.match(MODEL); if (hit) return new Uint8Array(await hit.arrayBuffer()); } catch {}
  const r = await fetch(MODEL);
  if (!r.ok) throw new Error('model ' + r.status);
  const total = +r.headers.get('content-length') || 95741929;
  const reader = r.body.getReader(); const parts = []; let got = 0;
  for (;;) {
    const { done, value } = await reader.read(); if (done) break;
    parts.push(value); got += value.length; progressCb?.(Math.min(1, got / total));
  }
  const buf = new Uint8Array(got); let o = 0; for (const p of parts) { buf.set(p, o); o += p.length; }
  try { await cache?.put(MODEL, new Response(buf, { headers: { 'content-type': 'application/octet-stream' } })); } catch {}
  return buf;
}

export function warmup(onProgress) {
  if (onProgress) progressCb = onProgress;
  if (ready) return ready;
  ready = (async () => {
    await loadScript(ORT + 'ort.min.js');
    const ort = window.ort;
    ort.env.wasm.wasmPaths = ORT;
    ort.env.wasm.numThreads = 1;
    const [model, keys, bin] = await Promise.all([
      fetchModel(),
      fetch(BASE + 'labels.json').then(r => r.json()),
      fetch(BASE + 'labels.bin').then(r => r.arrayBuffer()),
    ]);
    const session = await ort.InferenceSession.create(model, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
    const D = 768, M = new Float32Array(bin);
    const groups = { T: [], C: [], P: [] };
    keys.forEach((k, i) => groups[k[0]].push({ key: k.slice(2), v: M.subarray(i * D, i * D + D) }));
    return { ort, session, groups };
  })();
  ready.catch(() => { ready = null; });
  return ready;
}

export const isCached = async () => { try { return !!(await (await caches.open(CACHE)).match(MODEL)); } catch { return false; } };

function pixels(img) {
  const S = 224, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const cx = cv.getContext('2d', { willReadFrequently: true });
  cx.imageSmoothingQuality = 'high';
  cx.fillStyle = '#fff'; cx.fillRect(0, 0, S, S);
  cx.drawImage(img, 0, 0, S, S); // squash, as the model was trained
  const d = cx.getImageData(0, 0, S, S).data, out = new Float32Array(3 * S * S);
  for (let i = 0; i < S * S; i++) {
    out[i] = d[i * 4] / 127.5 - 1; out[S * S + i] = d[i * 4 + 1] / 127.5 - 1; out[2 * S * S + i] = d[i * 4 + 2] / 127.5 - 1;
  }
  return out;
}

function rank(list, e) {
  const sc = list.map(({ key, v }) => { let s = 0; for (let i = 0; i < v.length; i++) s += v[i] * e[i]; return { key, s }; });
  const mx = Math.max(...sc.map(x => x.s));
  let z = 0; for (const x of sc) { x.p = Math.exp((x.s - mx) * 100); z += x.p; }
  for (const x of sc) x.p /= z;
  return sc.sort((a, b) => b.p - a.p);
}

// Returns { type, color, color2, pattern, conf: {type,color,pattern}, top: {...} }
export async function analyze(img) {
  const { ort, session, groups } = await warmup();
  const t = new ort.Tensor('float32', pixels(img), [1, 3, 224, 224]);
  const out = await session.run({ pixel_values: t });
  const e = out[session.outputNames[0]].data;
  let n = 0; for (let i = 0; i < e.length; i++) n += e[i] * e[i]; n = Math.sqrt(n);
  const v = Float32Array.from(e, x => x / n);
  const T = rank(groups.T, v), C = rank(groups.C, v), P = rank(groups.P, v);
  // only call it patterned when the model is clearly sure
  const pat = P[0].key !== 'solid' && P[0].p > 0.55 ? P[0].key : 'solid';
  const color2 = pat === 'solid' ? null : (C.find(c => c.key !== C[0].key) || {}).key || null;
  return { type: T[0].key, color: C[0].key, color2, pattern: pat,
    conf: { type: T[0].p, color: C[0].p, pattern: pat === 'solid' ? (P.find(p => p.key === 'solid')?.p ?? 0) : P[0].p },
    top: { types: T.slice(0, 3), colors: C.slice(0, 3), patterns: P.slice(0, 3) } };
}
