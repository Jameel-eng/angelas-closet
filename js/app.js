import { api, isCloud } from './store.js';
import { TYPES, CATEGORIES, COLORS, PATTERNS, color, typeOf, garmentSVG, nearestColor } from './catalog.js';
import { generate, bestPartners, whatsMissing } from './engine.js';

// ── tiny helpers ───────────────────────────────────────────
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const app = $('#app');

const I = {
  spark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 5.2L19 10l-5.1 1.8L12 17l-1.9-5.2L5 10l5.1-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/></svg>',
  hanger: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 7.5a2.5 2.5 0 1 1 2.5-2.5c0 1.4-2.5 2-2.5 3.5"/><path d="M12 8.5L2.8 16a1.3 1.3 0 0 0 .8 2.3h16.8a1.3 1.3 0 0 0 .8-2.3z"/></svg>',
  heart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20s-7.5-4.6-9.3-9.2C1.4 7.4 3.7 4 7.2 4c2 0 3.6 1.1 4.8 2.8C13.2 5.1 14.8 4 16.8 4c3.5 0 5.8 3.4 4.5 6.8C19.5 15.4 12 20 12 20z"/></svg>',
  shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z"/><path d="M9 12l2 2 4-4"/></svg>',
  out: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3"/><path d="M10 17l-5-5 5-5M5 12h11"/></svg>',
  shuffle: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/></svg>',
  x: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  camera: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.5"/></svg>',
};
const LOGO = '<svg viewBox="0 0 100 100"><defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffd6a5"/><stop offset=".5" stop-color="#ff9ecf"/><stop offset="1" stop-color="#b69cff"/></linearGradient></defs><path d="M50 10 L60 26 Q50 33 40 26 Z M24 42 L50 30 L76 42 L92 86 L8 86 Z" fill="url(#lg)"/></svg>';

function toast(msg, err) {
  const t = document.createElement('div');
  t.className = 'toast' + (err ? ' err' : ''); t.textContent = msg;
  $('#toasts').append(t); setTimeout(() => t.remove(), 3200);
}
function sparkle(x, y) {
  const cols = ['#ffd6a5', '#ff9ecf', '#b69cff', '#fff'];
  for (let i = 0; i < 26; i++) {
    const s = document.createElement('div'); s.className = 'sparkle';
    const a = Math.random() * Math.PI * 2, d = 60 + Math.random() * 140;
    s.style.cssText = `left:${x}px;top:${y}px;background:${cols[i % 4]};--x:${Math.cos(a) * d}px;--y:${Math.sin(a) * d}px`;
    document.body.append(s); setTimeout(() => s.remove(), 1200);
  }
}
const visual = (item, cls = '') => item.photo ? `<img src="${item.photo}" alt="${esc(item.name)}" loading="lazy">` : garmentSVG(item, { cls });
const itemName = i => i.name || `${color(i.color).label} ${typeOf(i.type).label.toLowerCase()}`;

// ── state ──────────────────────────────────────────────────
const S = {
  user: null, view: 'stylist', owner: null, items: [], looks: [],
  filters: { occasion: 'any', weather: 'any' }, results: [], current: 0, tab: 'all', anchor: null,
};
const isAdmin = () => S.user?.role === 'admin';
const ownerName = () => S.owner || S.user.username;
const viewingOther = () => S.owner && S.owner.toLowerCase() !== S.user.username.toLowerCase();
const recentKey = () => 'atelier.recent.' + ownerName().toLowerCase();
const getRecent = () => { try { return JSON.parse(localStorage.getItem(recentKey())) || []; } catch { return []; } };
const pushRecent = sigs => localStorage.setItem(recentKey(), JSON.stringify([...sigs, ...getRecent()].slice(0, 60)));

async function guard(fn) {
  try { return await fn(); }
  catch (e) {
    if (e.auth) { await api.logout(); S.user = null; renderLogin(); toast(e.message, true); }
    else toast(e.message || 'Something went wrong', true);
    throw e;
  }
}
async function loadCloset() {
  [S.items, S.looks] = await guard(() => Promise.all([api.listItems(S.owner), api.listLooks(S.owner)]));
}

// ── boot ───────────────────────────────────────────────────
(async function boot() {
  if (api.hasSession()) {
    try { S.user = await api.me(); await loadCloset(); return renderShell(); }
    catch { await api.logout(); }
  }
  renderLogin();
})();

// ── login ──────────────────────────────────────────────────
function renderLogin() {
  const demo = [
    { type: 'blazer', color: 'navy' }, { type: 'sneakers', color: 'white' }, { type: 'sweater', color: 'camel' },
  ];
  app.innerHTML = `
  <section class="login">
    <div class="login-hero">
      <div class="brand"><span class="brand-mark">${LOGO}</span>Angela's Closet</div>
      <p class="eyebrow">Your private stylist</p>
      <h1 class="display" style="margin-top:18px">Every piece.<br><em>Perfectly</em> paired.</h1>
      <p>Put your whole closet in one place. Angela's Closet studies color, pattern, season and dress code to style looks that genuinely work — and never the same one twice.</p>
      <div class="floating">${demo.map(d => garmentSVG(d)).join('')}</div>
    </div>
    <div class="login-card glass">
      <p class="eyebrow">Members only</p>
      <h2 class="display" style="margin-top:12px">Welcome back</h2>
      <p class="muted">Sign in to open your closet.</p>
      <form id="loginForm" autocomplete="on">
        <div class="field"><label for="u">Username</label><input class="input" id="u" name="username" autocomplete="username" required autocapitalize="none" spellcheck="false"></div>
        <div class="field"><label for="p">Password</label>
          <div class="pw-wrap"><input class="input" id="p" name="password" type="password" autocomplete="current-password" required><button type="button" id="pwToggle">Show</button></div></div>
        <div class="form-error" id="loginErr"></div>
        <button class="btn btn-primary" type="submit">Open the closet</button>
      </form>
      <p class="login-note">Accounts are created by the administrator only.<br>Ask them for your username and password.</p>
    </div>
  </section>`;
  $('#pwToggle').onclick = e => { const p = $('#p'); p.type = p.type === 'password' ? 'text' : 'password'; e.target.textContent = p.type === 'password' ? 'Show' : 'Hide'; };
  $('#loginForm').onsubmit = async e => {
    e.preventDefault();
    const btn = e.target.querySelector('button[type=submit]');
    btn.disabled = true; btn.innerHTML = '<span class="spinner"></span>';
    try {
      S.user = await api.login($('#u').value, $('#p').value);
      S.owner = null; S.view = 'stylist'; S.results = [];
      await loadCloset();
      renderShell();
      toast(`Welcome, ${S.user.username} ✦`);
    } catch (err) {
      $('#loginErr').textContent = err.message;
      $('.login-card').classList.remove('shake'); void $('.login-card').offsetWidth; $('.login-card').classList.add('shake');
      btn.disabled = false; btn.textContent = 'Open the closet';
    }
  };
}

