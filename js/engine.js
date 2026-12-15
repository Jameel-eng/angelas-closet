// ─────────────────────────────────────────────────────────────
//  The stylist engine.
//  1) Hard rules REJECT any combination that a stylist would never
//     put together (dress-code clashes, season clashes, pattern
//     overload, color clashes, too many colors, socks with sandals…).
//  2) Every surviving outfit is scored with color theory + classic
//     menswear/womenswear pairings, and the reasons are recorded.
//  3) Looks are picked with weighted randomness among the very best,
//     skipping recently shown looks, so results stay fresh.
// ─────────────────────────────────────────────────────────────
import { COLORS, color, typeOf, formalityOf, hueDist } from './catalog.js?v=20261215184510';

const CLASSIC = [
  ['navy', 'khaki'], ['navy', 'beige'], ['navy', 'camel'], ['navy', 'white'], ['navy', 'grey'], ['navy', 'lightgrey'], ['navy', 'cream'],
  ['white', 'lightdenim'], ['white', 'denim'], ['white', 'darkdenim'], ['black', 'white'], ['black', 'grey'], ['black', 'camel'],
  ['charcoal', 'white'], ['charcoal', 'lightgrey'], ['charcoal', 'skyblue'], ['olive', 'white'], ['olive', 'beige'], ['olive', 'khaki'],
  ['olive', 'black'], ['olive', 'cream'], ['olive', 'darkdenim'], ['burgundy', 'grey'], ['burgundy', 'navy'], ['burgundy', 'beige'],
  ['burgundy', 'darkdenim'], ['burgundy', 'cream'], ['camel', 'white'], ['camel', 'denim'], ['camel', 'darkdenim'], ['brown', 'cream'],
  ['brown', 'white'], ['brown', 'denim'], ['brown', 'beige'], ['skyblue', 'navy'], ['skyblue', 'khaki'], ['skyblue', 'beige'], ['skyblue', 'grey'],
  ['grey', 'white'], ['lightgrey', 'darkdenim'], ['cream', 'darkdenim'], ['forest', 'khaki'], ['forest', 'beige'], ['forest', 'cream'],
  ['rust', 'cream'], ['rust', 'darkdenim'], ['rust', 'olive'], ['mustard', 'navy'], ['mustard', 'darkdenim'], ['mustard', 'grey'],
  ['pink', 'navy'], ['pink', 'grey'], ['pink', 'white'], ['pink', 'lightdenim'], ['lavender', 'white'], ['lavender', 'grey'],
  ['mint', 'white'], ['mint', 'navy'], ['teal', 'beige'], ['teal', 'white'], ['red', 'navy'], ['red', 'white'], ['red', 'black'],
  ['royal', 'white'], ['royal', 'grey'], ['green', 'white'], ['green', 'navy'], ['yellow', 'navy'], ['yellow', 'white'],
  ['orange', 'navy'], ['orange', 'white'], ['purple', 'grey'], ['hotpink', 'black'], ['black', 'darkdenim'], ['black', 'lightgrey'],
];
const CLASSIC_SET = new Set(CLASSIC.flatMap(([a, b]) => [a + '|' + b, b + '|' + a]));
const EXPLICIT_CLASH = new Set(['red|pink', 'red|hotpink', 'hotpink|orange', 'pink|orange', 'red|rust', 'hotpink|rust', 'purple|orange', 'royal|purple']
  .flatMap(p => { const [a, b] = p.split('|'); return [a + '|' + b, b + '|' + a]; }));
const BROWNISH = new Set(['brown', 'camel', 'beige', 'khaki', 'rust']);
const COOL_BOTTOMS = new Set(['navy', 'grey', 'lightgrey', 'charcoal', 'khaki', 'beige', 'olive', 'lightdenim', 'denim', 'darkdenim']);

const lab = k => color(k).label.toLowerCase();
const isChroma = k => color(k).fam === 'chroma';

// Relationship of two chromatic colors
function chromaRelation(a, b) {
  if (a === b) return 'same';
  if (EXPLICIT_CLASH.has(a + '|' + b)) return 'clash';
  const A = color(a), B = color(b), d = hueDist(A.h, B.h);
  const muted = A.muted || B.muted;
  if (d < 35) return 'analogous';
  if (d >= 140) return 'complementary';
  if (d < 75) return (Math.abs(A.l - B.l) > 0.25 || muted) ? 'near' : 'clash';
  return muted ? 'triad' : 'clash';
}

