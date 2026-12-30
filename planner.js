/* Day planner: rule-based time blocking. Reads tasks, never writes them. */
(function () {
  'use strict';
  const KEY = 'cozy_planner_v1', BREAK = 10;
  const shell = document.getElementById('appShell');
  const read = (k) => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (_e) { return {}; } };
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const pad = (n) => String(n).padStart(2, '0');
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const toMin = (s) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5));
  const clock = (m) => new Date(2000, 0, 1, 0, m).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  const due = () => (read('cozy_tasks_v2').tasks || []).filter((t) => !t.completed && (!t.date || t.date <= today()));

  const view = document.createElement('section');
  view.className = 'rm-screen';
  view.hidden = true;
  shell.appendChild(view);
  let saved = read(KEY), locked = [];

  function build() {
    const mins = saved.mins || {};
    const tasks = due().map((t) => ({ t, len: mins[t.id] || (t.priority === 'high' ? 60 : 30) }));
    const isFixed = (x) => x.t.time && x.t.date === today();
    const blocks = tasks.filter(isFixed).map((x) => ({ id: x.t.id, start: toMin(x.t.time), len: x.len, fixed: true }));
    const now = new Date();
    const from = Math.max(toMin(saved.from || '09:00'), Math.ceil((now.getHours() * 60 + now.getMinutes()) / 5) * 5);
    const end = toMin(saved.to || '18:00');
    // Order: high priority first, then oldest due date, then oldest task.
    const rank = (x) => `${x.t.priority === 'high' ? 0 : 1}|${x.t.date || '9999'}|${x.t.createdAt || 0}`;
    const left = [];
    tasks.filter((x) => !isFixed(x)).sort((a, b) => rank(a).localeCompare(rank(b))).forEach((x) => {
      let start = from;
      [...blocks].sort((a, b) => a.start - b.start).forEach((b) => {
        if (start + x.len + BREAK > b.start && start < b.start + b.len + BREAK) start = b.start + b.len + BREAK;
      });
      if (start + x.len <= end) blocks.push({ id: x.t.id, start, len: x.len });
      else left.push(x.t.id);
    });
    saved.plan = { date: today(), blocks: blocks.sort((a, b) => a.start - b.start), left };
    store();
  }

  function store() {
    try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch (_e) { /* plan stays in memory */ }
  }

  function render() {
    const all = new Map((read('cozy_tasks_v2').tasks || []).map((t) => [t.id, t]));
    const { blocks, left } = saved.plan;
    const planned = new Set([...blocks.map((b) => b.id), ...left]);
    const fresh = due().filter((t) => !planned.has(t.id)).length;
    let last = 0;
    const rows = blocks.filter((b) => all.has(b.id)).map((b) => {
      const t = all.get(b.id), overlap = b.start < last;
      last = Math.max(last, b.start + b.len);
      return `<article class="rm-card">
        <small>${clock(b.start)} to ${clock(b.start + b.len)}${b.fixed ? ', your set time' : ''}${overlap ? ', overlaps the block before' : ''}</small>
        <div style="font-weight:800;overflow-wrap:anywhere;${t.completed ? 'text-decoration:line-through' : ''}">${esc(t.title)}</div>
        <select class="text-input" data-len="${esc(b.id)}" aria-label="Block length">${[...new Set([15, 30, 45, 60, 90, 120, b.len])].sort((a, z) => a - z).map((n) => `<option value="${n}"${n === b.len ? ' selected' : ''}>${n} min</option>`).join('')}</select>
        ${t.completed ? '' : `<button class="rm-btn" data-plan="start" data-id="${esc(b.id)}" data-min="${b.len}">Start timebox</button>`}
      </article>`;
    }).join('');
    const missed = left.filter((id) => all.has(id)).map((id) => `<li>${esc(all.get(id).title)}</li>`).join('');
    view.innerHTML = `
      <div class="rm-bar"><button class="rm-btn" data-plan="close">‹ Back</button><h2>My day</h2><button class="rm-btn rm-main" data-plan="redo">Replan</button></div>
      <div class="rm-row"><label>Start<input class="text-input" type="time" data-set="from" value="${esc(saved.from || '09:00')}"></label>
        <label>Finish<input class="text-input" type="time" data-set="to" value="${esc(saved.to || '18:00')}"></label></div>
      <div class="rm-card" id="tbox" hidden><strong></strong> <button class="rm-btn" data-plan="stop">Stop</button></div>
      ${fresh ? `<p>${fresh} new task(s). Tap Replan to include them.</p>` : ''}
      ${rows || '<p>No blocks yet. Add a task for today, or move the finish time later.</p>'}
      ${missed ? `<div><strong>Didn’t fit today</strong><ul>${missed}</ul></div>` : ''}`;
    tick();
  }

  function tick() {
    const box = view.querySelector('#tbox');
    if (!box) return;
    box.hidden = !saved.timer;
    if (!saved.timer) return;
    const s = Math.max(0, Math.round((saved.timer.end - Date.now()) / 1000));
    box.querySelector('strong').textContent = s ? `${saved.timer.title}: ${Math.floor(s / 60)}:${pad(s % 60)} left` : `Time’s up for ${saved.timer.title}. Stop and move on.`;
    if (!s && !saved.timer.rang) { saved.timer.rang = true; store(); if (navigator.vibrate) navigator.vibrate([200, 100, 200]); }
  }
  setInterval(tick, 1000);

  function open() {
    saved = read(KEY);
    if (!saved.plan || saved.plan.date !== today()) build();
    locked = [...shell.children].filter((el) => el !== view && !el.inert);
    locked.forEach((el) => { el.inert = true; });
    render();
    view.hidden = false;
  }

  shell.addEventListener('click', (e) => {
    const b = e.target.closest('[data-plan]');
    if (!b) return;
    if (b.dataset.plan === 'open') open();
    else if (b.dataset.plan === 'redo') { build(); render(); }
    else if (b.dataset.plan === 'start') {
      const t = due().find((x) => x.id === b.dataset.id);
      saved.timer = { title: t ? t.title : 'Task', end: Date.now() + Number(b.dataset.min) * 60000 };
      store(); tick(); view.scrollTop = 0;
    } else if (b.dataset.plan === 'stop') { delete saved.timer; store(); tick(); }
    else { view.hidden = true; locked.forEach((el) => { el.inert = false; }); }
  });
  view.addEventListener('change', (e) => {
    const { len, set } = e.target.dataset;
    if (len) saved.mins = { ...saved.mins, [len]: Number(e.target.value) };
    else if (set && e.target.value) saved[set] = e.target.value;
    else return;
    build();
    render();
  });

  const button = (cls, text) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = cls; b.dataset.plan = 'open'; b.textContent = text;
    b.setAttribute('aria-label', 'Plan my day');
    return b;
  };
  shell.querySelector('.rm-home').appendChild(button('rm-btn rm-main', '🗓️ Plan my day'));
  shell.querySelector('.top-header').appendChild(button('menu-square-btn', '🗓️'));
})();
