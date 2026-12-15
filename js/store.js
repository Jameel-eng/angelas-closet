// ─────────────────────────────────────────────────────────────
//  Data layer. Two interchangeable backends:
//   • cloud  – Supabase Postgres via secure RPC functions (shared)
//   • local  – this browser's storage (demo / offline)
// ─────────────────────────────────────────────────────────────
import { CONFIG } from './config.js?v=20261215184510';

const TOKEN_KEY = 'atelier.token';
export const isCloud = !!(CONFIG.SUPABASE_URL && CONFIG.SUPABASE_KEY);

// ── cloud ──────────────────────────────────────────────────
async function rpc(fn, args = {}) {
  const key = CONFIG.SUPABASE_KEY;
  const headers = { apikey: key, 'Content-Type': 'application/json' };
  if (!key.startsWith('sb_')) headers.Authorization = `Bearer ${key}`;
  const res = await fetch(`${CONFIG.SUPABASE_URL.replace(/\/$/, '')}/rest/v1/rpc/${fn}`, {
    method: 'POST', headers, body: JSON.stringify(args),
  });
  const text = await res.text();
  let data = null; try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!res.ok) {
    const err = new Error((data && data.message) || 'Something went wrong');
    if (data && data.code === '28000') err.auth = true;
    throw err;
  }
  return data;
}

const cloud = {
  async login(u, p) { const r = await rpc('app_login', { p_username: u, p_password: p }); if (r && r.error) throw new Error(r.error); return r; },
  me: t => rpc('app_me', { p_token: t }),
  logout: t => rpc('app_logout', { p_token: t }),
  listItems: (t, owner) => rpc('app_list_items', { p_token: t, p_owner: owner || null }),
  saveItem: (t, owner, item) => rpc('app_save_item', { p_token: t, p_owner: owner || null, p_item: item }),
  deleteItem: (t, id) => rpc('app_delete_item', { p_token: t, p_id: id }),
  listLooks: (t, owner) => rpc('app_list_looks', { p_token: t, p_owner: owner || null }),
  saveLook: (t, owner, look) => rpc('app_save_look', { p_token: t, p_owner: owner || null, p_look: look }),
  deleteLook: (t, id) => rpc('app_delete_look', { p_token: t, p_id: id }),
  listUsers: t => rpc('app_list_users', { p_token: t }),
  createUser: (t, u, p, role) => rpc('app_create_user', { p_token: t, p_username: u, p_password: p, p_role: role }),
  updateUser: (t, u, p, role) => rpc('app_update_user', { p_token: t, p_username: u, p_password: p || null, p_role: role || null }),
  deleteUser: (t, u) => rpc('app_delete_user', { p_token: t, p_username: u }),
  settings: t => rpc('app_settings', { p_token: t }),
  setSetting: (t, k, v) => rpc('app_set_setting', { p_token: t, p_key: k, p_value: v }),
  adminUser: (t, u, action, value) => rpc('app_admin_user', { p_token: t, p_username: u, p_action: action, p_value: value ?? null }),
  moveItem: (t, id, to, copy) => rpc('app_move_item', { p_token: t, p_id: id, p_to: to, p_copy: !!copy }),
  activity: (t, n) => rpc('app_activity', { p_token: t, p_limit: n || 300 }),
  exportAll: t => rpc('app_export', { p_token: t }),
};