// ── evaluate a complete outfit ─────────────────────────────
// look = { hat, base, mid, outer, bottom, socks, shoes } (items or null)
export function evaluate(look) {
  const reasons = [];
  const add = (pts, text) => { if (text) reasons.push({ pts, text }); return pts; };
  const { hat, base, mid, outer, bottom, socks, shoes } = look;
  const clothes = [base, mid, outer, bottom].filter(Boolean);
  const core = [...clothes, shoes].filter(Boolean);
  const all = [hat, ...core, socks].filter(Boolean);
  const T = i => typeOf(i.type);
  const has = (pred) => all.some(i => pred(T(i), i));
  const reject = (why) => ({ ok: false, why });

  // 1. structure
  if (!bottom || !shoes || !(base || mid)) return reject('incomplete');
  if (mid && !base && !T(mid).solo) return reject('cardigan needs a top under it');

  // 2. dress code
  const fs = core.map(formalityOf);
  const fmax = Math.max(...fs), fmin = Math.min(...fs);
  const spread = fmax - fmin;
  if (spread > 2) return reject('dress codes clash');
  const favg = fs.reduce((a, b) => a + b, 0) / fs.length;
  if (hat && Math.abs(formalityOf(hat) - favg) > 1.5) return reject('hat does not fit the dress code');
  if (hat && hat.type !== 'fedora' && (fmax >= 4.5 || (outer && ['coat', 'blazer', 'suitjacket'].includes(outer.type) && formalityOf(shoes) >= 4))) return reject('casual hat with tailoring');
  if (socks && Math.abs(formalityOf(socks) - formalityOf(shoes)) > 2) return reject('socks do not fit the shoes');
  const sporty = core.filter(i => T(i).sport).length;
  if (sporty && fmax >= 3.5) return reject('sportswear with tailoring');

  // 3. season / temperature
  if (has(t => t.hot) && has(t => t.cold)) return reject('summer and winter pieces mixed');
  if (T(bottom).hot && T(shoes).noShorts) return reject('shorts with boots/dress shoes');
  if (T(bottom).hot && outer && T(outer).w >= 3) return reject('shorts under a heavy jacket');
  if (T(bottom).hot && mid && T(mid).w >= 3) return reject('sweater with shorts');
  if (T(bottom).hot && mid && outer) return reject('too many layers for shorts');
  if (base && T(base).hot && outer && formalityOf(outer) >= 4) return reject('tank top under tailoring');
  if (T(shoes).noSocks && socks) return reject('socks with sandals');
  if (T(shoes).noSocks && ((mid && T(mid).w >= 3) || (outer && T(outer).w >= 3) || T(bottom).w >= 3)) return reject('sandals with warm layers');
  if (T(shoes).noSocks && ['joggers', 'sweatpants'].includes(bottom.type) && shoes.type === 'sandals') return reject('sandals with joggers');
  if (socks && T(bottom).hot && !['anklesocks', 'sportsocks', 'crewsocks'].includes(socks.type)) return reject('dress socks with shorts');
  if (socks && T(bottom).hot && !['sneakers', 'runners'].includes(shoes.type)) return reject('socks with shorts need sneakers');
  if (socks && socks.type === 'dresssocks' && formalityOf(shoes) < 3.5) return reject('dress socks with casual shoes');
  if (socks && ['white', 'cream', 'lightgrey'].includes(socks.color) && !['sneakers', 'runners'].includes(shoes.type)) return reject('white socks only with sneakers');
  if (['sandals', 'slides'].includes(shoes.type) && ['trousers', 'suittrousers'].includes(bottom.type)) return reject('sandals with trousers');
  if (shoes.type === 'heels' && ['joggers', 'sweatpants', 'athshorts', 'cargo'].includes(bottom.type)) return reject('heels with sweats');
  if (mid && mid.type === 'hoodie' && outer && ['blazer', 'suitjacket'].includes(outer.type)) return reject('hoodie under a blazer');
  if (socks && formalityOf(shoes) >= 4 && ['white', 'cream', 'lightgrey'].includes(socks.color)) return reject('white socks with dress shoes');

  // 4. patterns
  const patterned = clothes.filter(i => (i.pattern || 'solid') !== 'solid');
  if (patterned.length > 1) return reject('too many patterns');

  // 5. colors
  const mains = core.map(i => i.color);
  if (hat) mains.push(hat.color);
  const chromaMains = [...new Set(mains.filter(isChroma))];
  const families = [];
  for (const c of chromaMains) if (!families.some(f => hueDist(color(f).h, color(c).h) < 20)) families.push(c);
  if (families.length > 2) return reject('too many colors');
  const seconds = patterned.map(i => i.color2).filter(Boolean).filter(isChroma);
  const allChroma = [...new Set([...families, ...seconds])];
  if (allChroma.length > 3) return reject('too many colors');
  for (let i = 0; i < allChroma.length; i++)
    for (let j = i + 1; j < allChroma.length; j++)
      if (chromaRelation(allChroma[i], allChroma[j]) === 'clash') return reject(`${lab(allChroma[i])} clashes with ${lab(allChroma[j])}`);
  const upper = outer || mid || base;
  const topInner = mid || base;
  // matching top and bottom in the same bright color = costume
  if (isChroma(upper.color) && upper.color === bottom.color) return reject('same bright color top and bottom');
  // denim on denim must be different washes
  const denimTop = clothes.filter(i => i !== bottom && color(i.color).fam === 'denim');
  if (denimTop.some(i => i.color === bottom.color) && color(bottom.color).fam === 'denim') return reject('identical denim top and bottom');
  // chromatic shoes must echo something
  if (isChroma(shoes.color) && ![...clothes, hat, socks].filter(Boolean).some(i => i.color === shoes.color || i.color2 === shoes.color ||
      (isChroma(i.color) && hueDist(color(i.color).h, color(shoes.color).h) < 25))) {
    if (!color(shoes.color).muted) return reject('loud shoes with nothing to echo');
  }

  // ───────────── scoring ─────────────
  let score = 44;
  const U = color(upper.color), B = color(bottom.color), S = color(shoes.color);

  // contrast between top and bottom
  const dl = Math.abs(U.l - B.l);
  const allBlack = core.every(i => ['black', 'charcoal'].includes(i.color));
  const tonal = core.every(i => ['earth', 'neutral'].includes(color(i.color).fam)) && core.every(i => !['black', 'charcoal'].includes(i.color));
  if (allBlack) score += add(9, 'Head-to-toe black — sharp, confident, effortless');
  else if (dl > 0.38) score += add(7, `Crisp light/dark contrast between the ${lab(upper.color)} top and ${lab(bottom.color)} bottom`);
  else if (dl > 0.18) score += add(5, 'Balanced contrast keeps the silhouette defined');
  else if (tonal && dl <= 0.18) score += add(4, 'Tonal dressing — soft shades of the same family look expensive');
  else score -= 6;

  // classic pairings
  let classics = 0;
  const pairs = [[upper.color, bottom.color]];
  if (outer) pairs.push([outer.color, topInner.color]);
  if (mid && base) pairs.push([mid.color, base.color]);
  for (const [a, b] of pairs) {
    if (classics < 2 && CLASSIC_SET.has(a + '|' + b)) {
      classics++;
      score += add(7, `${color(a).label} × ${lab(b)} is a timeless pairing`);
    }
  }

  // color story
  if (families.length === 0) score += add(4, 'A refined neutral palette — calm and versatile');
  else if (families.length === 1) score += add(8, `One ${lab(families[0])} accent against neutrals — the stylist's golden rule`);
  else {
    const rel = chromaRelation(families[0], families[1]);
    if (rel === 'analogous' || rel === 'same') score += add(6, `${color(families[0]).label} and ${lab(families[1])} sit side by side on the color wheel`);
    else if (rel === 'complementary') score += add(color(families[0]).muted || color(families[1]).muted ? 6 : 2, `${color(families[0]).label} and ${lab(families[1])} are complementary — a bold, balanced contrast`);
    else score += 1;
  }
  if (core.filter(i => i.color === 'navy').length && core.filter(i => i.color === 'black').length) score -= 5;
  if (clothes.some(i => i.color === 'black') && clothes.some(i => i.color === 'brown')) score -= 4;

  // patterns
  if (patterned.length === 1) {
    const p = patterned[0];
    const echo = p.color2 && [...core, hat, socks].filter(Boolean).find(i => i !== p && i.color === p.color2);
    if (echo) score += add(7, `The ${lab(p.color2)} in the ${typeOf(p.type).label.toLowerCase()} is picked up by the ${typeOf(echo.type).label.toLowerCase()}`);
    else if (core.filter(i => i !== p).every(i => !isChroma(i.color))) score += add(4, `The ${typeOf(p.type).label.toLowerCase()} pattern shines against plain pieces`);
    if (p.pattern === 'graphic' && formalityOf(outer || p) >= 4) score -= 3;
  }

  // layering
  if (outer) {
    const inner = color(topInner.color);
    if (outer.color === topInner.color) score -= 4;
    else if (Math.abs(color(outer.color).l - inner.l) > 0.2) score += add(4, `The ${typeOf(outer.type).label.toLowerCase()} layers over the ${lab(topInner.color)} with real depth`);
    else score += 1;
  }

  // dress code coherence
  if (spread <= 1) score += add(6, 'Every piece speaks the same dress code');
  else if (outer && formalityOf(outer) >= 4 && bottom.type === 'jeans') score += add(4, 'High-low mix: tailored on top, relaxed below');

  // shoes
  const shoeEcho = [...clothes, hat].filter(Boolean).find(i => i.color === shoes.color);
  if (shoes.type === 'sneakers' && ['white', 'cream'].includes(shoes.color)) score += add(5, 'Clean white sneakers ground the whole look');
  else if (shoeEcho && shoes.color !== bottom.color) score += add(4, `The shoes echo the ${lab(shoes.color)} ${typeOf(shoeEcho.type).label.toLowerCase()}`);
  if (BROWNISH.has(shoes.color) && COOL_BOTTOMS.has(bottom.color)) score += add(5, `${S.label} shoes with ${lab(bottom.color)} — a classic warm/cool balance`);
  if (BROWNISH.has(shoes.color) && ['black', 'charcoal'].includes(bottom.color) && formalityOf(shoes) >= 4) score -= 8;
  if (['black'].includes(shoes.color) && ['black', 'charcoal', 'grey', 'navy'].includes(bottom.color)) score += 2;
  const clothesF = clothes.map(formalityOf).reduce((a, b) => a + b, 0) / clothes.length;
  if (Math.abs(formalityOf(shoes) - clothesF) <= 0.75) score += add(3, 'Shoes match the formality of the outfit');
  if (shoes.color === bottom.color && B.l < 0.3 && formalityOf(shoes) >= 4) score += add(2, 'Dark shoes continue the line of the trousers');

  // socks
  if (socks) {
    if (socks.color === bottom.color || socks.color === shoes.color) score += add(3, `Socks bridge the ${lab(bottom.color)} and the shoes`);
    else if (isChroma(socks.color) && ![...clothes, hat].filter(Boolean).some(i => i.color === socks.color || i.color2 === socks.color)) score -= 5;
    else if (socks.type === 'sportsocks' && !T(shoes).sport && shoes.type !== 'sneakers') score -= 3;
  }

  // hat
  if (hat) {
    const tie = [...core, socks].filter(Boolean).find(i => i.color === hat.color || i.color2 === hat.color);
    if (tie) score += add(4, `The ${lab(hat.color)} ${typeOf(hat.type).label.toLowerCase()} ties back to the ${typeOf(tie.type).label.toLowerCase()}`);
    else if (isChroma(hat.color)) score -= 6; else score -= 1;
  }

  score = Math.max(55, Math.min(99, Math.round(score)));
  reasons.sort((a, b) => b.pts - a.pts);
  return { ok: true, score, reasons: reasons.map(r => r.text), formality: favg };
}

