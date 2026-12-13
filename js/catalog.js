// ─────────────────────────────────────────────────────────────
//  Catalog: garment types, colors, patterns and illustrations
// ─────────────────────────────────────────────────────────────

// role: hat | base | mid | outer | bottom | socks | shoes
// f = formality (1 sporty … 5 formal), w = warmth (0 hot … 5 very warm)
export const TYPES = {
  // ── TOP · hats
  cap:          { cat: 'top', role: 'hat', label: 'Cap', f: 2, w: 1, icon: 'cap', group: 'Hats' },
  beanie:       { cat: 'top', role: 'hat', label: 'Beanie', f: 2, w: 4, icon: 'beanie', cold: true, group: 'Hats' },
  bucket:       { cat: 'top', role: 'hat', label: 'Bucket hat', f: 2, w: 1, icon: 'bucket', group: 'Hats' },
  fedora:       { cat: 'top', role: 'hat', label: 'Fedora', f: 4, w: 2, icon: 'fedora', group: 'Hats' },
  // ── TOP · base layer
  tshirt:       { cat: 'top', role: 'base', label: 'T-shirt', f: 2, w: 1, icon: 'tshirt', group: 'Tops' },
  longsleeve:   { cat: 'top', role: 'base', label: 'Long-sleeve tee', f: 2, w: 2, icon: 'longsleeve', group: 'Tops' },
  tank:         { cat: 'top', role: 'base', label: 'Tank top', f: 1, w: 0, icon: 'tank', hot: true, group: 'Tops' },
  polo:         { cat: 'top', role: 'base', label: 'Polo', f: 3, w: 1, icon: 'polo', group: 'Tops' },
  shirt:        { cat: 'top', role: 'base', label: 'Shirt', f: 3, w: 1, icon: 'shirt', group: 'Tops' },
  dressshirt:   { cat: 'top', role: 'base', label: 'Dress shirt', f: 4.5, w: 1, icon: 'shirt', group: 'Tops' },
  blouse:       { cat: 'top', role: 'base', label: 'Blouse', f: 3.5, w: 1, icon: 'blouse', group: 'Tops' },
  jersey:       { cat: 'top', role: 'base', label: 'Sports jersey', f: 1, w: 1, icon: 'tshirt', sport: true, group: 'Tops' },
  // ── TOP · mid layer
  sweater:      { cat: 'top', role: 'mid', label: 'Sweater', f: 3, w: 3, icon: 'sweater', solo: true, group: 'Layers' },
  sweatshirt:   { cat: 'top', role: 'mid', label: 'Sweatshirt', f: 2, w: 3, icon: 'sweater', solo: true, group: 'Layers' },
  hoodie:       { cat: 'top', role: 'mid', label: 'Hoodie', f: 1.5, w: 3, icon: 'hoodie', solo: true, group: 'Layers' },
  cardigan:     { cat: 'top', role: 'mid', label: 'Cardigan', f: 3, w: 2, icon: 'cardigan', solo: false, group: 'Layers' },
  // ── TOP · outerwear
  denimjacket:  { cat: 'top', role: 'outer', label: 'Denim jacket', f: 2.5, w: 2, icon: 'jacket', group: 'Outerwear' },
  bomber:       { cat: 'top', role: 'outer', label: 'Bomber jacket', f: 2.5, w: 3, icon: 'jacket', group: 'Outerwear' },
  leatherjacket:{ cat: 'top', role: 'outer', label: 'Leather jacket', f: 3, w: 3, icon: 'jacket', group: 'Outerwear' },
  overshirt:    { cat: 'top', role: 'outer', label: 'Overshirt', f: 2.5, w: 2, icon: 'shirt', group: 'Outerwear' },
  blazer:       { cat: 'top', role: 'outer', label: 'Blazer', f: 4.5, w: 2, icon: 'blazer', group: 'Outerwear' },
  suitjacket:   { cat: 'top', role: 'outer', label: 'Suit jacket', f: 5, w: 2, icon: 'blazer', group: 'Outerwear' },
  coat:         { cat: 'top', role: 'outer', label: 'Coat', f: 4, w: 4, icon: 'coat', cold: true, group: 'Outerwear' },
  puffer:       { cat: 'top', role: 'outer', label: 'Puffer', f: 2, w: 5, icon: 'puffer', cold: true, group: 'Outerwear' },
  // ── BOTTOM
  jeans:        { cat: 'bottom', role: 'bottom', label: 'Jeans', f: 2.5, w: 2, icon: 'pants', group: 'Bottoms' },
  chinos:       { cat: 'bottom', role: 'bottom', label: 'Chinos', f: 3, w: 2, icon: 'pants', group: 'Bottoms' },
  trousers:     { cat: 'bottom', role: 'bottom', label: 'Trousers', f: 4, w: 2, icon: 'pants', group: 'Bottoms' },
  suittrousers: { cat: 'bottom', role: 'bottom', label: 'Suit trousers', f: 5, w: 2, icon: 'pants', group: 'Bottoms' },
  cargo:        { cat: 'bottom', role: 'bottom', label: 'Cargo pants', f: 2, w: 2, icon: 'pants', group: 'Bottoms' },
  joggers:      { cat: 'bottom', role: 'bottom', label: 'Joggers', f: 1.5, w: 2, icon: 'joggers', group: 'Bottoms' },
  sweatpants:   { cat: 'bottom', role: 'bottom', label: 'Sweatpants', f: 1, w: 3, icon: 'joggers', sport: true, group: 'Bottoms' },
  shorts:       { cat: 'bottom', role: 'bottom', label: 'Shorts', f: 2, w: 0, icon: 'shorts', hot: true, group: 'Bottoms' },
  athshorts:    { cat: 'bottom', role: 'bottom', label: 'Sport shorts', f: 1, w: 0, icon: 'shorts', hot: true, sport: true, group: 'Bottoms' },
  skirt:        { cat: 'bottom', role: 'bottom', label: 'Skirt', f: 3, w: 1, icon: 'skirt', group: 'Bottoms' },
  // ── BOTTOM · socks
  crewsocks:    { cat: 'bottom', role: 'socks', label: 'Crew socks', f: 2, w: 1, icon: 'socks', group: 'Socks' },
  anklesocks:   { cat: 'bottom', role: 'socks', label: 'Ankle socks', f: 2, w: 1, icon: 'socks', group: 'Socks' },
  dresssocks:   { cat: 'bottom', role: 'socks', label: 'Dress socks', f: 4, w: 1, icon: 'socks', group: 'Socks' },
  sportsocks:   { cat: 'bottom', role: 'socks', label: 'Sport socks', f: 1, w: 1, icon: 'socks', sport: true, group: 'Socks' },
  // ── SHOES
  sneakers:     { cat: 'shoes', role: 'shoes', label: 'Sneakers', f: 2.5, w: 2, icon: 'sneakers', group: 'Shoes' },
  runners:      { cat: 'shoes', role: 'shoes', label: 'Running shoes', f: 1, w: 2, icon: 'sneakers', sport: true, group: 'Shoes' },
  boots:        { cat: 'shoes', role: 'shoes', label: 'Boots', f: 3, w: 4, icon: 'boots', noShorts: true, group: 'Shoes' },
  chelsea:      { cat: 'shoes', role: 'shoes', label: 'Chelsea boots', f: 3.5, w: 3, icon: 'chelsea', noShorts: true, group: 'Shoes' },
  loafers:      { cat: 'shoes', role: 'shoes', label: 'Loafers', f: 4, w: 2, icon: 'loafers', group: 'Shoes' },
  dressshoes:   { cat: 'shoes', role: 'shoes', label: 'Dress shoes', f: 5, w: 2, icon: 'dressshoes', noShorts: true, group: 'Shoes' },
  heels:        { cat: 'shoes', role: 'shoes', label: 'Heels', f: 4.5, w: 1, icon: 'heels', group: 'Shoes' },
  sandals:      { cat: 'shoes', role: 'shoes', label: 'Sandals', f: 1.5, w: 0, icon: 'sandals', hot: true, noSocks: true, group: 'Shoes' },
  slides:       { cat: 'shoes', role: 'shoes', label: 'Slides', f: 1, w: 0, icon: 'slides', hot: true, noSocks: true, group: 'Shoes' },
};

