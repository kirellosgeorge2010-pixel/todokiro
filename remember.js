/* Home screen + Remember notebook. Loads BEFORE app.js so the backup sees untouched data. */
(function () {
  'use strict';
  const KEY = 'cozy_remember_v1';
  const BACKUP = 'cozy_backup_before_remember';

  // One-time, never-overwritten copy of the existing to-do data (read only).
  try {
    if (!localStorage.getItem(BACKUP)) {
      const data = {};
      ['cozy_tasks_v2', 'buddy_todo_state_v1'].forEach((k) => {
        const v = localStorage.getItem(k);
        if (v !== null) data[k] = v;
      });
      if (Object.keys(data).length) localStorage.setItem(BACKUP, JSON.stringify({ at: Date.now(), data }));
    }
  } catch (_e) { /* storage unavailable or full */ }

  const shell = document.getElementById('appShell');
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const when = (t) => new Date(t).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
  const dayKey = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const parseTags = (s) => [...new Set(s.split(',').map((t) => t.trim()).filter(Boolean))];

  // Returns null if saved notes are unreadable, so they are never overwritten.
  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return [];
      const d = JSON.parse(raw);
      return Array.isArray(d.notes) ? d.notes : null;
    } catch (_e) { return null; }
  }
  function commit(change) {
    const notes = load();
    if (notes) {
      const next = change(notes) || notes;
      try { localStorage.setItem(KEY, JSON.stringify({ version: 1, notes: next })); return true; } catch (_e) { /* full */ }
    }
    alert('Could not save. Storage is full or the saved notes can’t be read. Copy your text somewhere safe.');
    return false;
  }

  const add = (tag, cls, html) => {
    const el = document.createElement(tag);
    el.className = cls; el.innerHTML = html; el.hidden = true;
    shell.appendChild(el);
    return el;
  };
  const home = add('section', 'rm-screen rm-home', `
    <h1>What’s on your mind?</h1>
    <button class="rm-door rm-door-todo" data-act="todo"><span class="rm-emoji" aria-hidden="true">✅</span><strong>To-Do List</strong><span>Things I need to do</span></button>
    <button class="rm-door rm-door-remember" data-act="remember"><span class="rm-emoji" aria-hidden="true">📔</span><strong>Remember</strong><span>Things I don’t want to forget</span></button>`);
  const list = add('section', 'rm-screen', `
    <div class="rm-bar"><button class="rm-btn" data-act="home">‹ Home</button><h2>Remember</h2><button class="rm-btn rm-main" data-act="new">＋ Note</button></div>
    <form class="rm-quick"><input class="text-input" name="q" placeholder="Jot something down and press Enter" aria-label="Quick note title"></form>
    <input class="text-input" type="search" id="rmSearch" placeholder="Search notes and tags" aria-label="Search notes">
    <div class="rm-row">
      <select class="text-input" id="rmSort" aria-label="Order"><option value="new">Newest first</option><option value="old">Oldest first</option></select>
      <select class="text-input" id="rmTag" aria-label="Tag"></select>
    </div>
    <details><summary>Filter by created date</summary><div class="rm-row">
      <label>From<input class="text-input" type="date" id="rmFrom"></label><label>To<input class="text-input" type="date" id="rmTo"></label>
      <button class="rm-btn" data-act="clear">Clear</button></div></details>
    <div id="rmCards"></div>
    <div class="rm-row"><button class="rm-btn" data-act="export">Export backup</button><button class="rm-btn" data-act="import">Import notes</button></div>
    <input type="file" id="rmFile" accept=".json,application/json" hidden>`);
  const page = add('section', 'rm-screen', '');
  const $ = (id) => document.getElementById(id);
  let current = null; // id of the note open in the editor
  let editing = false;

  function show(screen) {
    [home, list, page].forEach((s) => { s.hidden = s !== screen; });
    [...shell.children].forEach((el) => { if (!el.classList.contains('rm-screen')) el.inert = !!screen; });
  }

  function renderList() {
    const all = load();
    if (!all) { $('rmCards').innerHTML = '<p>Your saved notes can’t be read. Nothing has been changed or deleted.</p>'; return; }
    const tags = [...new Set(all.flatMap((n) => n.tags))].sort();
    const tag = tags.includes($('rmTag').value) ? $('rmTag').value : '';
    $('rmTag').innerHTML = '<option value="">All tags</option>' + tags.map((t) => `<option>${esc(t)}</option>`).join('');
    $('rmTag').value = tag;
    const q = $('rmSearch').value.trim().toLowerCase(), from = $('rmFrom').value, to = $('rmTo').value;
    const dir = $('rmSort').value === 'old' ? 1 : -1;
    const shown = all.filter((n) => (!q || [n.title, n.body, ...n.tags].join('\n').toLowerCase().includes(q))
      && (!tag || n.tags.includes(tag)) && (!from || dayKey(n.createdAt) >= from) && (!to || dayKey(n.createdAt) <= to))
      .sort((a, b) => (b.pinned - a.pinned) || dir * (a.createdAt - b.createdAt));
    $('rmCards').innerHTML = shown.map((n) => `
      <article class="rm-card">
        <button class="rm-open" data-act="open" data-id="${esc(n.id)}">
          <strong>${n.pinned ? '📌 ' : ''}${esc(n.title || 'Untitled')}</strong>
          <span class="rm-preview">${esc(n.body.slice(0, 160))}</span>
          <small>Created ${when(n.createdAt)}<br>${n.modifiedAt ? 'Edited ' + when(n.modifiedAt) : 'Original, never edited'}</small>
          ${n.tags.map((t) => `<em>${esc(t)}</em>`).join('')}
        </button>
      </article>`).join('') || `<p>${all.length ? 'No notes match. Try clearing the search or filters.' : 'No notes yet. Type above to save your first one.'}</p>`;
  }

  const find = () => (load() || []).find((n) => n.id === current);

  function openEditor(id) {
    current = id; editing = true;
    const n = find() || { title: '', body: '', tags: [], pinned: false };
    page.innerHTML = `
      <div class="rm-bar"><button class="rm-btn" data-act="back">‹ Save & back</button><span></span>
        <button class="rm-btn" data-act="pin" aria-pressed="${n.pinned}">${n.pinned ? '📌 Pinned' : 'Pin'}</button></div>
      <input class="text-input" id="rmTitle" placeholder="Title" aria-label="Title" value="${esc(n.title)}">
      <input class="text-input" id="rmTags" placeholder="Tags, separated by commas" aria-label="Tags" value="${esc(n.tags.join(', '))}">
      <textarea class="rm-paper" id="rmBody" placeholder="Write what you want to remember" aria-label="Description">${esc(n.body)}</textarea>
      ${n.createdAt ? `<small>Created ${when(n.createdAt)}<br>${n.modifiedAt ? 'Edited. Last change ' + when(n.modifiedAt) : 'Original, never edited'}</small>
      <div class="rm-row"><button class="rm-btn" data-act="history">History (${n.history.length})</button><button class="rm-btn rm-danger" data-act="delete">Delete</button></div>` : ''}`;
    show(page);
    if (!n.createdAt) $('rmTitle').focus();
  }

  // Writes the editor to storage. createdAt is only ever set once.
  function saveEditor() {
    if (!editing) return true;
    const title = $('rmTitle').value.trim(), body = $('rmBody').value.replace(/\r\n/g, '\n'), tags = parseTags($('rmTags').value);
    const old = find(), now = Date.now();
    const pinned = page.querySelector('[data-act="pin"]').getAttribute('aria-pressed') === 'true';
    if (!old && !title && !body.trim()) return true;
    const changed = !old || old.title !== title || old.body !== body || old.tags.join() !== tags.join();
    if (old && !changed && old.pinned === pinned) return true;
    const id = old ? old.id : `${now}-${Math.random().toString(36).slice(2, 8)}`;
    const ok = commit((notes) => {
      const n = notes.find((x) => x.id === id);
      if (!n) { notes.push({ id, title, body, tags, pinned, createdAt: now, modifiedAt: null, history: [] }); return; }
      if (changed) {
        n.history.push({ title: n.title, body: n.body, tags: n.tags, savedAt: n.modifiedAt || n.createdAt });
        Object.assign(n, { title, body, tags, modifiedAt: now });
      }
      n.pinned = pinned;
    });
    if (ok) current = id;
    return ok;
  }

  // Line-by-line comparison of an old version against the current text.
  function diff(a, b) {
    const x = a.split('\n'), y = b.split('\n');
    if (x.length * y.length > 1e6) return `<del>${esc(a)}</del><ins>${esc(b)}</ins>`;
    const m = Array.from({ length: x.length + 1 }, () => new Array(y.length + 1).fill(0));
    for (let i = x.length - 1; i >= 0; i--) for (let j = y.length - 1; j >= 0; j--)
      m[i][j] = x[i] === y[j] ? m[i + 1][j + 1] + 1 : Math.max(m[i + 1][j], m[i][j + 1]);
    let i = 0, j = 0, out = '';
    while (i < x.length || j < y.length) {
      if (i < x.length && j < y.length && x[i] === y[j]) { out += `<div>${esc(x[i]) || '&nbsp;'}</div>`; i++; j++; }
      else if (j >= y.length || (i < x.length && m[i + 1][j] >= m[i][j + 1])) out += `<del>− ${esc(x[i++])}</del>`;
      else out += `<ins>+ ${esc(y[j++])}</ins>`;
    }
    return out;
  }

  function openHistory() {
    const n = find();
    editing = false;
    page.innerHTML = `<div class="rm-bar"><button class="rm-btn" data-act="open" data-id="${esc(n.id)}">‹ Note</button><h2>History</h2></div>
      <p>Red lines are only in the old version. Green lines are only in the current one.</p>` +
      (n.history.map((v, i) => `<details class="rm-card"><summary>Version ${i + 1}, ${when(v.savedAt)}</summary>
        <p>Title then: <b>${esc(v.title || 'Untitled')}</b><br>Tags then: ${esc(v.tags.join(', ') || 'none')}</p>
        <div class="rm-diff">${diff(v.body, n.body)}</div>
        <button class="rm-btn" data-act="restore" data-i="${i}">Restore this version</button></details>`).reverse().join('') || '<p>No earlier versions. This note is still original.</p>');
  }

  const openList = () => { editing = false; current = null; renderList(); show(list); };

  function exportData() {
    const a = document.createElement('a');
    const file = { exportedAt: new Date().toISOString(), notes: load(), notesRaw: localStorage.getItem(KEY), todoRaw: localStorage.getItem('cozy_tasks_v2') };
    a.href = URL.createObjectURL(new Blob([JSON.stringify(file)], { type: 'application/json' }));
    a.download = `cozy-backup-${dayKey(Date.now())}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  // Import only adds notes that are missing; existing ones are left as they are.
  async function importNotes(file) {
    try {
      const incoming = JSON.parse(await file.text()).notes.filter((n) => n && typeof n.id === 'string'
        && typeof n.title === 'string' && typeof n.body === 'string' && Array.isArray(n.tags) && Array.isArray(n.history) && n.createdAt);
      let count = 0;
      if (commit((notes) => {
        const have = new Set(notes.map((n) => n.id));
        incoming.forEach((n) => { if (!have.has(n.id)) { notes.push(n); count++; } });
      })) alert(`Imported ${count} notes.`);
      renderList();
    } catch (_e) { alert('That file isn’t a Remember backup. Nothing was changed.'); }
  }

  shell.addEventListener('click', (e) => {
    const b = e.target.closest('.rm-screen [data-act], [data-act="home"]');
    if (!b) return;
    const act = b.dataset.act;
    if (act === 'todo') show(null);
    else if (act === 'home') { editing = false; show(home); }
    else if (act === 'remember') openList();
    else if (act === 'new') openEditor(null);
    else if (act === 'open') openEditor(b.dataset.id);
    else if (act === 'back') { if (saveEditor()) openList(); }
    else if (act === 'pin') {
      const on = b.getAttribute('aria-pressed') !== 'true';
      b.setAttribute('aria-pressed', on); b.textContent = on ? '📌 Pinned' : 'Pin';
    } else if (act === 'history') { if (saveEditor()) openHistory(); }
    else if (act === 'delete') {
      const id = current;
      if (confirm('Delete this note and its history? This can’t be undone.') && commit((ns) => ns.filter((n) => n.id !== id))) openList();
    } else if (act === 'restore') {
      const id = current;
      if (confirm('Restore this version? Your current text stays in History.') && commit((ns) => {
        const n = ns.find((x) => x.id === id), v = n.history[Number(b.dataset.i)];
        n.history.push({ title: n.title, body: n.body, tags: n.tags, savedAt: n.modifiedAt || n.createdAt });
        Object.assign(n, { title: v.title, body: v.body, tags: v.tags, modifiedAt: Date.now() });
      })) openEditor(id);
    } else if (act === 'clear') { $('rmFrom').value = $('rmTo').value = ''; renderList(); }
    else if (act === 'export') exportData();
    else if (act === 'import') $('rmFile').click();
  });
  list.addEventListener('input', (e) => { if (e.target.id && e.target.id !== 'rmFile') renderList(); });
  $('rmFile').addEventListener('change', (e) => { if (e.target.files[0]) importNotes(e.target.files[0]); e.target.value = ''; });
  list.querySelector('.rm-quick').addEventListener('submit', (e) => {
    e.preventDefault();
    const title = e.target.q.value.trim(), now = Date.now();
    if (title && commit((ns) => { ns.push({ id: `${now}-${Math.random().toString(36).slice(2, 8)}`, title, body: '', tags: [], pinned: false, createdAt: now, modifiedAt: null, history: [] }); })) {
      e.target.reset(); renderList();
    }
  });
  // Don't lose writing if the app is closed or backgrounded mid-edit.
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveEditor(); });
  window.addEventListener('pagehide', saveEditor);

  const homeBtn = document.createElement('button');
  homeBtn.type = 'button'; homeBtn.className = 'menu-square-btn'; homeBtn.dataset.act = 'home';
  homeBtn.setAttribute('aria-label', 'Home'); homeBtn.textContent = '🏠';
  shell.querySelector('.top-header').prepend(homeBtn);
  show(home);
})();