// ── generation ─────────────────────────────────────────────
const OCCASIONS = {
  any: () => true,
  casual: f => f <= 3.1,
  smart: f => f >= 2.7 && f <= 4.2,
  formal: f => f >= 3.9,
  sport: (f, look) => f <= 2.2 && Object.values(look).some(i => i && (typeOf(i.type).sport || ['hoodie', 'joggers', 'sweatpants', 'runners', 'athshorts', 'sweatshirt'].includes(i.type))),
};
const WEATHER = {
  any: () => true,
  hot: t => !t.cold && t.w <= 2 && t.role !== 'outer' && t.role !== 'mid',
  mild: t => t.w <= 4 && !(t.cold && t.role === 'hat'),
  cold: t => !t.hot,
};

const sig = look => ['hat', 'base', 'mid', 'outer', 'bottom', 'socks', 'shoes'].map(k => look[k]?.id || '-').join('.');
const coreSig = look => ['base', 'mid', 'outer', 'bottom', 'shoes'].map(k => look[k]?.id || '-').join('.');
const pick = arr => arr[Math.floor(Math.random() * arr.length)];

export function whatsMissing(items) {
  const roles = new Set(items.map(i => typeOf(i.type).role));
  const miss = [];
  if (!roles.has('base') && !items.some(i => typeOf(i.type).solo)) miss.push('a top (t-shirt, shirt, sweater…)');
  if (!roles.has('bottom')) miss.push('a bottom (jeans, pants, shorts…)');
  if (!roles.has('shoes')) miss.push('a pair of shoes');
  return miss;
}