export const CATEGORIES = [
  { key: 'top', label: 'Top', hint: 'Hats, shirts, sweaters & jackets' },
  { key: 'bottom', label: 'Bottom', hint: 'Pants, shorts, skirts & socks' },
  { key: 'shoes', label: 'Shoes', hint: 'Sneakers, boots, dress shoes…' },
];

// fam: neutral | earth | denim | navy | chroma
export const COLORS = {
  black:      { label: 'Black', hex: '#151517', fam: 'neutral', mood: 'Noir' },
  charcoal:   { label: 'Charcoal', hex: '#3a3f47', fam: 'neutral', mood: 'Graphite' },
  grey:       { label: 'Grey', hex: '#8d9096', fam: 'neutral', mood: 'Slate' },
  lightgrey:  { label: 'Light grey', hex: '#cfd1d4', fam: 'neutral', mood: 'Mist' },
  white:      { label: 'White', hex: '#f6f6f3', fam: 'neutral', mood: 'Riviera' },
  cream:      { label: 'Cream', hex: '#efe5cf', fam: 'neutral', mood: 'Linen' },
  beige:      { label: 'Beige', hex: '#d6c2a1', fam: 'earth', mood: 'Dune' },
  khaki:      { label: 'Khaki', hex: '#b3a27a', fam: 'earth', mood: 'Safari' },
  camel:      { label: 'Camel', hex: '#c0955f', fam: 'earth', mood: 'Sahara' },
  brown:      { label: 'Brown', hex: '#6b4429', fam: 'earth', mood: 'Mocha' },
  olive:      { label: 'Olive', hex: '#66703f', fam: 'earth', mood: 'Grove' },
  navy:       { label: 'Navy', hex: '#1e2a47', fam: 'navy', mood: 'Harbor' },
  lightdenim: { label: 'Light denim', hex: '#93b3d3', fam: 'denim', mood: 'Coastal' },
  denim:      { label: 'Mid denim', hex: '#4f71a3', fam: 'denim', mood: 'Indigo' },
  darkdenim:  { label: 'Dark denim', hex: '#26324e', fam: 'denim', mood: 'Raw Indigo' },
  burgundy:   { label: 'Burgundy', hex: '#6e1f2e', fam: 'chroma', mood: 'Bordeaux' },
  red:        { label: 'Red', hex: '#c42b2b', fam: 'chroma', mood: 'Cherry' },
  rust:       { label: 'Rust', hex: '#b2532e', fam: 'chroma', mood: 'Terracotta' },
  orange:     { label: 'Orange', hex: '#e57e35', fam: 'chroma', mood: 'Tangerine' },
  mustard:    { label: 'Mustard', hex: '#d1a128', fam: 'chroma', mood: 'Saffron' },
  yellow:     { label: 'Yellow', hex: '#f1d54b', fam: 'chroma', mood: 'Sunbeam' },
  green:      { label: 'Green', hex: '#2f8a57', fam: 'chroma', mood: 'Verdant' },
  forest:     { label: 'Forest', hex: '#21473a', fam: 'chroma', mood: 'Evergreen' },
  mint:       { label: 'Mint', hex: '#a9e2c8', fam: 'chroma', mood: 'Menthe' },
  teal:       { label: 'Teal', hex: '#167a7a', fam: 'chroma', mood: 'Lagoon' },
  skyblue:    { label: 'Sky blue', hex: '#93c6ee', fam: 'chroma', mood: 'Azure' },
  royal:      { label: 'Royal blue', hex: '#2c4fc0', fam: 'chroma', mood: 'Cobalt' },
  lavender:   { label: 'Lavender', hex: '#bba8e2', fam: 'chroma', mood: 'Lilac' },
  purple:     { label: 'Purple', hex: '#653a96', fam: 'chroma', mood: 'Velvet' },
  pink:       { label: 'Pink', hex: '#f2a9c2', fam: 'chroma', mood: 'Blossom' },
  hotpink:    { label: 'Hot pink', hex: '#df4680', fam: 'chroma', mood: 'Fuchsia' },
};

