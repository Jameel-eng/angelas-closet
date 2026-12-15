// ─────────────────────────────────────────────────────────────
//  Admin control room: members, activity, settings, backup.
// ─────────────────────────────────────────────────────────────
import { isDaily, streaks, dayKey, FLAME } from './daily.js?v=20261215172818';
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

const ago = iso => {
  if (!iso) return 'never';
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 86400 * 30) return `${Math.floor(s / 86400)} d ago`;
  return new Date(iso).toLocaleDateString();
};
const online = u => u.last_seen && Date.now() - new Date(u.last_seen).getTime() < 10 * 60 * 1000;
const genPassword = () => {
  const w = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return [...crypto.getRandomValues(new Uint32Array(10))].map(n => w[n % w.length]).join('');
};

const ICON = {
  members: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c1.8.7 3 2.4 3.5 5.2"/></svg>',
  activity: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12h4l3-8 4 16 3-8h4"/></svg>',
  settings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/></svg>',
  daily: FLAME,
  backup: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 10l5 5 5-5"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg>',
};

let users = [];

export async function renderAdmin(v, ctx) {
  const { S, api, esc, guard } = ctx;
  v.innerHTML = `<div class="page-head"><div><p class="eyebrow">Control room</p><h1 class="display">Admin <em>panel</em></h1></div></div>
    <div class="glass empty"><span class="spinner" style="border-color:rgba(255,255,255,.2);border-top-color:#fff"></span></div>`;
  try { users = await guard(() => api.listUsers()); } catch { return; }
  const n = k => users.reduce((a, u) => a + Number(u[k] || 0), 0);
  const tabs = [['members', 'Members'], ['daily', 'Daily looks'], ['activity', 'Activity'], ['settings', 'Settings'], ['backup', 'Backup']];
  v.innerHTML = `
    <div class="page-head">
      <div><p class="eyebrow">Control room</p><h1 class="display">Admin <em>panel</em></h1></div>
      <div class="seg admin-tabs">${tabs.map(([k, l]) => `<button data-atab="${k}" class="${S.adminTab === k ? 'on' : ''}">${ICON[k]}${l}</button>`).join('')}</div>
    </div>
    ${ctx.isCloud ? '' : `<div class="notice"><b>Local mode.</b> Data is stored in this browser only.</div>`}
    <div class="stats">
      <div class="glass stat"><p class="eyebrow">Members</p><b>${users.length}</b></div>
      <div class="glass stat"><p class="eyebrow">Online now</p><b>${users.filter(online).length}</b></div>
      <div class="glass stat"><p class="eyebrow">Pieces stored</p><b>${n('items')}</b></div>
      <div class="glass stat"><p class="eyebrow">Saved looks</p><b>${n('looks')}</b></div>
      <div class="glass stat"><p class="eyebrow">Suspended</p><b>${users.filter(u => u.suspended).length}</b></div>
    </div>
    <div id="atab"></div>`;
  $$('[data-atab]', v).forEach(b => b.onclick = () => { S.adminTab = b.dataset.atab; renderAdmin(v, ctx); });
  const box = $('#atab', v);
  ({ members: tabMembers, daily: tabDaily, activity: tabActivity, settings: tabSettings, backup: tabBackup })[S.adminTab](box, ctx, () => renderAdmin(v, ctx));
}