// ── local ──────────────────────────────────────────────────
const DB_KEY = 'atelier.db.v1';
const ADMIN_SEED = {
  username: 'Jamil', role: 'admin',
  salt: 'cf06f73407ffebdeefd7b3e8494d46bd',
  hash: '133ced7cd85f8f3cd1e5be3fa777f3bc0a80dbda8ecc389d19c208257e9185eb',
};
const enc = new TextEncoder();
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
const rand = n => hex(crypto.getRandomValues(new Uint8Array(n)));
async function pbkdf2(password, salt) {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: 120000 }, key, 256));
}
function load() {
  let db; try { db = JSON.parse(localStorage.getItem(DB_KEY)); } catch {}
  if (!db) db = { accounts: {}, sessions: {}, items: [], looks: [] };
  if (!Object.keys(db.accounts).length)
    db.accounts.jamil = { ...ADMIN_SEED, created_at: new Date().toISOString() };
  return db;
}
function save(db) {
  try { localStorage.setItem(DB_KEY, JSON.stringify(db)); }
  catch { throw new Error('Browser storage is full — try smaller photos, or connect the cloud.'); }
}
const fail = (m, auth) => { const e = new Error(m); if (auth) e.auth = true; throw e; };
function auth(db, t) {
  const s = db.sessions[t];
  const a = s && db.accounts[s];
  if (!a) fail('Session expired. Please sign in again.', true);
  if (a.suspended) fail('This account is suspended. Contact the administrator.', true);
  if (a.role !== 'admin' && db.settings?.maintenance?.on) fail('The closet is closed for maintenance. Please come back soon.', true);
  return a;
}
function closet(db, a, owner) {
  if (!owner || owner.toLowerCase() === a.username.toLowerCase()) return a.username;
  if (a.role !== 'admin') fail('Not allowed');
  const o = db.accounts[owner.toLowerCase()];
  if (!o) fail('No such user');
  return o.username;
}
const admin = a => { if (a.role !== 'admin') fail('Admins only'); };
const canTouch = (a, owner) => a.role === 'admin' || owner === a.username;