// ── shell ──────────────────────────────────────────────────
function navItems() {
  const n = [['stylist', 'Stylist', I.spark], ['closet', 'Closet', I.hanger], ['saved', 'Saved', I.heart]];
  if (isAdmin()) n.push(['admin', 'Admin', I.shield]);
  return n;
}
function renderShell() {
  const nav = navItems().map(([k, l, ic]) => `<button data-nav="${k}" class="${S.view === k ? 'on' : ''}">${ic}<span>${l}</span></button>`).join('');
  app.innerHTML = `
  <header class="topbar">
    <div class="brand"><span class="brand-mark">${LOGO}</span>Angela's Closet</div>
    <nav class="nav">${nav}</nav>
    <div class="user-chip">
      <span class="avatar">${esc(S.user.username[0].toUpperCase())}</span>
      <span class="who">${esc(S.user.username)}${isAdmin() ? '<span class="role">Admin</span>' : ''}</span>
      <button id="logout" title="Sign out">${I.out}</button>
    </div>
  </header>
  <main class="view" id="view"></main>
  <nav class="tabbar">${nav}</nav>`;
  $$('[data-nav]').forEach(b => b.onclick = () => go(b.dataset.nav));
  $('#logout').onclick = async () => { await api.logout(); S.user = null; S.owner = null; renderLogin(); };
  renderView();
}
function go(view) {
  S.view = view;
  $$('[data-nav]').forEach(b => b.classList.toggle('on', b.dataset.nav === view));
  window.scrollTo({ top: 0, behavior: 'smooth' });
  renderView();
}
function renderView() {
  const v = $('#view'); if (!v) return;
  v.style.animation = 'none'; void v.offsetWidth; v.style.animation = '';
  ({ stylist: renderStylist, closet: renderCloset, saved: renderSaved, admin: renderAdmin })[S.view]?.(v);
}
function banner() {
  if (!viewingOther()) return '';
  return `<div class="viewing-banner">Viewing <b>${esc(S.owner)}</b>'s closet <button class="btn btn-ghost btn-sm" data-act="back-mine">Back to mine</button></div>`;
}
function bindBanner(v) {
  const b = $('[data-act=back-mine]', v);
  if (b) b.onclick = async () => { S.owner = null; S.results = []; await loadCloset(); renderView(); };
}

// ── stylist ────────────────────────────────────────────────
const OCC = [['any', 'Any'], ['casual', 'Casual'], ['smart', 'Smart'], ['formal', 'Formal'], ['sport', 'Sport']];
const WEA = [['any', 'Any', ''], ['hot', 'Hot', '☀︎'], ['mild', 'Mild', '⛅︎'], ['cold', 'Cold', '❄︎']];