// ── daily looks: everyone's outfit diary at a glance ──────
async function tabDaily(box, ctx) {
  const { api, esc, guard, modal } = ctx;
  box.innerHTML = `<div class="glass empty"><span class="spinner" style="border-color:rgba(255,255,255,.2);border-top-color:#fff"></span></div>`;
  let rows;
  try {
    rows = await guard(() => Promise.all(users.map(async u => {
      const m = new Map();
      for (const l of await api.listLooks(u.username)) if (isDaily(l) && l.date && (!m.has(l.date) || m.get(l.date).created_at < l.created_at)) m.set(l.date, l);
      return { u, m, ...streaks(new Set(m.keys())) };
    })));
  } catch { return; }
  rows.sort((a, b) => b.doneToday - a.doneToday || b.cur - a.cur || b.m.size - a.m.size);
  const today = dayKey();
  const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - (6 - i)); return dayKey(d); });
  const posted = rows.filter(r => r.doneToday).length;
  box.innerHTML = `
    <p class="muted" style="margin:0 2px 16px">${posted} of ${rows.length} posted today's outfit.</p>
    <div class="dl-list">${rows.map((r, i) => `
      <div class="glass dl-row">
        <div class="dl-head">
          <span class="avatar">${esc(r.u.username[0].toUpperCase())}</span>
          <div class="name"><b>${esc(r.u.username)}</b><small>${r.m.size} day${r.m.size == 1 ? '' : 's'} logged · best ${r.best}</small></div>
          <span class="dl-streak ${r.cur ? 'lit' : ''}">${FLAME}<b>${r.cur}</b></span>
          <button class="btn btn-ghost btn-sm" data-diary="${esc(r.u.username)}">Open diary</button>
        </div>
        <div class="dl-week">${days.map(d => { const l = r.m.get(d); const lbl = new Date(d + 'T12:00').toLocaleDateString(undefined, { weekday: 'short' });
          return l ? `<button class="dl-day" data-row="${i}" data-day="${d}"><img src="${l.photo}" alt="" loading="lazy"><span>${d === today ? 'Today' : lbl}</span></button>`
                   : `<div class="dl-day none"><span>${d === today ? 'Today' : lbl}</span></div>`; }).join('')}</div>
      </div>`).join('')}</div>`;
  $$('[data-diary]', box).forEach(b => b.onclick = () => ctx.openDaily(b.dataset.diary));
  $$('[data-day]', box).forEach(b => b.onclick = () => {
    const r = rows[+b.dataset.row], l = r.m.get(b.dataset.day);
    const date = new Date(l.date + 'T12:00').toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
    modal(`<img class="diary-big" src="${l.photo}" alt=""><h2 style="margin-top:14px">${esc(r.u.username)}</h2><p class="muted">${date}</p>`, 'diary-modal');
  });
}

// ── members ────────────────────────────────────────────────
function tabMembers(box, ctx, refresh) {
  const { S, api, esc, toast, guard } = ctx;
  const me = S.user.username.toLowerCase();
  const rows = () => {
    const q = S.userQuery.trim().toLowerCase();
    const list = users.filter(u => !q || u.username.toLowerCase().includes(q));
    return list.length ? list.map(u => {
      const isMe = u.username.toLowerCase() === me;
      return `<div class="urow ${u.suspended ? 'is-suspended' : ''}">
        <span class="avatar">${esc(u.username[0].toUpperCase())}<i class="status-dot ${online(u) ? 'on' : ''}"></i></span>
        <div class="name"><b>${esc(u.username)}
          ${u.role === 'admin' ? '<span class="badge">Admin</span>' : ''}
          ${isMe ? '<span class="badge you">You</span>' : ''}
          ${u.suspended ? '<span class="badge danger">Suspended</span>' : ''}
          ${ctx.isCloud && u.role !== 'admin' && !Number(u.passkeys) ? '<span class="badge wait">Waiting for Face ID</span>' : ''}</b>
          <small>${u.items} pieces · ${u.looks} looks · ${online(u) ? '<span class="ok">online now</span>' : 'active ' + ago(u.last_seen)} · ${u.sessions ?? 0} device${u.sessions == 1 ? '' : 's'} signed in${Number(u.passkeys) ? ` · Face ID on ${u.passkeys} device${u.passkeys == 1 ? '' : 's'}` : ''}</small></div>
        <div class="acts">
          <button class="btn btn-ghost btn-sm" data-open="${esc(u.username)}">Open closet</button>
          <button class="btn btn-danger btn-sm" data-empty="${esc(u.username)}" ${Number(u.items) + Number(u.looks) ? '' : 'disabled'} title="Delete every piece and saved look">Empty closet</button>
          <button class="btn btn-primary btn-sm" data-manage="${esc(u.username)}">Manage</button>
        </div></div>`;
    }).join('') : '<p class="muted" style="padding:20px">No member matches that search.</p>';
  };
  box.innerHTML = `
    <div class="admin-cols">
      <div class="glass panel">
        <h3>Create an account</h3>
        <p class="muted" style="font-size:14px;line-height:1.6;margin:-8px 0 18px">Nobody can sign up on their own — every account is created here. ${ctx.isCloud ? 'A new member signs in once with these details and must set up Face ID; only then is the account active.' : ''}</p>
        <form id="newUser">
          <div class="field"><label>Username</label><input class="input" name="u" required autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="e.g. sara"></div>
          <div class="field"><label>Password</label><div class="pw-wrap"><input class="input" name="p" required autocomplete="off" minlength="4"><button type="button" data-gen>Generate</button></div></div>
          <div class="field"><label>Role</label><select class="input" name="r"><option value="user">Member</option><option value="admin">Admin</option></select></div>
          <button class="btn btn-primary" type="submit" style="margin-top:6px">Create account</button>
        </form>
      </div>
      <div class="glass panel">
        <div class="panel-head"><h3>All members</h3><input class="input search" id="uq" placeholder="Search members…" value="${esc(S.userQuery)}"></div>
        <div class="users" id="ulist">${rows()}</div>
      </div>
    </div>`;
  const f = $('#newUser', box);
  $('[data-gen]', f).onclick = () => { f.p.value = genPassword(); };
  f.onsubmit = async e => {
    e.preventDefault(); const b = f.querySelector('button[type=submit]'); b.disabled = true;
    const u = f.u.value.trim(), p = f.p.value;
    try {
      await guard(() => api.createUser(u, p, f.r.value));
      credentialsCard(ctx, u, p, 'Account created');
      refresh();
    } catch { b.disabled = false; }
  };
  const bindRows = () => {
    $$('[data-open]', box).forEach(b => b.onclick = () => ctx.openCloset(b.dataset.open));
    $$('[data-empty]', box).forEach(b => b.onclick = async () => { if (await ctx.emptyCloset(b.dataset.empty)) refresh(); });
    $$('[data-manage]', box).forEach(b => b.onclick = () => manageUser(ctx, users.find(u => u.username === b.dataset.manage), refresh));
  };
  $('#uq', box).oninput = e => { S.userQuery = e.target.value; $('#ulist', box).innerHTML = rows(); bindRows(); };
  bindRows();
}