export const PATTERNS = {
  solid:   { label: 'Solid' },
  stripes: { label: 'Stripes' },
  checks:  { label: 'Checks / plaid' },
  print:   { label: 'Print / floral' },
  graphic: { label: 'Graphic / logo' },
  camo:    { label: 'Camo' },
};

// ── color math ─────────────────────────────────────────────
export function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function rgbToHsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0; const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
  }
  return { h, s, l };
}
function rgbToLab([r, g, b]) {
  const f = c => { c /= 255; return c > 0.04045 ? Math.pow((c + 0.055) / 1.055, 2.4) : c / 12.92; };
  const R = f(r), G = f(g), B = f(b);
  let x = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047;
  let y = (R * 0.2126 + G * 0.7152 + B * 0.0722);
  let z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883;
  const g3 = t => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  x = g3(x); y = g3(y); z = g3(z);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
for (const [k, c] of Object.entries(COLORS)) {
  c.key = k;
  c.rgb = hexToRgb(c.hex);
  Object.assign(c, rgbToHsl(c.rgb));
  c.lab = rgbToLab(c.rgb);
  c.neutral = c.fam !== 'chroma';
  c.muted = c.s < 0.45 || c.l < 0.3 || c.l > 0.76;
}
export function nearestColor(rgb) {
  const lab = rgbToLab(rgb), hsl = rgbToHsl(rgb);
  let best = null, bd = Infinity;
  for (const c of Object.values(COLORS)) {
    let d = (lab[0] - c.lab[0]) ** 2 + (lab[1] - c.lab[1]) ** 2 + (lab[2] - c.lab[2]) ** 2;
    if (hsl.s > 0.25 && c.s > 0.25 && hsl.l > 0.12 && hsl.l < 0.9) d += (hueDist(hsl.h, c.h) / 2.2) ** 2; // keep hue honest (Lab drifts blue→purple)
    if (d < bd) { bd = d; best = c; }
  }
  return best.key;
}
export const color = k => COLORS[k] || COLORS.grey;
export const typeOf = t => TYPES[t] || TYPES.tshirt;
export const formalityOf = item => (item.formality != null ? Number(item.formality) : typeOf(item.type).f);

export function hueDist(a, b) { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; }

// ── illustrations ──────────────────────────────────────────
const LS = 'M34 14 L42 11 Q50 19 58 11 L66 14 L80 24 L90 74 L80 77 L70 40 L70 88 L30 88 L30 40 L20 77 L10 74 L20 24 Z';
const SHAPES = {
  tshirt:     { body: ['M34 14 L42 11 Q50 19 58 11 L66 14 L86 28 L78 41 L70 36 L70 88 L30 88 L30 36 L22 41 L14 28 Z'], lines: ['M42 11 Q50 19 58 11', 'M30 36 L30 50', 'M70 36 L70 50'] },
  longsleeve: { body: [LS], lines: ['M42 11 Q50 19 58 11', 'M12 68 L22 70', 'M88 68 L78 70'] },
  tank:       { body: ['M38 10 L44 10 Q50 26 56 10 L62 10 Q62 28 70 34 L70 88 L30 88 L30 34 Q38 28 38 10 Z'], lines: ['M44 10 Q50 26 56 10'] },
  polo:       { body: ['M34 14 L42 11 Q50 19 58 11 L66 14 L86 28 L78 41 L70 36 L70 88 L30 88 L30 36 L22 41 L14 28 Z'], lines: ['M42 11 L46 21 L50 15 L54 21 L58 11', 'M50 15 L50 32'], dots: [[50, 24], [50, 30]] },
  shirt:      { body: [LS], lines: ['M42 11 L46 21 L50 14 L54 21 L58 11', 'M50 14 L50 88', 'M12 68 L22 70', 'M88 68 L78 70'], dots: [[52, 30], [52, 44], [52, 58], [52, 72]] },
  blouse:     { body: [LS], lines: ['M42 11 L50 26 L58 11', 'M30 60 Q50 66 70 60'] },
  sweater:    { body: [LS], lines: ['M42 11 Q50 19 58 11', 'M40 13 Q50 23 60 13', 'M30 82 L70 82', 'M12 68 L22 70', 'M88 68 L78 70'] },
  hoodie:     { body: [LS, 'M38 15 Q34 1 50 1 Q66 1 62 15 Q50 22 38 15 Z'], lines: ['M38 60 L62 60 L66 78 L34 78 Z', 'M46 18 L45 32', 'M54 18 L55 32', 'M30 84 L70 84'] },
  cardigan:   { body: [LS], lines: ['M42 11 L50 42 L50 88', 'M42 11 L50 42 L58 11', 'M30 84 L70 84'], dots: [[53, 50], [53, 62], [53, 74]] },
  jacket:     { body: [LS], lines: ['M42 11 L38 24 L46 22 L50 14', 'M58 11 L62 24 L54 22 L50 14', 'M50 14 L50 88', 'M34 50 L44 50', 'M56 50 L66 50', 'M30 82 L70 82'] },
  blazer:     { body: [LS], lines: ['M42 11 L44 38 L50 54 L56 38 L58 11', 'M44 26 L40 30 L44 38', 'M56 26 L60 30 L56 38', 'M50 54 L50 88', 'M34 70 L42 70', 'M58 40 L64 40'], dots: [[52, 62], [52, 72]] },
  coat:       { body: ['M34 12 L42 9 Q50 14 58 9 L66 12 L80 22 L90 80 L80 83 L72 42 L74 97 L26 97 L28 42 L20 83 L10 80 L20 22 Z'], lines: ['M42 9 L44 36 L50 48 L56 36 L58 9', 'M44 24 L39 28 L44 36', 'M56 24 L61 28 L56 36', 'M50 48 L50 97'], dots: [[46, 58], [54, 58], [46, 70], [54, 70], [46, 82], [54, 82]] },
  puffer:     { body: [LS], lines: ['M42 11 L50 14 L58 11', 'M50 14 L50 88', 'M30 30 L70 30', 'M30 46 L70 46', 'M30 62 L70 62', 'M30 78 L70 78', 'M18 40 L26 38', 'M82 40 L74 38', 'M14 58 L24 56', 'M86 58 L76 56'] },
  pants:      { body: ['M28 8 L72 8 L76 92 L56 92 L50 34 L44 92 L24 92 Z'], lines: ['M28 15 L72 15', 'M50 15 L50 32', 'M32 15 Q36 24 30 26', 'M68 15 Q64 24 70 26'] },
  joggers:    { body: ['M28 8 L72 8 L71 84 L73 92 L56 92 L56 84 L50 34 L44 84 L44 92 L27 92 L29 84 Z'], lines: ['M28 15 L72 15', 'M29 84 L44 84', 'M56 84 L71 84', 'M46 15 L45 24', 'M54 15 L55 24'] },
  shorts:     { body: ['M26 20 L74 20 L80 70 L56 72 L50 44 L44 72 L20 70 Z'], lines: ['M26 27 L74 27', 'M50 27 L50 42'] },
  skirt:      { body: ['M32 14 L68 14 L84 82 Q50 90 16 82 Z'], lines: ['M32 21 L68 21', 'M42 21 L36 84', 'M58 21 L64 84', 'M50 21 L50 86'] },
  socks:      { body: ['M38 8 L58 8 L58 56 L78 66 Q90 72 84 84 L48 86 Q35 84 38 70 Z'], lines: ['M38 16 L58 16', 'M38 20 L58 20'] },
  sneakers:   { body: ['M8 64 Q10 46 22 44 L38 42 Q46 54 62 54 L84 60 Q94 64 94 72 L94 74 L8 74 Z'], sole: 'M8 74 L94 74 L94 80 Q50 84 8 80 Z', soleColor: '#f4f2ee', lines: ['M40 46 L46 52', 'M36 48 L42 54', 'M32 50 L38 56', 'M60 58 Q74 66 88 64'] },
  boots:      { body: ['M26 8 L54 8 L56 54 L80 60 Q94 64 94 76 L94 80 L24 80 Z'], sole: 'M24 80 L94 80 L94 87 L24 87 Z', soleColor: '#2a1e17', lines: ['M28 16 L52 16', 'M40 20 L46 26 M38 28 L46 34 M38 36 L46 42 M38 44 L48 50'] },
  chelsea:    { body: ['M28 8 L54 8 L56 54 L80 60 Q94 64 94 76 L94 80 L26 80 Z'], sole: 'M26 80 L94 80 L94 86 L26 86 Z', soleColor: '#2a1e17', lines: ['M40 10 Q36 30 42 50 Q48 30 44 10'] },
  loafers:    { body: ['M6 68 Q10 54 28 55 L56 52 Q74 54 88 62 Q96 66 94 74 L8 76 Z'], sole: 'M8 76 L94 74 L94 79 L8 81 Z', soleColor: '#2a1e17', lines: ['M34 58 Q46 52 60 56', 'M40 60 L56 58'] },
  dressshoes: { body: ['M6 68 Q10 54 28 55 L56 52 Q74 54 88 62 Q96 66 94 74 L8 76 Z'], sole: 'M8 76 L94 74 L94 79 L8 81 Z', soleColor: '#1b1411', lines: ['M30 58 Q40 50 56 56', 'M36 54 L44 58', 'M40 52 L48 57', 'M70 60 Q80 62 88 66'] },
  heels:      { body: ['M12 72 Q18 52 38 58 L72 50 Q88 48 90 58 L88 64 L42 70 Q34 70 30 76 Z'], sole: 'M30 76 L34 70 L40 70 L36 92 L32 92 Z', soleColor: '#151517', lines: ['M44 60 Q60 54 74 54'] },
  sandals:    { body: ['M16 62 Q30 44 46 60 Z', 'M50 60 Q62 40 76 58 Z'], sole: 'M8 70 Q8 62 20 62 L84 60 Q94 62 92 70 Q50 78 8 70 Z', soleColor: '#c9a27a', lines: [] },
  slides:     { body: ['M18 62 Q24 40 60 42 Q72 44 72 60 Z'], sole: 'M8 70 Q8 62 20 62 L84 60 Q94 62 92 70 Q50 78 8 70 Z', soleColor: '#e9e6e1', lines: [] },
  cap:        { body: ['M18 60 Q20 26 50 24 Q80 26 82 60 Z', 'M50 58 L96 63 Q93 72 52 68 Z'], lines: ['M50 24 L50 60', 'M34 30 Q40 44 38 60', 'M66 30 Q60 44 62 60'], dots: [[50, 24]] },
  beanie:     { body: ['M20 70 Q18 24 50 20 Q82 24 80 70 Z', 'M18 60 L82 60 L82 78 L18 78 Z', 'M50 6 m-8 0 a8 8 0 1 0 16 0 a8 8 0 1 0 -16 0'], lines: ['M26 62 L26 76 M34 62 L34 76 M42 62 L42 76 M50 62 L50 76 M58 62 L58 76 M66 62 L66 76 M74 62 L74 76'] },
  bucket:     { body: ['M28 58 Q30 26 50 24 Q70 26 72 58 Z', 'M8 66 Q50 46 92 66 Q50 76 8 66 Z'], lines: ['M29 52 Q50 46 71 52'] },
  fedora:     { body: ['M28 58 Q24 28 50 32 Q76 28 72 58 Z', 'M4 62 Q50 46 96 62 Q50 72 4 62 Z'], lines: ['M50 32 L50 44', 'M28 52 Q50 46 72 52'] },
};

let svgSeq = 0;
export function garmentSVG(item, { cls = '' } = {}) {
  const t = typeOf(item.type);
  const shp = SHAPES[t.icon] || SHAPES.tshirt;
  const c = color(item.color);
  const c2 = color(item.color2 || (c.l > 0.55 ? 'navy' : 'white'));
  const id = 'g' + (++svgSeq);
  const dark = c.l < 0.35;
  const lineCol = dark ? 'rgba(255,255,255,.28)' : 'rgba(0,0,0,.22)';
  const bodyPath = shp.body.map(d => `<path d="${d}"/>`).join('');
  let pat = '';
  const p = item.pattern || 'solid';
  if (p === 'stripes') pat = `<pattern id="${id}p" width="7" height="7" patternUnits="userSpaceOnUse"><rect width="7" height="2.6" fill="${c2.hex}"/></pattern>`;
  else if (p === 'checks') pat = `<pattern id="${id}p" width="12" height="12" patternUnits="userSpaceOnUse"><rect width="12" height="4" fill="${c2.hex}" opacity=".55"/><rect width="4" height="12" fill="${c2.hex}" opacity=".55"/><rect x="8" width="1" height="12" fill="${c2.hex}" opacity=".8"/></pattern>`;
  else if (p === 'print') pat = `<pattern id="${id}p" width="14" height="14" patternUnits="userSpaceOnUse"><circle cx="4" cy="4" r="2.4" fill="${c2.hex}"/><circle cx="11" cy="11" r="1.6" fill="${c2.hex}" opacity=".8"/><circle cx="11" cy="3" r="1" fill="${c2.hex}" opacity=".6"/></pattern>`;
  else if (p === 'camo') pat = `<pattern id="${id}p" width="30" height="30" patternUnits="userSpaceOnUse"><path d="M2 6 Q10 0 14 8 Q10 14 2 6Z M18 18 Q26 12 29 22 Q22 28 18 18Z M4 22 Q8 18 12 24 Q6 28 4 22Z" fill="${c2.hex}" opacity=".7"/></pattern>`;
  const overlay = pat ? `<rect width="100" height="100" fill="url(#${id}p)" clip-path="url(#${id}c)"/>` : '';
  const graphic = p === 'graphic' && ['top'].includes(t.cat)
    ? `<g clip-path="url(#${id}c)"><circle cx="50" cy="44" r="9" fill="none" stroke="${c2.hex}" stroke-width="3"/><path d="M44 44 L50 38 L56 44 L50 50Z" fill="${c2.hex}"/></g>` : '';
  const sole = shp.sole ? `<path d="${shp.sole}" fill="${shp.soleColor}"/>` : '';
  const lines = (shp.lines || []).map(d => `<path d="${d}"/>`).join('');
  const dots = (shp.dots || []).map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.3"/>`).join('');
  return `<svg class="garment ${cls}" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <defs>${pat}
    <clipPath id="${id}c">${bodyPath}</clipPath>
    <linearGradient id="${id}s" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".28"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></linearGradient>
  </defs>
  ${sole}
  <g fill="${c.hex}">${bodyPath}</g>
  ${overlay}${graphic}
  <rect width="100" height="100" fill="url(#${id}s)" clip-path="url(#${id}c)"/>
  <g fill="none" stroke="${lineCol}" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round">${lines}</g>
  <g fill="${lineCol}">${dots}</g>
</svg>`;
}