export function generate(items, opts = {}) {
  const { occasion = 'any', weather = 'any', anchorId = null, count = 6, recent = [], minScore = 68 } = opts;
  const wOK = WEATHER[weather] || WEATHER.any;
  const usable = items.filter(i => wOK(typeOf(i.type)) || i.id === anchorId);
  const by = r => usable.filter(i => typeOf(i.type).role === r);
  const hats = by('hat'), bases = by('base'), mids = by('mid'), outers = by('outer'),
        bottoms = by('bottom'), socks = by('socks'), shoes = by('shoes');

  // upper-body combinations
  const uppers = [];
  for (const b of bases) uppers.push({ base: b });
  for (const m of mids) if (typeOf(m.type).solo) uppers.push({ mid: m });
  for (const b of bases) for (const m of mids) uppers.push({ base: b, mid: m });
  for (const b of bases) for (const o of outers) uppers.push({ base: b, outer: o });
  for (const m of mids) if (typeOf(m.type).solo) for (const o of outers) uppers.push({ mid: m, outer: o });
  if (bases.length * mids.length * outers.length < 600)
    for (const b of bases) for (const m of mids) for (const o of outers) uppers.push({ base: b, mid: m, outer: o });

  let filteredUppers = uppers;
  if (weather === 'cold') filteredUppers = uppers.filter(u => u.mid || u.outer);
  const total = filteredUppers.length * bottoms.length * shoes.length;
  if (!total) return { looks: [], tried: 0 };

  const cores = [];
  const MAX = 9000;
  if (total <= MAX) {
    for (const u of filteredUppers) for (const b of bottoms) for (const s of shoes) cores.push({ ...u, bottom: b, shoes: s });
  } else {
    const seen = new Set();
    for (let n = 0; n < MAX * 1.3 && cores.length < MAX; n++) {
      const c = { ...pick(filteredUppers), bottom: pick(bottoms), shoes: pick(shoes) };
      const k = coreSig(c); if (seen.has(k)) continue; seen.add(k); cores.push(c);
    }
  }

  const occ = OCCASIONS[occasion] || OCCASIONS.any;
  const has = (look, id) => Object.values(look).some(i => i && i.id === id);
  let valid = [];
  for (const c of cores) {
    if (anchorId && !has(c, anchorId)) continue;
    const r = evaluate(c);
    if (!r.ok || !occ(r.formality, c)) continue;
    valid.push({ look: c, ...r });
  }
  if (!valid.length) return { looks: [], tried: cores.length };

  // accessorize the strongest cores: socks first, then an optional hat
  valid.sort((a, b) => b.score - a.score);
  const top = valid.slice(0, 400);
  for (const v of top) {
    if (socks.length && !typeOf(v.look.shoes.type).noSocks) {
      let best = null;
      for (const s of socks) {
        const r = evaluate({ ...v.look, socks: s });
        if (r.ok && (!best || r.score > best.r.score)) best = { s, r };
      }
      if (best && best.r.score >= v.score - 1) Object.assign(v, best.r, { look: { ...v.look, socks: best.s } });
    }
    const anchorIsHat = anchorId && hats.some(h => h.id === anchorId);
    if (hats.length && (anchorIsHat || Math.random() < 0.45)) {
      const options = [];
      for (const h of hats) {
        const r = evaluate({ ...v.look, hat: h });
        if (r.ok && r.score >= v.score) options.push({ h, r });
      }
      if (options.length) {
        const o = pick(options);
        Object.assign(v, o.r, { look: { ...v.look, hat: o.h } });
      }
    }
  }
  if (anchorId) valid = valid.filter(v => has(v.look, anchorId));
  else valid = top;

  // weighted random selection among the best, avoiding repeats & near-duplicates
  valid.forEach(v => { v.sig = sig(v.look); v.jitter = v.score + Math.random() * 3; });
  valid.sort((a, b) => b.jitter - a.jitter);
  const best = valid[0].score;
  if (best < minScore) return { looks: [], tried: cores.length, valid: valid.length, belowBar: true };
  const floor = Math.max(minScore, best - 12);
  const recentSet = new Set(recent);
  let pool = valid.filter(v => v.score >= floor && !recentSet.has(v.sig));
  if (pool.length < count) pool = valid.filter(v => v.score >= Math.max(minScore, Math.min(floor, best - 18)));
  if (!pool.length) pool = valid.filter(v => v.score >= minScore);

  const chosen = [];
  const overlap = (a, b) => ['base', 'mid', 'outer', 'bottom', 'shoes'].filter(k => a[k] && b[k] && a[k].id === b[k].id).length;
  for (let pass = 0; pass < 3 && chosen.length < count; pass++) {
    const maxOverlap = [1, 2, 4][pass];
    const candidates = pool.filter(v => !chosen.includes(v));
    while (chosen.length < count && candidates.length) {
      const weights = candidates.map(v => Math.exp((v.score - best) / 4));
      let r = Math.random() * weights.reduce((a, b) => a + b, 0), idx = 0;
      while (r > weights[idx]) r -= weights[idx++];
      const v = candidates.splice(Math.min(idx, candidates.length - 1), 1)[0];
      if (anchorId ? chosen.every(c => overlap(c.look, v.look) <= maxOverlap + 1) : chosen.every(c => overlap(c.look, v.look) <= maxOverlap)) chosen.push(v);
    }
  }
  chosen.sort((a, b) => b.score - a.score);
  return { looks: chosen.map(v => ({ ...v, name: lookName(v) })), tried: cores.length, valid: valid.length };
}

