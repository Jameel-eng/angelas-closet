// ─────────────────────────────────────────────────────────────
//  Daily — snap what you wore today and keep a streak going.
//  Entries are stored with the saved looks as { kind: 'daily', date, photo }.
// ─────────────────────────────────────────────────────────────
export const FLAME = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22c4 0 7-2.8 7-6.8 0-3.6-2.4-5.6-3.6-8.6-.5 1.8-1.5 2.9-2.6 3.4C13 6.6 11.6 3.8 9 2c.4 3.4-1.4 5.4-3 7.4C4.8 11 5 12.6 5 15.2 5 19.2 8 22 12 22z"/><path d="M12 22c-1.8 0-3-1.3-3-3 0-2 1.6-2.8 2.2-4.4.9 1 2.2 1.4 2.6 3 .4-.4.7-1 .8-1.6.9.9 1.4 1.9 1.4 3 0 1.7-1.6 3-4 3z"/></svg>';

const MILESTONES = [3, 7, 14, 30, 50, 100, 200, 365];
const pad = n => String(n).padStart(2, '0');
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromKey = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const shift = (k, n) => { const d = fromKey(k); d.setDate(d.getDate() + n); return dayKey(d); };
const nice = k => fromKey(k).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
const short = k => fromKey(k).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

export const isDaily = l => l && l.kind === 'daily';

// newest entry per day
function entries(S) {
  const m = new Map();
  for (const l of S.looks) if (isDaily(l) && l.date && (!m.has(l.date) || m.get(l.date).created_at < l.created_at)) m.set(l.date, l);
  return m;
}

export function streaks(dates) {
  const today = dayKey();
  let cur = 0, k = dates.has(today) ? today : shift(today, -1);
  while (dates.has(k)) { cur++; k = shift(k, -1); }
  let best = 0, run = 0, prev = null;
  for (const d of [...dates].sort()) { run = prev && shift(prev, 1) === d ? run + 1 : 1; best = Math.max(best, run); prev = d; }
  return { cur, best, doneToday: dates.has(today) };
}

async function shrink(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('That photo could not be opened')); i.src = url; });
    const s = Math.min(1, 720 / Math.max(img.width, img.height));
    const cv = document.createElement('canvas'); cv.width = Math.round(img.width * s); cv.height = Math.round(img.height * s);
    cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
    return cv.toDataURL('image/jpeg', 0.78);
  } finally { URL.revokeObjectURL(url); }
}

export function renderDaily(v, ctx) {
  const { S, api, esc, toast, guard, modal, confirmBox, banner, bindBanner, $, $$, I } = ctx;
  const map = entries(S);
  const { cur, best, doneToday } = streaks(new Set(map.keys()));
  const today = dayKey();
  const list = [...map.values()].sort((a, b) => (a.date < b.date ? 1 : -1));
  const week = Array.from({ length: 7 }, (_, i) => shift(today, i - 6));
  const mine = !S.owner || S.owner.toLowerCase() === S.user.username.toLowerCase();
  const who = mine ? 'your' : `${esc(S.owner)}'s`;
  const msg = cur === 0 ? (list.length ? 'Your streak ended. Start a new one today.' : 'Snap what you wear each day and build a streak.')
    : doneToday ? `${cur === 1 ? 'Day one done.' : 'You are on fire.'} Come back tomorrow to keep it going.`
    : `Post today's outfit to keep your ${cur}-day streak alive.`;

  v.innerHTML = `
  <div class="page-head"><div><p class="eyebrow">Outfit diary</p><h1 class="display">Daily <em>fits</em></h1>${banner()}</div></div>
  <section class="daily-top">
    <div class="glass streak-card ${cur ? 'lit' : ''} ${doneToday ? 'done' : ''}">
      <div class="streak-flame">${FLAME}</div>
      <div class="streak-num">${cur}</div>
      <div class="streak-lbl">day streak</div>
      <p class="muted streak-msg">${msg}</p>
      <div class="week">${week.map(k => `<div class="wd ${map.has(k) ? 'on' : ''} ${k === today ? 'today' : ''}"><span>${fromKey(k).toLocaleDateString(undefined, { weekday: 'narrow' })}</span><i>${map.has(k) ? '✓' : ''}</i></div>`).join('')}</div>
      <div class="streak-stats"><div><b>${best}</b><span>best streak</span></div><div><b>${list.length}</b><span>days logged</span></div></div>
    </div>
    <div class="glass today-card">
      ${map.has(today)
        ? `<img src="${map.get(today).photo}" alt="Today's outfit"><div class="today-over"><span class="pill-ok">✓ Today is logged</span><button class="btn btn-ghost btn-sm" data-snap>${I.camera} Retake</button></div>`
        : `<button class="snap-big" data-snap><span class="snap-ring">${I.camera}</span><b>Capture today's outfit</b><span class="muted">${nice(today)}</span></button>`}
    </div>
  </section>
  <input type="file" accept="image/*" id="dailyFile" hidden>
  <h2 class="section-title">${mine ? 'Your' : who} outfit diary</h2>
  ${list.length ? `<div class="diary">${list.map(l => `<button class="diary-cell" data-d="${l.date}"><img src="${l.photo}" alt="" loading="lazy"><span>${short(l.date)}</span></button>`).join('')}</div>`
    : `<p class="muted" style="padding:10px 2px 40px">No outfits yet. Your daily photos will show up here.</p>`}`;

  bindBanner(v);
  const file = $('#dailyFile', v);
  $$('[data-snap]', v).forEach(b => b.onclick = () => file.click());
  file.onchange = async () => {
    const f = file.files[0]; file.value = ''; if (!f) return;
    let photo; try { photo = await shrink(f); } catch (e) { return toast(e.message, true); }
    const old = map.get(today);
    const rec = await guard(() => api.saveLook(S.owner, { kind: 'daily', date: today, photo }));
    if (old) { await api.deleteLook(old.id).catch(() => {}); S.looks = S.looks.filter(l => l.id !== old.id); }
    S.looks.unshift(rec);
    const next = streaks(new Set(entries(S).keys())).cur;
    renderDaily(v, ctx);
    if (old) toast('Today\'s outfit updated');
    else if (MILESTONES.includes(next)) celebrate(next);
    else toast(next > 1 ? `🔥 ${next}-day streak!` : 'Outfit logged. Streak started!');
  };
  $$('[data-d]', v).forEach(b => b.onclick = () => {
    const l = map.get(b.dataset.d);
    const m = modal(`<img class="diary-big" src="${l.photo}" alt=""><h2 style="margin-top:14px">${nice(l.date)}</h2>
      <div style="display:flex;gap:8px;margin-top:14px"><button class="btn btn-danger btn-sm" data-del>Delete this day</button></div>`, 'diary-modal');
    $('[data-del]', m.el).onclick = async () => {
      if (!(await confirmBox('Delete this outfit?', `The photo from ${esc(nice(l.date))} will be removed. This can break the streak.`))) return;
      await guard(() => api.deleteLook(l.id));
      S.looks = S.looks.filter(x => x.id !== l.id); m.close(); renderDaily(v, ctx); toast('Day removed');
    };
  });

  function celebrate(n) {
    const m = modal(`<div class="celebrate"><div class="streak-flame big">${FLAME}</div><div class="streak-num">${n}</div>
      <h2>${n}-day streak!</h2><p class="muted">You have logged your outfit ${n} days in a row. Keep going!</p>
      <button class="btn btn-primary" data-ok>Keep it up</button></div>`);
    $('[data-ok]', m.el).onclick = m.close;
  }
}
