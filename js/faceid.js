// ─────────────────────────────────────────────────────────────
//  Face ID: passkeys (WebAuthn) verified by the "passkey" Edge Function.
//  On iPhone this is Face ID, on Mac Touch ID, on Android face or
//  fingerprint unlock, on Windows Windows Hello.
// ─────────────────────────────────────────────────────────────
import { CONFIG } from './config.js?v=20261215172818';
import { isCloud } from './store.js?v=20261215172818';

const DEVICE_KEY = 'atelier.faceid.user';
const $ = (s, el = document) => el.querySelector(s);

// ── helpers ────────────────────────────────────────────────
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - s.length % 4) % 4)), c => c.charCodeAt(0));

async function call(body) {
  const key = CONFIG.SUPABASE_KEY;
  const headers = { apikey: key, 'Content-Type': 'application/json' };
  if (!key.startsWith('sb_')) headers.Authorization = `Bearer ${key}`;
  const res = await fetch(`${CONFIG.SUPABASE_URL.replace(/\/$/, '')}/functions/v1/passkey`, { method: 'POST', headers, body: JSON.stringify(body) });
  let data = null; try { data = await res.json(); } catch {}
  if (!res.ok || (data && data.error)) {
    const e = new Error((data && data.error) || 'Face ID is not available right now. Please try again.');
    e.reset = !!(data && data.reset); e.auth = !!(data && data.auth);
    throw e;
  }
  return data;
}

export const deviceUser = () => (isCloud && localStorage.getItem(DEVICE_KEY)) || null;
export const setDeviceUser = u => localStorage.setItem(DEVICE_KEY, u);
export const forgetDevice = () => localStorage.removeItem(DEVICE_KEY);

export function bioName() {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'Face ID';
  if (/Macintosh/.test(ua)) return 'Touch ID';
  if (/Android/.test(ua)) return 'Face Unlock';
  if (/Windows/.test(ua)) return 'Windows Hello';
  return 'Face ID';
}
const deviceLabel = () => {
  const ua = navigator.userAgent;
  if (/iPhone/.test(ua)) return 'iPhone';
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'iPad';
  if (/Macintosh/.test(ua)) return 'Mac';
  if (/Android/.test(ua)) return 'Android';
  if (/Windows/.test(ua)) return 'Windows PC';
  return 'Device';
};

export async function supported() {
  try { return isCloud && !!window.PublicKeyCredential && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable(); }
  catch { return false; }
}

const friendly = e => {
  if (e && e.name === 'NotAllowedError') return Object.assign(new Error(`${bioName()} was cancelled.`), { cancelled: true });
  if (e && e.name === 'InvalidStateError') return new Error(`${bioName()} is already set up on this device.`);
  return e;
};

// Create a passkey for the signed-in (or setting-up) session.
export async function register(token) {
  const o = await call({ action: 'register-options', token });
  let cred;
  try {
    cred = await navigator.credentials.create({ publicKey: {
      ...o,
      challenge: unb64u(o.challenge),
      user: { ...o.user, id: unb64u(o.user.id) },
      excludeCredentials: (o.excludeCredentials || []).map(c => ({ ...c, id: unb64u(c.id) })),
    } });
  } catch (e) { throw friendly(e); }
  const r = cred.response;
  return call({ action: 'register-verify', token, device: deviceLabel(), response: {
    id: cred.id, rawId: b64u(cred.rawId), type: cred.type, clientExtensionResults: {},
    authenticatorAttachment: cred.authenticatorAttachment || 'platform',
    response: { clientDataJSON: b64u(r.clientDataJSON), attestationObject: b64u(r.attestationObject), transports: r.getTransports ? r.getTransports() : [] },
  } });
}

// Scan and sign in. Returns { token, username, role }.
export async function unlock(username) {
  const o = await call({ action: 'login-options', username });
  let cred;
  try {
    cred = await navigator.credentials.get({ publicKey: {
      challenge: unb64u(o.challenge), rpId: o.rpId, timeout: o.timeout, userVerification: 'required',
      allowCredentials: (o.allowCredentials || []).map(c => ({ ...c, id: unb64u(c.id) })),
    } });
  } catch (e) { throw friendly(e); }
  const r = cred.response;
  return call({ action: 'login-verify', response: {
    id: cred.id, rawId: b64u(cred.rawId), type: cred.type, clientExtensionResults: {},
    response: { clientDataJSON: b64u(r.clientDataJSON), authenticatorData: b64u(r.authenticatorData), signature: b64u(r.signature), userHandle: r.userHandle ? b64u(r.userHandle) : undefined },
  } });
}