const local = {
  async login(u, p) {
    const db = load();
    const a = db.accounts[(u || '').trim().toLowerCase()];
    if (!a || (await pbkdf2(p, a.salt)) !== a.hash) { await new Promise(r => setTimeout(r, 400)); fail('Wrong username or password'); }
    if (a.suspended) fail('This account is suspended. Contact the administrator.');
    if (a.role !== 'admin' && db.settings?.maintenance?.on) fail('The closet is closed for maintenance. Please come back soon.');
    a.last_login = a.last_seen = new Date().toISOString();
    const token = rand(24);
    db.sessions[token] = a.username.toLowerCase();
    save(db);
    return { token, username: a.username, role: a.role };
  },
  async me(t) { const a = auth(load(), t); return { username: a.username, role: a.role }; },
  async logout(t) { const db = load(); delete db.sessions[t]; save(db); },
  async listItems(t, owner) {
    const db = load(); const o = closet(db, auth(db, t), owner);
    return db.items.filter(i => i.owner === o).sort((a, b) => (b.created_at > a.created_at ? 1 : -1));
  },
  async saveItem(t, owner, item) {
    const db = load(); const a = auth(db, t); const o = closet(db, a, owner);
    const i = item.id ? db.items.findIndex(x => x.id === item.id) : -1;
    if (i >= 0) {
      if (!canTouch(a, db.items[i].owner)) fail('Not allowed');
      db.items[i] = { ...item, owner: db.items[i].owner, created_at: db.items[i].created_at };
      save(db); return db.items[i];
    }
    const rec = { ...item, id: crypto.randomUUID(), owner: o, created_at: new Date().toISOString() };
    db.items.push(rec); save(db); return rec;
  },
  async deleteItem(t, id) {
    const db = load(); const a = auth(db, t);
    db.items = db.items.filter(i => !(i.id === id && canTouch(a, i.owner))); save(db);
  },
  async listLooks(t, owner) {
    const db = load(); const o = closet(db, auth(db, t), owner);
    return db.looks.filter(i => i.owner === o).sort((a, b) => (b.created_at > a.created_at ? 1 : -1));
  },
  async saveLook(t, owner, look) {
    const db = load(); const a = auth(db, t); const o = closet(db, a, owner);
    const rec = { ...look, id: crypto.randomUUID(), owner: o, created_at: new Date().toISOString() };
    db.looks.push(rec); save(db); return rec;
  },
  async deleteLook(t, id) {
    const db = load(); const a = auth(db, t);
    db.looks = db.looks.filter(i => !(i.id === id && canTouch(a, i.owner))); save(db);
  },
  async listUsers(t) {
    const db = load(); admin(auth(db, t));
    return Object.values(db.accounts).map(a => ({
      username: a.username, role: a.role, created_at: a.created_at, suspended: !!a.suspended,
      last_login: a.last_login || null, last_seen: a.last_seen || null,
      sessions: Object.values(db.sessions).filter(v => v === a.username.toLowerCase()).length,
      items: db.items.filter(i => i.owner === a.username).length,
      looks: db.looks.filter(i => i.owner === a.username).length,
    })).sort((a, b) => (a.created_at > b.created_at ? 1 : -1));
  },
  async createUser(t, u, p, role) {
    const db = load(); admin(auth(db, t));
    u = (u || '').trim();
    if (!/^[A-Za-z0-9_.-]{2,32}$/.test(u)) fail('Username: 2–32 letters, numbers, dot, dash or underscore');
    if ((p || '').length < 4) fail('Password must be at least 4 characters');
    if (db.accounts[u.toLowerCase()]) fail('That username is taken');
    const salt = rand(16);
    db.accounts[u.toLowerCase()] = { username: u, role: role === 'admin' ? 'admin' : 'user', salt, hash: await pbkdf2(p, salt), created_at: new Date().toISOString() };
    save(db);
  },
  async updateUser(t, u, p, role) {
    const db = load(); const me = auth(db, t); admin(me);
    const a = db.accounts[(u || '').toLowerCase()]; if (!a) fail('No such user');
    if (p) {
      if (p.length < 4) fail('Password must be at least 4 characters');
      a.salt = rand(16); a.hash = await pbkdf2(p, a.salt);
      for (const [k, v] of Object.entries(db.sessions)) if (v === a.username.toLowerCase() && a !== me) delete db.sessions[k];
    }
    if (role) {
      if (a === me && role !== 'admin') fail('You cannot remove your own admin rights');
      a.role = role === 'admin' ? 'admin' : 'user';
    }
    save(db);
  },
  async deleteUser(t, u) {
    const db = load(); const me = auth(db, t); admin(me);
    const a = db.accounts[(u || '').toLowerCase()]; if (!a) fail('No such user');
    if (a === me) fail('You cannot delete your own account');
    delete db.accounts[u.toLowerCase()];
    db.items = db.items.filter(i => i.owner !== a.username);
    db.looks = db.looks.filter(i => i.owner !== a.username);
    for (const [k, v] of Object.entries(db.sessions)) if (v === u.toLowerCase()) delete db.sessions[k];
    save(db);
  },
  async settings(t) { const db = load(); auth(db, t); return db.settings || {}; },
  async setSetting(t, k, v) { const db = load(); admin(auth(db, t)); db.settings = { ...(db.settings || {}), [k]: v }; save(db); },
  async adminUser(t, u, action, value) {
    const db = load(); const me = auth(db, t); admin(me);
    const a = db.accounts[(u || '').toLowerCase()]; if (!a) fail('No such user');
    const old = a.username, oldKey = old.toLowerCase();
    if (action === 'rename') {
      const n = (value || '').trim();
      if (!/^[A-Za-z0-9_.-]{2,32}$/.test(n)) fail('Username: 2–32 letters, numbers, dot, dash or underscore');
      if (db.accounts[n.toLowerCase()] && n.toLowerCase() !== oldKey) fail('That username is taken');
      delete db.accounts[oldKey]; a.username = n; db.accounts[n.toLowerCase()] = a;
      db.items.forEach(i => { if (i.owner === old) i.owner = n; });
      db.looks.forEach(i => { if (i.owner === old) i.owner = n; });
      for (const [k, v] of Object.entries(db.sessions)) if (v === oldKey) db.sessions[k] = n.toLowerCase();
    } else if (action === 'suspend' || action === 'unsuspend') {
      if (a === me) fail('You cannot suspend yourself');
      a.suspended = action === 'suspend';
      if (a.suspended) for (const [k, v] of Object.entries(db.sessions)) if (v === oldKey) delete db.sessions[k];
    } else if (action === 'signout') {
      for (const [k, v] of Object.entries(db.sessions)) if (v === oldKey && k !== t) delete db.sessions[k];
    } else if (action === 'clear_closet') db.items = db.items.filter(i => i.owner !== old);
    else if (action === 'clear_looks') db.looks = db.looks.filter(i => i.owner !== old);
    else fail('Unknown action');
    save(db);
  },
  async moveItem(t, id, to, copy) {
    const db = load(); admin(auth(db, t));
    const o = db.accounts[(to || '').toLowerCase()]; if (!o) fail('No such user');
    const it = db.items.find(i => i.id === id); if (!it) fail('Item not found');
    if (copy) db.items.push({ ...it, id: crypto.randomUUID(), owner: o.username, created_at: new Date().toISOString() });
    else it.owner = o.username;
    save(db);
  },
  async activity(t) { const db = load(); admin(auth(db, t)); return []; },
  async exportAll(t) {
    const db = load(); admin(auth(db, t));
    return { app: "Angela's Closet", exported_at: new Date().toISOString(),
      accounts: Object.values(db.accounts).map(({ username, role, suspended, created_at }) => ({ username, role, suspended: !!suspended, created_at })),
      items: db.items, looks: db.looks, settings: db.settings || {} };
  },
};