function credentialsCard(ctx, u, p, title) {
  const { modal, esc, toast } = ctx;
  const text = `Angela's Closet\n${location.href.split('#')[0]}\nUsername: ${u}\nPassword: ${p}`;
  const m = modal(`<p class="eyebrow">${esc(title)}</p><h2>Share these details</h2>
    <p class="muted" style="margin:6px 0 18px;line-height:1.6">Send them to <b>${esc(u)}</b> privately. The password is shown only now. On their first sign-in they will set up Face ID, and after that the app opens with their face.</p>
    <pre class="cred">${esc(text)}</pre>
    <div class="foot"><div class="right"><button class="btn btn-ghost" data-close>Done</button><button class="btn btn-primary" data-copy>Copy details</button></div></div>`, 'narrow');
  $('[data-close]', m.el).onclick = m.close;
  $('[data-copy]', m.el).onclick = async () => { try { await navigator.clipboard.writeText(text); toast('Copied'); } catch { toast('Select the text and copy it', true); } };
}

function manageUser(ctx, u, refresh) {
  if (!u) return;
  const { S, api, esc, toast, modal, confirmBox, guard } = ctx;
  const isMe = u.username.toLowerCase() === S.user.username.toLowerCase();
  const act = (key, icon, title, sub, cls = '') => `<button class="act ${cls}" data-a="${key}"><span class="act-ic">${icon}</span><b>${title}</b><small>${sub}</small></button>`;
  const m = modal(`
    <div class="manage-head"><span class="avatar big">${esc(u.username[0].toUpperCase())}<i class="status-dot ${online(u) ? 'on' : ''}"></i></span>
      <div><p class="eyebrow">Manage member</p><h2>${esc(u.username)}</h2>
      <p class="muted" style="font-size:13.5px">${u.role === 'admin' ? 'Admin' : 'Member'} · joined ${new Date(u.created_at).toLocaleDateString()} · last sign-in ${ago(u.last_login)} · ${u.suspended ? '<b style="color:var(--danger)">suspended</b>' : 'active'}</p></div></div>
    <div class="act-grid">
      ${act('open', '👗', 'Open closet', `${u.items} pieces, ${u.looks} looks`)}
      ${act('rename', '✎', 'Rename', 'Change the username')}
      ${act('password', '🔑', 'New password', 'Signs them out elsewhere')}
      ${isMe ? '' : act('role', '★', u.role === 'admin' ? 'Make member' : 'Make admin', u.role === 'admin' ? 'Remove admin powers' : 'Give full control')}
      ${isMe ? '' : act(u.suspended ? 'unsuspend' : 'suspend', u.suspended ? '↺' : '⏸', u.suspended ? 'Restore access' : 'Suspend', u.suspended ? 'Let them sign in again' : 'Block sign-in, keep their data', u.suspended ? '' : 'warn')}
      ${ctx.isCloud ? act('reset_faceid', '◉', 'Reset Face ID', Number(u.passkeys) ? `Set up on ${u.passkeys} device${u.passkeys == 1 ? '' : 's'}` : 'Not set up yet', 'warn') : ''}
      ${act('signout', '⎋', 'Sign out everywhere', `${u.sessions ?? 0} device${u.sessions == 1 ? '' : 's'} signed in`)}
      ${act('clear_looks', '♡', 'Clear saved looks', 'Delete all their saved looks', 'warn')}
      ${act('clear_closet', '🗑', 'Empty closet', 'Every piece and saved look', 'danger')}
      ${isMe ? '' : act('delete', '✕', 'Delete account', 'Account, closet & looks', 'danger')}
    </div>`);
  const done = (msg) => { m.close(); toast(msg); refresh(); };
  const run = async (fn, msg) => { try { await guard(fn); done(msg); } catch {} };
  const ask = (title, html) => new Promise(res => {
    const p = modal(`<h2>${esc(title)}</h2>${html}<div class="foot"><div class="right"><button type="button" class="btn btn-ghost" data-c>Cancel</button><button class="btn btn-primary" data-ok>Save</button></div></div>`, 'narrow');
    $('[data-c]', p.el).onclick = () => { p.close(); res(null); };
    const g = $('[data-gen]', p.el); if (g) g.onclick = () => { $('[name=v]', p.el).value = genPassword(); };
    $('[data-ok]', p.el).onclick = () => { const val = $('[name=v]', p.el).value.trim(); p.close(); res(val || null); };
    setTimeout(() => $('[name=v]', p.el)?.focus(), 50);
  });
  $$('[data-a]', m.el).forEach(b => b.onclick = async () => {
    const a = b.dataset.a;
    if (a === 'open') { m.close(); return ctx.openCloset(u.username); }
    if (a === 'rename') {
      const val = await ask('Rename member', `<p class="muted" style="margin:6px 0 16px">Their closet and looks move with them.</p><input class="input" name="v" value="${esc(u.username)}" autocapitalize="none" spellcheck="false">`);
      if (!val || val === u.username) return;
      try {
        await guard(() => api.adminUser(u.username, 'rename', val));
        if (isMe) { await ctx.refreshMe(); ctx.renderShell(); }
        if (S.owner && S.owner.toLowerCase() === u.username.toLowerCase()) S.owner = val;
        done(`Renamed to ${val}`);
      } catch {}
      return;
    }
    if (a === 'password') {
      const val = await ask('New password', `<p class="muted" style="margin:6px 0 16px">For <b>${esc(u.username)}</b>. They will be signed out on other devices.</p>
        <div class="pw-wrap"><input class="input" name="v" autocomplete="off" placeholder="At least 4 characters"><button type="button" data-gen>Generate</button></div>`);
      if (!val) return;
      try { await guard(() => api.updateUser(u.username, val, null)); m.close(); credentialsCard(ctx, u.username, val, 'Password changed'); refresh(); } catch {}
      return;
    }
    if (a === 'role') return run(() => api.updateUser(u.username, null, u.role === 'admin' ? 'user' : 'admin'), 'Role updated');
    if (a === 'suspend') {
      if (!(await confirmBox(`Suspend ${u.username}?`, `They are signed out right away and cannot sign in until you restore access. Their closet is kept.`, 'Suspend'))) return;
      return run(() => api.adminUser(u.username, 'suspend'), `${u.username} is suspended`);
    }
    if (a === 'unsuspend') return run(() => api.adminUser(u.username, 'unsuspend'), `${u.username} can sign in again`);
    if (a === 'reset_faceid') {
      if (!(await confirmBox(`Reset Face ID for ${u.username}?`, `Face ID is removed from all of their devices${isMe ? '' : ' and they are signed out'}. ${u.role === 'admin' ? 'They can turn it on again after signing in with their password.' : 'On their next password sign-in they must set up Face ID again.'}`, 'Reset Face ID'))) return;
      return run(() => api.resetFaceId(u.username), `Face ID reset for ${u.username}`);
    }
    if (a === 'signout') return run(() => api.adminUser(u.username, 'signout'), isMe ? 'Signed out your other devices' : `${u.username} was signed out everywhere`);
    if (a === 'clear_looks') {
      if (!(await confirmBox('Clear saved looks?', `All <b>${u.looks}</b> saved looks of <b>${esc(u.username)}</b> will be deleted. This cannot be undone.`, 'Clear looks'))) return;
      return run(() => api.adminUser(u.username, 'clear_looks'), 'Saved looks cleared');
    }
    if (a === 'clear_closet') { m.close(); if (await ctx.emptyCloset(u.username)) refresh(); return; }
    if (a === 'clear_closet_old') {
      if (!(await confirmBox('Empty this closet?', `All <b>${u.items}</b> pieces and their photos in <b>${esc(u.username)}</b>'s closet will be deleted. This cannot be undone.`, 'Empty closet'))) return;
      try { await guard(() => api.adminUser(u.username, 'clear_closet')); if ((S.owner || S.user.username).toLowerCase() === u.username.toLowerCase()) await ctx.loadCloset(); done('Closet emptied'); } catch {}
      return;
    }
    if (a === 'delete') {
      if (!(await confirmBox(`Delete ${u.username}?`, `The account <b>${esc(u.username)}</b>, their whole closet and saved looks will be permanently deleted. This cannot be undone.`, 'Delete account'))) return;
      try { await guard(() => api.deleteUser(u.username)); if (S.owner && S.owner.toLowerCase() === u.username.toLowerCase()) { S.owner = null; await ctx.loadCloset(); } done('Account deleted'); } catch {}
    }
  });
}