// ── visuals ────────────────────────────────────────────────
export const GLYPH = `<svg class="fid" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">
  <g class="fid-corners"><path d="M4 19V12a8 8 0 0 1 8-8h7"/><path d="M45 4h7a8 8 0 0 1 8 8v7"/><path d="M60 45v7a8 8 0 0 1-8 8h-7"/><path d="M19 60h-7a8 8 0 0 1-8-8v-7"/></g>
  <g class="fid-face"><path d="M22 23v5"/><path d="M42 23v5"/><path d="M32 23v12a2.5 2.5 0 0 1-2.5 2.5H28"/><path d="M22.5 45c5.5 5 13.5 5 19 0"/></g>
  <path class="fid-check" d="M19 33l9 9 17-19"/>
</svg>`;
const LOCK_IC = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path class="shackle" d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/></svg>`;

function clock(el) {
  const tick = () => {
    if (!el.isConnected) return clearInterval(id);
    const d = new Date();
    $('.lock-date', el).textContent = d.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
    $('.lock-time', el).textContent = d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }).replace(/\s?[AP]M$/i, '');
  };
  const id = setInterval(tick, 1000); tick();
}

// ── lock screen ────────────────────────────────────────────
// ctx: { esc, enter(user), usePassword(), forget() }
export function showLock(ctx) {
  const user = deviceUser();
  document.querySelector('.lock')?.remove();
  const el = document.createElement('section');
  el.className = 'lock';
  el.innerHTML = `
    <div class="lock-top"><span class="lock-ic">${LOCK_IC}</span><p class="lock-date"></p><h1 class="lock-time"></h1></div>
    <div class="lock-mid">
      <button class="fid-btn" data-unlock aria-label="Unlock with ${bioName()}">${GLYPH}</button>
      <p class="lock-hint">Unlock with ${bioName()}</p>
      <p class="lock-user">${ctx.esc(user || '')}</p>
    </div>
    <div class="lock-bottom">
      <button data-pw>Use password</button>
      <button data-forget>Not ${ctx.esc(user || '')}?</button>
    </div>`;
  document.body.append(el);
  document.body.style.overflow = 'hidden';
  clock(el);
  const btn = $('[data-unlock]', el), hint = $('.lock-hint', el);
  let busy = false;
  const go = async () => {
    if (busy) return; busy = true;
    btn.className = 'fid-btn scanning'; hint.textContent = 'Scanning…';
    try {
      const r = await unlock(user);
      btn.className = 'fid-btn done'; hint.textContent = 'Unlocked';
      $('.lock-ic', el).classList.add('open');
      await ctx.enter(r);
      setTimeout(() => { el.classList.add('away'); document.body.style.overflow = ''; setTimeout(() => el.remove(), 700); }, 350);
    } catch (e) {
      busy = false;
      btn.className = 'fid-btn';
      if (e.reset) { forgetDevice(); hint.textContent = e.message; setTimeout(() => { el.remove(); document.body.style.overflow = ''; ctx.usePassword(); }, 2200); return; }
      btn.classList.add('fail'); setTimeout(() => btn.classList.remove('fail'), 600);
      hint.textContent = e.cancelled ? `Tap to use ${bioName()}` : e.message;
    }
  };
  btn.onclick = go;
  $('[data-pw]', el).onclick = () => { el.remove(); document.body.style.overflow = ''; ctx.usePassword(); };
  $('[data-forget]', el).onclick = () => { forgetDevice(); el.remove(); document.body.style.overflow = ''; ctx.usePassword(); };
  setTimeout(go, 450);
}

// ── first sign-in: required Face ID setup ──────────────────
// pending: { token, username }; ctx: { esc, enter(user), back() }
export async function showSetup(pending, ctx) {
  const ok = await supported();
  const name = bioName();
  document.querySelector('.lock')?.remove();
  const el = document.createElement('section');
  el.className = 'lock setup';
  el.innerHTML = `
    <div class="setup-card glass">
      <div class="fid-btn big">${GLYPH}</div>
      <p class="eyebrow">One last step</p>
      <h2 class="display">Set up <em>${name}</em></h2>
      ${ok ? `<p class="muted">Welcome, <b>${ctx.esc(pending.username)}</b>. Your account becomes active once you ${{ 'Face ID': 'scan your face', 'Touch ID': 'scan your fingerprint', 'Face Unlock': 'scan your face or fingerprint' }[name] || 'confirm it is you'}. After that, Angela's Closet opens with just a glance — no username, no password.</p>
        <div class="form-error" id="fidErr"></div>
        <button class="btn btn-primary" data-setup>Set up ${name}</button>`
      : `<p class="muted">This device or browser cannot use Face ID, Touch ID or fingerprint unlock, so your account cannot be activated here.<br><br>Open the link on your iPhone (in Safari) or another phone with face or fingerprint unlock and sign in there.</p>`}
      <button class="btn btn-ghost" data-back>${ok ? 'Cancel' : 'Back'}</button>
    </div>`;
  document.body.append(el);
  document.body.style.overflow = 'hidden';
  const close = () => { el.remove(); document.body.style.overflow = ''; };
  $('[data-back]', el).onclick = () => { close(); ctx.back(); };
  const b = $('[data-setup]', el);
  if (!b) return;
  b.onclick = async () => {
    const g = $('.fid-btn', el);
    b.disabled = true; g.className = 'fid-btn big scanning'; $('#fidErr', el).textContent = '';
    try {
      const r = await register(pending.token);
      setDeviceUser(r.username);
      g.className = 'fid-btn big done';
      $('h2', el).innerHTML = `${name} is <em>ready</em>`;
      $('p.muted', el).textContent = 'Your account is active. Next time, Angela\'s Closet opens the moment it recognizes you.';
      b.remove(); $('[data-back]', el).remove();
      await new Promise(res => setTimeout(res, 1400));
      await ctx.enter(r);
      el.classList.add('away'); document.body.style.overflow = ''; setTimeout(() => el.remove(), 700);
    } catch (e) {
      g.className = 'fid-btn big'; b.disabled = false;
      $('#fidErr', el).textContent = e.message;
      if (e.auth) setTimeout(() => { close(); ctx.back(); }, 1800);
    }
  };
}

// ── optional: offer Face ID after a password sign-in ───────
// ctx: { modal, toast, token(), username }
export async function offer(ctx, force) {
  if (deviceUser() && deviceUser().toLowerCase() === ctx.username.toLowerCase()) return;
  const skipKey = 'atelier.faceid.skip.' + ctx.username.toLowerCase();
  if ((!force && localStorage.getItem(skipKey)) || !(await supported())) return;
  const name = bioName();
  const m = ctx.modal(`<div style="text-align:center"><div class="fid-btn big" style="margin:4px auto 18px">${GLYPH}</div>
    <h2>Open with ${name}?</h2><p class="muted" style="margin:8px 0 22px;line-height:1.6">Skip the password next time — Angela's Closet will open with just a glance on this device.</p>
    <div class="form-error" id="offErr"></div>
    <div style="display:flex;gap:10px;justify-content:center"><button class="btn btn-ghost" data-no>Not now</button><button class="btn btn-primary" data-yes>Turn on ${name}</button></div></div>`, 'narrow');
  $('[data-no]', m.el).onclick = () => { localStorage.setItem(skipKey, '1'); m.close(); };
  $('[data-yes]', m.el).onclick = async e => {
    const b = e.currentTarget, g = $('.fid-btn', m.el); b.disabled = true; g.className = 'fid-btn big scanning';
    const ok = u => { setDeviceUser(u); localStorage.removeItem(skipKey); g.className = 'fid-btn big done'; setTimeout(() => { m.close(); ctx.done?.(); }, 900); ctx.toast(`${name} is on for this device`); };
    try { const r = await register(ctx.token()); ok(r.username); }
    catch (err) {
      // a passkey for this account already lives on this device (e.g. set up in Safari): just link it
      if (/already set up/.test(err.message)) return ok(ctx.username);
      g.className = 'fid-btn big'; b.disabled = false; $('#offErr', m.el).textContent = err.message;
    }
  };
}