function renderStylist(v) {
  const missing = whatsMissing(S.items);
  const anchor = S.anchor && S.items.find(i => i.id === S.anchor);
  v.innerHTML = `
    <div class="page-head">
      <div><p class="eyebrow">${viewingOther() ? 'Styling for ' + esc(S.owner) : 'Your stylist'}</p>
      <h1 class="display">Today, wear <em>this.</em></h1>${banner()}</div>
    </div>
    ${missing.length ? `
      <div class="glass empty">
        <p class="eyebrow">Almost there</p>
        <h2 class="display">Your closet needs ${missing.length > 1 ? 'a few more pieces' : 'one more piece'}</h2>
        <p class="muted">To style complete outfits, add ${missing.join(', ').replace(/, ([^,]*)$/, ' and $1')}.</p>
        <div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center">
          <button class="btn btn-primary" data-act="add">Add a piece</button>
          ${S.items.length === 0 ? '<button class="btn btn-ghost" data-act="sample">Try a sample wardrobe</button>' : ''}
        </div>
      </div>` : `
      <div class="controls">
        <div class="chip-group"><span>Occasion</span>${OCC.map(([k, l]) => `<button class="chip ${S.filters.occasion === k ? 'on' : ''}" data-occ="${k}">${l}</button>`).join('')}</div>
        <div class="chip-group"><span>Weather</span>${WEA.map(([k, l, ic]) => `<button class="chip ${S.filters.weather === k ? 'on' : ''}" data-wea="${k}">${ic ? ic + ' ' : ''}${l}</button>`).join('')}</div>
        ${anchor ? `<div class="chip-group"><span>Built around</span><button class="chip on" data-act="clear-anchor"><i class="sw" style="background:${color(anchor.color).hex}"></i>${esc(itemName(anchor))} ✕</button></div>` : ''}
      </div>
      <div id="results"></div>`}`;
  bindBanner(v);
  $$('[data-act=add]', v).forEach(b => b.onclick = () => editItem());
  const sb = $('[data-act=sample]', v); if (sb) sb.onclick = addSample;
  $$('[data-occ]', v).forEach(b => b.onclick = () => { S.filters.occasion = b.dataset.occ; style(); renderStylist(v); });
  $$('[data-wea]', v).forEach(b => b.onclick = () => { S.filters.weather = b.dataset.wea; style(); renderStylist(v); });
  const ca = $('[data-act=clear-anchor]', v); if (ca) ca.onclick = () => { S.anchor = null; style(); renderStylist(v); };
  if (!missing.length) {
    if (!S.results.length) renderIntro(); else renderResults();
  }
}
function renderIntro() {
  $('#results').innerHTML = `
    <div class="glass hero-cta">
      <p class="eyebrow">${S.items.length} pieces ready</p>
      <h2 class="display">Let the closet <em>dress you.</em></h2>
      <p class="muted">Every look is checked against color harmony, pattern balance, season and dress code — only combinations that truly work make the cut.</p>
      <button class="btn btn-primary big-cta" id="styleMe">${I.spark} Style me</button>
    </div>`;
  $('#styleMe').onclick = e => { style(); const r = e.target.getBoundingClientRect(); sparkle(r.left + r.width / 2, r.top + r.height / 2); renderResults(); };
}
function style() {
  const { looks } = generate(S.items, { ...S.filters, anchorId: S.anchor, recent: getRecent(), count: 7 });
  S.results = looks; S.current = 0;
  if (looks.length) pushRecent(looks.map(l => l.sig));
}
function lookPieces(look) {
  return ['hat', 'outer', 'mid', 'base', 'bottom', 'socks', 'shoes'].map(k => look[k]).filter(Boolean);
}
function flatlay(look) {
  const tile = (i, d, extra = '') => `<div class="piece" style="animation-delay:${d}ms;${extra}">${visual(i)}<span class="tag">${esc(itemName(i))}</span></div>`;
  const uppers = [look.outer, look.mid, look.base].filter(Boolean);
  let d = 0; const nd = () => (d += 90);
  return `<div class="flatlay" style="display:flex;flex-direction:column;gap:14px">
    ${look.hat ? `<div style="display:flex;justify-content:center">${tile(look.hat, nd(), 'width:34%;aspect-ratio:1.5')}</div>` : ''}
    <div style="display:grid;grid-template-columns:repeat(${uppers.length === 1 ? '1' : uppers.length},1fr);gap:14px;${uppers.length === 1 ? 'width:62%;margin:0 auto' : ''}">${uppers.map(u => tile(u, nd())).join('')}</div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
      ${tile(look.bottom, nd())}
      <div style="display:flex;flex-direction:column;gap:14px">
        ${look.socks ? tile(look.socks, nd(), 'aspect-ratio:auto;flex:1') : ''}
        ${tile(look.shoes, nd(), look.socks ? 'aspect-ratio:auto;flex:1' : '')}
      </div>
    </div>
  </div>`;
}
function wash(look) {
  const cs = lookPieces(look).map(i => color(i.color).hex);
  const pos = ['20% 20%', '80% 25%', '25% 80%', '80% 80%', '50% 50%', '10% 50%', '90% 55%'];
  return cs.map((c, i) => `radial-gradient(circle at ${pos[i % pos.length]}, ${c}cc 0%, transparent 45%)`).join(',');
}
function verdictLabel(s) {
  if (s >= 93) return ['Showstopper', 'This look is a perfect harmony of color and shape.'];
  if (s >= 86) return ['Exceptional', 'Polished, balanced and made to be noticed.'];
  if (s >= 78) return ['Great match', 'A strong, confident combination.'];
  return ['Good match', 'Works well together — easy to wear.'];
}
function renderResults() {
  const box = $('#results'); if (!box) return;
  if (!S.results.length) {
    box.innerHTML = `<div class="glass empty"><p class="eyebrow">No perfect match</p><h2 class="display">Nothing fits these filters — yet</h2>
      <p class="muted">The stylist only shows combinations that truly work. Try another occasion or weather, or add a few more pieces to give it more to play with.</p>
      <button class="btn btn-ghost" data-act="reset">Reset filters</button></div>`;
    $('[data-act=reset]').onclick = () => { S.filters = { occasion: 'any', weather: 'any' }; S.anchor = null; style(); renderStylist($('#view')); };
    return;
  }
  const L = S.results[S.current];
  const [vt, vd] = verdictLabel(L.score);
  const palette = [...new Map(lookPieces(L.look).map(i => [i.color, color(i.color)])).values()];
  box.innerHTML = `
    <div class="stage">
      <div class="glass lookbook"><div class="wash" style="background:${wash(L.look)}"></div>${flatlay(L.look)}</div>
      <div class="glass verdict">
        <div><p class="eyebrow">Look ${S.current + 1} of ${S.results.length}</p><h2 class="display" style="margin-top:10px">${esc(L.name)}</h2></div>
        <div class="score-row"><div class="ring" id="ring"><b>${L.score}<small>%</small></b></div>
          <div class="label"><b>${vt}</b>${vd}</div></div>
        <div class="palette">${palette.map(c => `<div style="background:${c.hex}"><span style="color:${c.l > .55 ? '#111' : '#fff'}">${c.label}</span></div>`).join('')}</div>
        <div><p class="eyebrow" style="margin-bottom:14px">Why it works</p>
          <ul class="reasons">${L.reasons.slice(0, 4).map((r, i) => `<li style="animation-delay:${200 + i * 110}ms">${esc(r)}</li>`).join('')}</ul></div>
        <div class="actions">
          <button class="btn btn-primary" id="again">${I.shuffle} New looks</button>
          <button class="btn btn-ghost" id="saveLook">${I.heart} Save</button>
        </div>
      </div>
    </div>
    ${S.results.length > 1 ? `
    <div class="more-title"><h3>More looks for you</h3><span class="muted">${S.results.length} curated</span></div>
    <div class="mini-grid">${S.results.map((l, i) => miniLook(l, i, i === S.current)).join('')}</div>` : ''}`;
  requestAnimationFrame(() => requestAnimationFrame(() => { const r = $('#ring'); if (r) r.style.setProperty('--p', L.score); }));
  $('#again').onclick = e => { style(); const r = e.currentTarget.getBoundingClientRect(); renderResults(); sparkle(r.left + r.width / 2, r.top); };
  $('#saveLook').onclick = async e => {
    const b = e.currentTarget; b.disabled = true;
    try {
      const rec = await guard(() => api.saveLook(S.owner, { name: L.name, score: L.score, reasons: L.reasons.slice(0, 4), items: Object.fromEntries(Object.entries(L.look).filter(([, i]) => i).map(([k, i]) => [k, i.id])) }));
      S.looks.unshift(rec); b.innerHTML = `${I.heart} Saved`; toast('Look saved to your collection');
      const r = b.getBoundingClientRect(); sparkle(r.left + r.width / 2, r.top);
    } catch { b.disabled = false; }
  };
  $$('.mini[data-i]').forEach(m => m.onclick = () => { S.current = +m.dataset.i; renderResults(); $('.stage').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
}
function miniLook(l, i, active, extra = '') {
  const ps = lookPieces(l.look);
  return `<div class="glass mini ${active ? 'active' : ''}" data-i="${i}" style="animation-delay:${i * 60}ms">
    <div class="mini-lay" style="background:${wash(l.look)}">${ps.slice(0, 6).map(p => `<div>${visual(p)}</div>`).join('')}</div>
    <div class="mini-meta"><b>${esc(l.name)}</b><span class="pill ${l.score >= 90 ? 'grad' : ''}">${l.score}%</span></div>${extra}
  </div>`;
}

// ── closet ─────────────────────────────────────────────────
function renderCloset(v) {
  const counts = { all: S.items.length };
  CATEGORIES.forEach(c => counts[c.key] = S.items.filter(i => typeOf(i.type).cat === c.key).length);
  const list = S.items.filter(i => S.tab === 'all' || typeOf(i.type).cat === S.tab);
  const groups = S.tab === 'all' ? CATEGORIES.map(c => [c.label, list.filter(i => typeOf(i.type).cat === c.key)]).filter(g => g[1].length) : [[null, list]];
  v.innerHTML = `
    <div class="page-head">
      <div><p class="eyebrow">${S.items.length} pieces</p><h1 class="display">${viewingOther() ? esc(S.owner) + "'s" : 'Your'} <em>closet</em></h1>${banner()}</div>
      <button class="btn btn-primary" data-act="add">+ Add piece</button>
    </div>
    <div class="closet-tools">
      <div class="seg">${[['all', 'All'], ...CATEGORIES.map(c => [c.key, c.label])].map(([k, l]) => `<button class="${S.tab === k ? 'on' : ''}" data-tab="${k}">${l}<span class="n">${counts[k]}</span></button>`).join('')}</div>
      ${S.items.length === 0 ? '<button class="btn btn-ghost btn-sm" data-act="sample">✦ Load a sample wardrobe</button>' : ''}
    </div>
    ${groups.map(([label, items]) => `
      ${label ? `<div class="section-label"><span class="eyebrow">${label}</span></div>` : ''}
      <div class="grid">${items.map((it, i) => card(it, i)).join('')}${!label || label === groups[groups.length - 1][0] ? '' : ''}</div>`).join('')}
    <div class="grid" style="margin-top:18px"><button class="card add-card" data-act="add"><span class="plus">+</span><b>Add a piece</b><small class="muted">Photo optional</small></button></div>`;
  bindBanner(v);
  $$('[data-act=add]', v).forEach(b => b.onclick = () => editItem(null, S.tab === 'all' ? null : S.tab));
  $$('[data-tab]', v).forEach(b => b.onclick = () => { S.tab = b.dataset.tab; renderCloset(v); });
  $$('[data-item]', v).forEach(c => c.onclick = () => showItem(S.items.find(i => i.id === c.dataset.item)));
  const sb = $('[data-act=sample]', v); if (sb) sb.onclick = addSample;
}
function card(it, i) {
  const c = color(it.color);
  return `<div class="card" data-item="${it.id}" style="--tint:${c.hex};animation-delay:${Math.min(i, 12) * 40}ms">
    <div class="ph">${visual(it)}</div>
    <div class="meta"><span class="dot" style="background:${c.hex}"></span><div><b>${esc(itemName(it))}</b><small>${typeOf(it.type).label} · ${PATTERNS[it.pattern || 'solid'].label}</small></div></div>
  </div>`;
}

// ── item detail ────────────────────────────────────────────
function modal(html, cls = '') {
  const o = document.createElement('div');
  o.className = 'overlay';
  o.innerHTML = `<div class="glass modal ${cls}"><button class="close" aria-label="Close">${I.x}</button>${html}</div>`;
  document.body.append(o);
  document.body.style.overflow = 'hidden';
  const close = () => { o.remove(); if (!$('.overlay')) document.body.style.overflow = ''; document.removeEventListener('keydown', onKey); };
  const onKey = e => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  o.addEventListener('mousedown', e => { if (e.target === o) close(); });
  $('.close', o).onclick = close;
  return { el: o, close };
}
function confirmBox(title, text, okLabel = 'Delete') {
  return new Promise(res => {
    const m = modal(`<h2>${esc(title)}</h2><p class="muted" style="line-height:1.6;margin-top:8px">${text}</p>
      <div class="foot"><div class="right"><button class="btn btn-ghost" data-no>Cancel</button><button class="btn btn-danger" data-yes>${esc(okLabel)}</button></div></div>`, 'narrow');
    $('[data-no]', m.el).onclick = () => { m.close(); res(false); };
    $('[data-yes]', m.el).onclick = () => { m.close(); res(true); };
  });
}
function showItem(it) {
  if (!it) return;
  const t = typeOf(it.type), c = color(it.color);
  const partners = bestPartners(S.items, it.id, 8).filter(Boolean);
  const m = modal(`
    <div class="detail">
      <div class="ph" style="--tint:${c.hex}">${visual(it)}</div>
      <div>
        <p class="eyebrow">${CATEGORIES.find(x => x.key === t.cat).label} · ${t.group}</p>
        <h2 style="margin-top:8px">${esc(itemName(it))}</h2>
        <div class="facts">
          <span class="pill"><i class="dot" style="display:inline-block;width:10px;height:10px;vertical-align:-1px;margin-right:6px;background:${c.hex}"></i>${c.label}</span>
          ${it.color2 && it.pattern !== 'solid' ? `<span class="pill">+ ${color(it.color2).label}</span>` : ''}
          <span class="pill">${PATTERNS[it.pattern || 'solid'].label}</span>
          <span class="pill">${t.label}</span>
        </div>
        <p class="eyebrow" style="margin-bottom:12px">${partners.length ? 'Pairs beautifully with' : 'Pairs with'}</p>
        ${partners.length ? `<div class="partners">${partners.map(p => `<div title="${esc(itemName(p))}">${visual(p)}</div>`).join('')}</div>`
          : '<p class="muted" style="font-size:14px;line-height:1.6">Nothing in this closet makes a complete, well-matched outfit with this piece yet. Add more pieces and the stylist will find its partners.</p>'}
      </div>
    </div>
    <div class="foot">
      <button class="btn btn-danger btn-sm" data-del>Delete</button>
      <div class="right"><button class="btn btn-ghost" data-edit>Edit</button>${partners.length ? `<button class="btn btn-primary" data-style>${I.spark} Style this piece</button>` : ''}</div>
    </div>`);
  $('[data-edit]', m.el).onclick = () => { m.close(); editItem(it); };
  const st = $('[data-style]', m.el);
  if (st) st.onclick = () => { m.close(); S.anchor = it.id; S.filters = { occasion: 'any', weather: 'any' }; style(); go('stylist'); };
  $('[data-del]', m.el).onclick = async () => {
    if (!(await confirmBox('Delete this piece?', `“${esc(itemName(it))}” will be removed from the closet for good.`))) return;
    await guard(() => api.deleteItem(it.id));
    S.items = S.items.filter(i => i.id !== it.id); S.results = []; if (S.anchor === it.id) S.anchor = null;
    m.close(); renderView(); toast('Piece deleted');
  };
}

// ── add / edit item ────────────────────────────────────────
async function processPhoto(file) {
  const url = URL.createObjectURL(file);
  const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
  const max = 560, s = Math.min(1, max / Math.max(img.width, img.height));
  const cv = document.createElement('canvas'); cv.width = Math.round(img.width * s); cv.height = Math.round(img.height * s);
  const cx = cv.getContext('2d'); cx.drawImage(img, 0, 0, cv.width, cv.height);
  const photo = cv.toDataURL('image/jpeg', 0.8);
  // dominant color, ignoring the background (estimated from the border)
  const n = 64, sc = document.createElement('canvas'); sc.width = sc.height = n;
  const sx = sc.getContext('2d', { willReadFrequently: true }); sx.drawImage(img, 0, 0, n, n);
  const d = sx.getImageData(0, 0, n, n).data;
  const px = (x, y) => { const k = (y * n + x) * 4; return [d[k], d[k + 1], d[k + 2], d[k + 3]]; };
  const border = []; for (let i = 0; i < n; i++) border.push(px(i, 0), px(i, n - 1), px(0, i), px(n - 1, i));
  const bg = [0, 1, 2].map(c => border.reduce((a, p) => a + p[c], 0) / border.length);
  const buckets = new Map();
  for (let y = 4; y < n - 4; y++) for (let x = 4; x < n - 4; x++) {
    const p = px(x, y); if (p[3] < 128) continue;
    const dist = Math.hypot(p[0] - bg[0], p[1] - bg[1], p[2] - bg[2]);
    if (dist < 42) continue;
    const w = 1 + (1 - Math.hypot(x - n / 2, y - n / 2) / (n / 1.4)); // favour the center
    const key = (p[0] >> 5) + ',' + (p[1] >> 5) + ',' + (p[2] >> 5);
    const b = buckets.get(key) || { w: 0, r: 0, g: 0, b: 0 };
    b.w += w; b.r += p[0] * w; b.g += p[1] * w; b.b += p[2] * w; buckets.set(key, b);
  }
  let best = null; for (const b of buckets.values()) if (!best || b.w > best.w) best = b;
  URL.revokeObjectURL(url);
  const detected = best ? nearestColor([best.r / best.w, best.g / best.w, best.b / best.w]) : nearestColor(bg);
  return { photo, detected };
}
function editItem(existing, cat) {
  const it = existing ? { ...existing } : { category: cat || 'top', type: cat === 'bottom' ? 'jeans' : cat === 'shoes' ? 'sneakers' : 'tshirt', color: 'white', pattern: 'solid', color2: null, photo: null, name: '' };
  it.category = typeOf(it.type).cat;
  let detected = null, nameTouched = !!existing?.name;
  const m = modal(`
    <p class="eyebrow">${existing ? 'Edit piece' : 'New piece'}</p>
    <h2>${existing ? 'Refine the details' : 'Add to the closet'}</h2>
    <div class="editor">
      <div>
        <label class="drop" id="drop"><div id="prev" style="width:100%;height:100%;display:grid;place-items:center"></div><span class="hint">${I.camera.replace('<svg', '<svg width="14" height="14" style="vertical-align:-2px"')} Tap or drop a photo</span><input type="file" accept="image/*" id="file"></label>
        <div class="photo-actions"><button class="btn btn-ghost btn-sm" id="rmPhoto" style="display:none">Remove photo</button></div>
      </div>
      <div class="editor-fields">
        <div><div class="opt-label">Category</div><div class="seg" id="cats">${CATEGORIES.map(c => `<button type="button" data-cat="${c.key}">${c.label}</button>`).join('')}</div></div>
        <div><div class="opt-label">Type</div><div class="types" id="types"></div></div>
        <div><div class="opt-label">Color <em id="detTxt"></em></div><div class="swatches" id="colors"></div></div>
        <div><div class="opt-label">Pattern</div><div class="types" id="patterns">${Object.entries(PATTERNS).map(([k, p]) => `<button type="button" class="chip" data-pat="${k}">${p.label}</button>`).join('')}</div></div>
        <div id="c2wrap"><div class="opt-label">Second color in the pattern</div><div class="swatches" id="colors2"></div></div>
        <div class="field"><label for="nm">Name</label><input class="input" id="nm" maxlength="60" placeholder="e.g. Navy linen shirt"></div>
        <div><div class="opt-label">Dress code <em id="fTxt"></em></div>
          <input type="range" class="range" id="form" min="1" max="5" step="0.5"><div class="range-labels"><span>Sporty</span><span>Casual</span><span>Smart</span><span>Formal</span></div></div>
      </div>
    </div>
    <div class="foot"><div class="right"><button class="btn btn-ghost" data-cancel>Cancel</button><button class="btn btn-primary" data-save>${existing ? 'Save changes' : 'Add to closet'}</button></div></div>`);
  const el = m.el;
  const fLabel = f => f <= 1.5 ? 'Sporty' : f <= 2.5 ? 'Casual' : f <= 3.5 ? 'Smart casual' : f <= 4.5 ? 'Smart' : 'Formal';
  const autoName = () => `${color(it.color).label} ${typeOf(it.type).label.toLowerCase()}`;
  const swatches = (key, sel) => Object.entries(COLORS).map(([k, c]) => `<button type="button" class="swatch ${sel === k ? 'on' : ''} ${key === 'color' && detected === k ? 'detected' : ''}" data-${key}="${k}" title="${c.label}" style="background:${c.hex}"></button>`).join('');
  function paint() {
    $$('[data-cat]', el).forEach(b => b.classList.toggle('on', b.dataset.cat === it.category));
    let lastG = '';
    $('#types', el).innerHTML = Object.entries(TYPES).filter(([, t]) => t.cat === it.category).map(([k, t]) => {
      const g = t.group !== lastG ? `<div class="grp">${t.group}</div>` : ''; lastG = t.group;
      return `${g}<button type="button" class="chip ${it.type === k ? 'on' : ''}" data-type="${k}">${t.label}</button>`;
    }).join('');
    $('#colors', el).innerHTML = swatches('color', it.color);
    $('#colors2', el).innerHTML = swatches('color2', it.color2);
    $('#c2wrap', el).style.display = it.pattern === 'solid' ? 'none' : '';
    $$('[data-pat]', el).forEach(b => b.classList.toggle('on', b.dataset.pat === it.pattern));
    $('#detTxt', el).textContent = detected ? `Detected: ${color(detected).label}` : '';
    $('#prev', el).innerHTML = it.photo ? `<img src="${it.photo}" alt="">` : garmentSVG(it);
    $('#rmPhoto', el).style.display = it.photo ? '' : 'none';
    const f = it.formality ?? typeOf(it.type).f;
    $('#form', el).value = f; $('#fTxt', el).textContent = fLabel(f);
    if (!nameTouched) $('#nm', el).value = autoName();
    $$('[data-type]', el).forEach(b => b.onclick = () => { it.type = b.dataset.type; it.formality = undefined; paint(); });
    $$('[data-color]', el).forEach(b => b.onclick = () => { it.color = b.dataset.color; paint(); });
    $$('[data-color2]', el).forEach(b => b.onclick = () => { it.color2 = b.dataset.color2; paint(); });
  }
  $$('[data-cat]', el).forEach(b => b.onclick = () => {
    it.category = b.dataset.cat;
    it.type = Object.keys(TYPES).find(k => TYPES[k].cat === it.category && TYPES[k].role !== 'hat') || it.type;
    it.formality = undefined; paint();
  });
  $$('[data-pat]', el).forEach(b => b.onclick = () => { it.pattern = b.dataset.pat; if (it.pattern !== 'solid' && !it.color2) it.color2 = color(it.color).l > .55 ? 'navy' : 'white'; paint(); });
  $('#nm', el).oninput = () => { nameTouched = true; };
  $('#form', el).oninput = e => { it.formality = +e.target.value; $('#fTxt', el).textContent = fLabel(it.formality); };
  const handle = async file => {
    if (!file || !file.type.startsWith('image/')) return;
    try {
      const r = await processPhoto(file);
      it.photo = r.photo; detected = r.detected; it.color = detected; paint();
      toast(`Color detected: ${color(detected).label}`);
    } catch { toast('Could not read that image', true); }
  };
  $('#file', el).onchange = e => handle(e.target.files[0]);
  const drop = $('#drop', el);
  drop.ondragover = e => { e.preventDefault(); drop.classList.add('over'); };
  drop.ondragleave = () => drop.classList.remove('over');
  drop.ondrop = e => { e.preventDefault(); drop.classList.remove('over'); handle(e.dataTransfer.files[0]); };
  $('#rmPhoto', el).onclick = () => { it.photo = null; detected = null; paint(); };
  $('[data-cancel]', el).onclick = m.close;
  $('[data-save]', el).onclick = async e => {
    const b = e.currentTarget; b.disabled = true; b.innerHTML = '<span class="spinner"></span>';
    const rec = { type: it.type, color: it.color, pattern: it.pattern, color2: it.pattern === 'solid' ? null : it.color2, photo: it.photo || null,
      name: $('#nm', el).value.trim() || autoName(), formality: it.formality ?? null };
    if (existing) rec.id = existing.id;
    try {
      const saved = await guard(() => api.saveItem(S.owner, rec));
      if (existing) S.items = S.items.map(i => i.id === saved.id ? saved : i); else S.items.unshift(saved);
      S.results = []; m.close(); renderView(); toast(existing ? 'Changes saved' : 'Added to the closet ✦');
    } catch { b.disabled = false; b.textContent = existing ? 'Save changes' : 'Add to closet'; }
  };
  paint();
}

// ── sample wardrobe ────────────────────────────────────────
async function addSample() {
  const sample = [
    ['tshirt', 'white'], ['tshirt', 'black'], ['shirt', 'skyblue'], ['polo', 'navy'], ['shirt', 'burgundy', 'checks', 'navy'], ['tshirt', 'cream', 'stripes', 'navy'],
    ['sweater', 'camel'], ['hoodie', 'grey'], ['sweater', 'forest'], ['denimjacket', 'denim'], ['blazer', 'navy'], ['bomber', 'olive'], ['coat', 'charcoal'],
    ['cap', 'navy'], ['beanie', 'burgundy'],
    ['jeans', 'darkdenim'], ['jeans', 'lightdenim'], ['chinos', 'khaki'], ['trousers', 'grey'], ['joggers', 'black'], ['shorts', 'beige'],
    ['crewsocks', 'white'], ['dresssocks', 'navy'],
    ['sneakers', 'white'], ['chelsea', 'brown'], ['dressshoes', 'black'], ['loafers', 'brown'], ['sandals', 'camel'], ['runners', 'grey'],
  ];
  const btns = $$('[data-act=sample]'); btns.forEach(b => { b.disabled = true; b.innerHTML = '<span class="spinner"></span>'; });
  try {
    for (const [type, c, pattern = 'solid', color2 = null] of sample) {
      const rec = await guard(() => api.saveItem(S.owner, { type, color: c, pattern, color2, photo: null, name: `${color(c).label} ${typeOf(type).label.toLowerCase()}`, formality: null }));
      S.items.unshift(rec);
    }
    toast('Sample wardrobe added — now hit “Style me” ✦');
  } catch {}
  renderView();
}

// ── saved looks ────────────────────────────────────────────
function renderSaved(v) {
  const byId = new Map(S.items.map(i => [i.id, i]));
  const looks = S.looks.map(l => {
    const look = {}; let missing = 0;
    for (const [k, id] of Object.entries(l.items || {})) { const i = byId.get(id); if (i) look[k] = i; else missing++; }
    return { ...l, look, missing };
  }).filter(l => l.look.bottom || l.look.base || l.look.shoes);
  v.innerHTML = `
    <div class="page-head"><div><p class="eyebrow">${looks.length} saved</p><h1 class="display">Saved <em>looks</em></h1>${banner()}</div></div>
    ${looks.length ? `<div class="mini-grid">${looks.map((l, i) => miniLook(l, i, false, `<div style="display:flex;gap:6px;margin-top:12px"><button class="btn btn-ghost btn-sm" style="flex:1" data-open="${i}">Open</button><button class="btn btn-danger btn-sm" data-rm="${l.id}">Remove</button></div>`)).join('')}</div>`
      : `<div class="glass empty"><p class="eyebrow">Nothing yet</p><h2 class="display">Your favourites live here</h2><p class="muted">Tap “Save” on any look the stylist creates and it will be kept here.</p><button class="btn btn-primary" data-go>${I.spark} Go to stylist</button></div>`}`;
  bindBanner(v);
  const g = $('[data-go]', v); if (g) g.onclick = () => go('stylist');
  $$('.mini', v).forEach(el => el.onclick = e => { if (e.target.closest('[data-rm]')) return; openSaved(looks[+el.dataset.i]); });
  $$('[data-rm]', v).forEach(b => b.onclick = async e => {
    e.stopPropagation();
    await guard(() => api.deleteLook(b.dataset.rm));
    S.looks = S.looks.filter(l => l.id !== b.dataset.rm); renderSaved(v); toast('Look removed');
  });
}
function openSaved(l) {
  const palette = [...new Map(lookPieces(l.look).map(i => [i.color, color(i.color)])).values()];
  const ok = l.look.bottom && l.look.shoes && (l.look.base || l.look.mid);
  modal(`
    <p class="eyebrow">Saved look · ${l.score}% match</p><h2>${esc(l.name)}</h2>
    <div class="lookbook glass" style="margin-top:20px;min-height:0;padding:24px"><div class="wash" style="background:${wash(l.look)}"></div>${ok ? flatlay(l.look) : '<p class="muted">Some pieces of this look were deleted.</p>'}</div>
    <div class="palette" style="margin-top:18px">${palette.map(c => `<div style="background:${c.hex}"></div>`).join('')}</div>
    <ul class="reasons" style="margin-top:20px">${(l.reasons || []).map(r => `<li>${esc(r)}</li>`).join('')}</ul>`);
}

// ── admin ──────────────────────────────────────────────────
async function renderAdmin(v) {
  if (!isAdmin()) return go('stylist');
  v.innerHTML = `<div class="page-head"><div><p class="eyebrow">Control room</p><h1 class="display">Admin <em>panel</em></h1></div></div><div class="glass empty"><span class="spinner" style="border-color:rgba(255,255,255,.2);border-top-color:#fff"></span></div>`;
  let users;
  try { users = await guard(() => api.listUsers()); } catch { return; }
  const totalItems = users.reduce((a, u) => a + Number(u.items), 0), totalLooks = users.reduce((a, u) => a + Number(u.looks), 0);
  v.innerHTML = `
    <div class="page-head"><div><p class="eyebrow">Control room</p><h1 class="display">Admin <em>panel</em></h1></div></div>
    ${isCloud ? '' : `<div class="notice"><b>Local mode.</b> Accounts and closets are stored in this browser only. To let people sign in from their own phones, connect the free cloud database — see the README in the GitHub repository (“Connect the cloud”).</div>`}
    <div class="stats">
      <div class="glass stat"><p class="eyebrow">Members</p><b>${users.length}</b></div>
      <div class="glass stat"><p class="eyebrow">Pieces stored</p><b>${totalItems}</b></div>
      <div class="glass stat"><p class="eyebrow">Saved looks</p><b>${totalLooks}</b></div>
    </div>
    <div class="admin-cols">
      <div class="glass panel">
        <h3>Create an account</h3>
        <p class="muted" style="font-size:14px;line-height:1.6;margin:-8px 0 18px">Nobody can sign up on their own — every account is created here.</p>
        <form id="newUser">
          <div class="field"><label>Username</label><input class="input" name="u" required autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="e.g. sara"></div>
          <div class="field"><label>Password</label><input class="input" name="p" required autocomplete="new-password" minlength="4"></div>
          <div class="field"><label>Role</label><select class="input" name="r"><option value="user">Member</option><option value="admin">Admin</option></select></div>
          <button class="btn btn-primary" type="submit" style="margin-top:6px">Create account</button>
        </form>
      </div>
      <div class="glass panel">
        <h3>All members</h3>
        <div class="users">${users.map(u => {
          const me = u.username.toLowerCase() === S.user.username.toLowerCase();
          return `<div class="urow">
            <span class="avatar">${esc(u.username[0].toUpperCase())}</span>
            <div class="name"><b>${esc(u.username)} ${u.role === 'admin' ? '<span class="badge">Admin</span>' : ''} ${me ? '<span class="badge" style="background:rgba(182,156,255,.18);color:#cdbcff">You</span>' : ''}</b>
              <small>${u.items} pieces · ${u.looks} saved looks · since ${new Date(u.created_at).toLocaleDateString()}</small></div>
            <div class="acts">
              <button class="btn btn-ghost btn-sm" data-view="${esc(u.username)}">Open closet</button>
              <button class="btn btn-ghost btn-sm" data-pw="${esc(u.username)}">Password</button>
              ${me ? '' : `<button class="btn btn-ghost btn-sm" data-role="${esc(u.username)}" data-to="${u.role === 'admin' ? 'user' : 'admin'}">${u.role === 'admin' ? 'Make member' : 'Make admin'}</button>
              <button class="btn btn-danger btn-sm" data-delu="${esc(u.username)}">Delete</button>`}
            </div></div>`;
        }).join('')}</div>
      </div>
    </div>`;
  $('#newUser', v).onsubmit = async e => {
    e.preventDefault(); const f = e.target; const b = f.querySelector('button'); b.disabled = true;
    try { await guard(() => api.createUser(f.u.value.trim(), f.p.value, f.r.value)); toast(`Account “${f.u.value.trim()}” created`); renderAdmin(v); }
    catch { b.disabled = false; }
  };
  $$('[data-view]', v).forEach(b => b.onclick = async () => {
    const u = b.dataset.view;
    S.owner = u.toLowerCase() === S.user.username.toLowerCase() ? null : u; S.results = []; S.anchor = null; S.tab = 'all';
    await loadCloset(); go('closet');
  });
  $$('[data-pw]', v).forEach(b => b.onclick = () => {
    const u = b.dataset.pw;
    const m = modal(`<h2>New password</h2><p class="muted" style="margin-bottom:20px">For <b>${esc(u)}</b>. They will be signed out on other devices.</p>
      <form id="pwf" style="display:flex;flex-direction:column;gap:14px"><input class="input" name="p" type="text" minlength="4" required autocomplete="off" placeholder="At least 4 characters">
      <div class="foot" style="margin-top:6px"><div class="right"><button type="button" class="btn btn-ghost" data-c>Cancel</button><button class="btn btn-primary">Update password</button></div></div></form>`, 'narrow');
    $('[data-c]', m.el).onclick = m.close;
    $('#pwf', m.el).onsubmit = async e => { e.preventDefault(); try { await guard(() => api.updateUser(u, e.target.p.value, null)); m.close(); toast('Password updated'); } catch {} };
  });
  $$('[data-role]', v).forEach(b => b.onclick = async () => {
    try { await guard(() => api.updateUser(b.dataset.role, null, b.dataset.to)); toast('Role updated'); renderAdmin(v); } catch {}
  });
  $$('[data-delu]', v).forEach(b => b.onclick = async () => {
    const u = b.dataset.delu;
    if (!(await confirmBox(`Delete ${u}?`, `The account <b>${esc(u)}</b>, their whole closet and saved looks will be permanently deleted. This cannot be undone.`, 'Delete account'))) return;
    try { await guard(() => api.deleteUser(u)); if (S.owner === u) S.owner = null; toast('Account deleted'); renderAdmin(v); } catch {}
  });
}