// ── activity ───────────────────────────────────────────────
const KINDS = {
  logins: ['login', 'login_failed', 'login_blocked', 'setup_started', 'faceid_added', 'faceid_reset'],
  accounts: ['user_created', 'user_deleted', 'user_renamed', 'role_changed', 'user_suspended', 'user_restored', 'password_changed', 'signed_out'],
  closet: ['item_added', 'item_deleted', 'item_moved', 'closet_cleared', 'looks_cleared'],
  settings: ['setting_changed', 'backup_downloaded'],
};
const SETTING_LABEL = { announcement: 'the announcement', maintenance: 'maintenance mode', strictness: 'stylist strictness' };
function describe(e, esc) {
  const A = `<b>${esc(e.actor || 'Someone')}</b>`, T = `<b>${esc(e.target || '')}</b>`, D = esc(e.detail || '');
  const own = e.actor && e.target && e.actor === e.target;
  switch (e.action) {
    case 'login': return e.detail === 'face id' ? ['◉', `${T} unlocked with Face ID`] : e.detail === 'first sign-in' ? ['✨', `${T} finished setup — account active`] : ['🔓', `${T} signed in with password`];
    case 'setup_started': return ['…', `${T} signed in for the first time and is setting up Face ID`];
    case 'faceid_added': return ['◉', `${T} turned on Face ID${D ? ' on ' + D : ''}`];
    case 'faceid_reset': return ['↺', `${A} reset Face ID for ${T}`, 'bad'];
    case 'login_failed': return ['⚠️', `Wrong password for ${T}`, 'bad'];
    case 'login_blocked': return ['⛔', `${T} was blocked from signing in (${D})`, 'bad'];
    case 'user_created': return ['✨', `${A} created the account ${T}${D === 'admin' ? ' (admin)' : ''}`];
    case 'user_deleted': return ['✕', `${A} deleted the account ${T}`, 'bad'];
    case 'user_renamed': return ['✎', `${A} renamed ${esc((e.detail || '').replace(/^was /, ''))} to ${T}`];
    case 'role_changed': return ['★', `${A} made ${T} ${D === 'admin' ? 'an admin' : 'a member'}`];
    case 'user_suspended': return ['⏸', `${A} suspended ${T}`, 'bad'];
    case 'user_restored': return ['↺', `${A} restored access for ${T}`];
    case 'password_changed': return ['🔑', `${A} changed ${own ? 'their' : T + '’s'} password`];
    case 'signed_out': return ['⎋', `${A} signed ${own ? 'out their other devices' : T + ' out everywhere'}`];
    case 'item_added': return ['＋', `${A} added “${D}” to ${own ? 'their' : T + '’s'} closet`];
    case 'item_deleted': return ['−', `${A} removed “${D}” from ${own ? 'their' : T + '’s'} closet`];
    case 'item_moved': return ['⇄', `${A} moved “${esc((e.detail || '').replace(/ \(from .*\)$/, ''))}” to ${T}’s closet`];
    case 'closet_cleared': return ['🗑', `${A} emptied ${T}’s closet`, 'bad'];
    case 'looks_cleared': return ['♡', `${A} cleared ${T}’s saved looks`];
    case 'setting_changed': return ['⚙︎', `${A} changed ${SETTING_LABEL[e.target] || esc(e.target)}`];
    case 'backup_downloaded': return ['⤓', `${A} downloaded a full backup`];
    default: return ['•', `${A} ${esc(e.action)} ${T}`];
  }
}
async function tabActivity(box, ctx) {
  const { api, esc, guard, S } = ctx;
  box.innerHTML = `<div class="glass panel"><div class="spinner" style="border-color:rgba(255,255,255,.2);border-top-color:#fff"></div></div>`;
  let events = [];
  try { events = await guard(() => api.activity(400)); } catch { return; }
  let kind = 'all', who = '';
  const paint = () => {
    const list = events.filter(e => (kind === 'all' || KINDS[kind].includes(e.action)) &&
      (!who || [e.actor, e.target].some(x => (x || '').toLowerCase().includes(who))));
    $('#feed', box).innerHTML = list.length ? list.map(e => {
      const [ic, text, cls] = describe(e, esc);
      return `<div class="ev ${cls || ''}"><span class="ev-ic">${ic}</span><p>${text}</p><time title="${new Date(e.at).toLocaleString()}">${ago(e.at)}</time></div>`;
    }).join('') : `<p class="muted" style="padding:24px 4px">${ctx.isCloud ? 'Nothing here yet.' : 'The activity log is available with the cloud database.'}</p>`;
  };
  box.innerHTML = `<div class="glass panel">
    <div class="panel-head"><h3>Activity</h3>
      <div class="chip-group">${[['all', 'Everything'], ['logins', 'Sign-ins'], ['accounts', 'Accounts'], ['closet', 'Closets'], ['settings', 'Settings']]
        .map(([k, l]) => `<button class="chip ${k === 'all' ? 'on' : ''}" data-k="${k}">${l}</button>`).join('')}</div>
      <input class="input search" id="who" placeholder="Filter by member…">
      <button class="btn btn-ghost btn-sm" data-refresh>Refresh</button></div>
    <div class="feed" id="feed"></div></div>`;
  $$('[data-k]', box).forEach(b => b.onclick = () => { kind = b.dataset.k; $$('[data-k]', box).forEach(x => x.classList.toggle('on', x === b)); paint(); });
  $('#who', box).oninput = e => { who = e.target.value.trim().toLowerCase(); paint(); };
  $('[data-refresh]', box).onclick = () => tabActivity(box, ctx);
  paint();
}