// ── public API (token handled here) ────────────────────────
const B = isCloud ? cloud : local;
// "Remember me": token kept 30 days in localStorage; otherwise only until the app is closed.
const UNTIL_KEY = 'atelier.until';
const DAYS30 = 30 * 24 * 60 * 60 * 1000;
['atelier.faceid.user'].concat(Object.keys(localStorage).filter(k => k.startsWith('atelier.faceid.'))).forEach(k => localStorage.removeItem(k));
let token = null;
if (localStorage.getItem(TOKEN_KEY) && Number(localStorage.getItem(UNTIL_KEY)) > Date.now()) token = localStorage.getItem(TOKEN_KEY);
else { localStorage.removeItem(TOKEN_KEY); localStorage.removeItem(UNTIL_KEY); token = sessionStorage.getItem(TOKEN_KEY); }
function keep(t, remember) {
  localStorage.removeItem(TOKEN_KEY); localStorage.removeItem(UNTIL_KEY); sessionStorage.removeItem(TOKEN_KEY);
  if (!t) return;
  if (remember) { localStorage.setItem(TOKEN_KEY, t); localStorage.setItem(UNTIL_KEY, String(Date.now() + DAYS30)); }
  else sessionStorage.setItem(TOKEN_KEY, t);
}
const T = () => token;

export const api = {
  hasSession: () => !!token,
  async login(u, p, remember) {
    const r = await B.login(u, p);
    token = r.token; keep(token, remember);
    return { username: r.username, role: r.role };
  },
  me: () => B.me(T()),
  async logout() { try { await B.logout(T()); } catch {} token = null; keep(null); },
  listItems: owner => B.listItems(T(), owner),
  saveItem: (owner, item) => B.saveItem(T(), owner, item),
  deleteItem: id => B.deleteItem(T(), id),
  listLooks: owner => B.listLooks(T(), owner),
  saveLook: (owner, look) => B.saveLook(T(), owner, look),
  deleteLook: id => B.deleteLook(T(), id),
  listUsers: () => B.listUsers(T()),
  createUser: (u, p, r) => B.createUser(T(), u, p, r),
  updateUser: (u, p, r) => B.updateUser(T(), u, p, r),
  deleteUser: u => B.deleteUser(T(), u),
  settings: () => B.settings(T()),
  setSetting: (k, v) => B.setSetting(T(), k, v),
  adminUser: (u, action, value) => B.adminUser(T(), u, action, value),
  moveItem: (id, to, copy) => B.moveItem(T(), id, to, copy),
  activity: n => B.activity(T(), n),
  exportAll: () => B.exportAll(T()),
};