// Which items go best with a given piece
export function bestPartners(items, anchorId, n = 8) {
  const { looks } = generate(items, { anchorId, count: 30 });
  const tally = new Map();
  for (const l of looks) for (const i of Object.values(l.look)) {
    if (!i || i.id === anchorId) continue;
    tally.set(i.id, (tally.get(i.id) || 0) + l.score);
  }
  return [...tally.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([id]) => items.find(i => i.id === id));
}

const ADJ = {
  sport: ['Active', 'Off-Duty', 'Sprint', 'Track'],
  casual: ['Weekend', 'Easy', 'Sunday', 'Downtown', 'Golden Hour', 'Off-Duty'],
  smart: ['Gallery', 'Modern', 'Uptown', 'Studio', 'Café', 'Atelier'],
  formal: ['Evening', 'Grand', 'Soirée', 'Black-Tie', 'Midnight', 'Gala'],
};
function lookName(v) {
  const f = v.formality;
  const set = f <= 1.8 ? ADJ.sport : f <= 3 ? ADJ.casual : f <= 4 ? ADJ.smart : ADJ.formal;
  const l = v.look;
  const hero = [l.outer, l.mid, l.base, l.bottom].filter(Boolean).find(i => COLORS[i.color]?.fam === 'chroma') || l.outer || l.mid || l.base;
  return `${pick(set)} ${color(hero.color).mood}`;
}