// ── settings ───────────────────────────────────────────────
function tabSettings(box, ctx, refresh) {
  const { S, api, esc, toast, guard, confirmBox } = ctx;
  const ann = S.settings.announcement?.text || '';
  const maint = !!S.settings.maintenance?.on;
  const level = S.settings.strictness?.level || 'balanced';
  box.innerHTML = `<div class="settings-grid">
    <div class="glass panel">
      <h3>Announcement</h3>
      <p class="muted setting-help">A message shown at the top of the app for every member — news, a style tip, anything.</p>
      <textarea class="input" id="ann" rows="3" maxlength="280" placeholder="e.g. New season! Add your summer pieces ☀︎">${esc(ann)}</textarea>
      <div class="row-end"><button class="btn btn-ghost btn-sm" data-ann-clear ${ann ? '' : 'disabled'}>Remove</button><button class="btn btn-primary btn-sm" data-ann-save>Publish</button></div>
    </div>
    <div class="glass panel">
      <h3>Maintenance lock</h3>
      <p class="muted setting-help">Close the closet for everyone except admins. Members who are signed in are signed out on their next action.</p>
      <label class="switch-row"><span class="switch ${maint ? 'on' : ''}" data-maint role="switch" aria-checked="${maint}" tabindex="0"><i></i></span>
        <b>${maint ? 'Closed — only admins can sign in' : 'Open for all members'}</b></label>
    </div>
    <div class="glass panel">
      <h3>Stylist strictness</h3>
      <p class="muted setting-help">How good a match must be before the stylist shows it to members.</p>
      <div class="seg">${[['relaxed', 'Relaxed'], ['balanced', 'Balanced'], ['strict', 'Strict']].map(([k, l]) => `<button data-lvl="${k}" class="${level === k ? 'on' : ''}">${l}</button>`).join('')}</div>
      <p class="muted setting-help" style="margin-top:12px">${{ relaxed: 'Shows more variety — every look scores 60% or higher.', balanced: 'The default — every look scores 68% or higher.', strict: 'Only showstoppers — every look scores 78% or higher. Small closets may get fewer looks.' }[level]}</p>
    </div>
  </div>`;
  const save = async (key, value, msg) => {
    try { await guard(() => api.setSetting(key, value)); S.settings = { ...S.settings, [key]: value }; toast(msg); ctx.renderShell(); } catch {}
  };
  $('[data-ann-save]', box).onclick = () => {
    const t = $('#ann', box).value.trim();
    if (!t) return toast('Write a message first', true);
    save('announcement', { text: t, at: new Date().toISOString() }, 'Announcement published');
  };
  $('[data-ann-clear]', box).onclick = () => save('announcement', { text: '' }, 'Announcement removed');
  const sw = $('[data-maint]', box);
  const toggle = async () => {
    if (!maint && !(await confirmBox('Close the closet?', 'Only admins will be able to use the app until you open it again.', 'Close it'))) return;
    save('maintenance', { on: !maint }, maint ? 'The closet is open again' : 'Maintenance lock is on');
  };
  sw.onclick = toggle; sw.onkeydown = e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); toggle(); } };
  $$('[data-lvl]', box).forEach(b => b.onclick = () => { S.results = []; save('strictness', { level: b.dataset.lvl }, `Stylist set to ${b.textContent}`); });
}

// ── backup ─────────────────────────────────────────────────
function tabBackup(box, ctx) {
  const { api, toast, guard } = ctx;
  const n = k => users.reduce((a, u) => a + Number(u[k] || 0), 0);
  box.innerHTML = `<div class="glass panel backup">
    <span class="backup-ic">${ICON.backup}</span>
    <div><h3>Full backup</h3>
      <p class="muted setting-help">Download everything in one file: ${users.length} accounts, ${n('items')} pieces with their photos, ${n('looks')} saved looks and all settings. Passwords are never included. Keep it somewhere safe.</p>
      <button class="btn btn-primary" data-dl>Download backup</button></div>
  </div>`;
  $('[data-dl]', box).onclick = async e => {
    const b = e.currentTarget; b.disabled = true; b.innerHTML = '<span class="spinner"></span>';
    try {
      const data = await guard(() => api.exportAll());
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' }));
      const a = document.createElement('a'); a.href = url; a.download = `angelas-closet-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000);
      toast('Backup downloaded');
    } catch {}
    b.disabled = false; b.textContent = 'Download backup';
  };
}
