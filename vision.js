/* Yearly vision board. Photos and goals are kept in IndexedDB on this device. */
(function () {
  'use strict';
  const shell = document.getElementById('appShell');
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const view = document.createElement('section');
  view.className = 'rm-screen';
  view.hidden = true;
  view.innerHTML = `
    <div class="rm-bar"><button class="rm-btn" data-vision="close">‹ Back</button><h2>Vision board</h2><select class="text-input" style="width:100px" aria-label="Year"></select></div>
    <label class="rm-btn rm-main" style="text-align:center">＋ Add photos<input type="file" accept="image/*" multiple hidden></label>
    <div class="vb-grid"></div>
    <h2>This year’s tasks</h2>
    <form class="rm-row"><input class="text-input" name="goal" maxlength="90" placeholder="What will you do this year?" aria-label="New yearly task"><button class="rm-btn" style="flex:0">Add</button></form>
    <div class="vb-goals"></div>`;
  shell.appendChild(view);
  const year = view.querySelector('select'), grid = view.querySelector('.vb-grid'), goals = view.querySelector('.vb-goals');
  const now = new Date().getFullYear();
  year.innerHTML = [-1, 0, 1, 2].map((n) => `<option${n === 0 ? ' selected' : ''}>${now + n}</option>`).join('');

  let dbPromise;
  const db = () => dbPromise || (dbPromise = new Promise((ok, no) => {
    const r = indexedDB.open('cozy_vision', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('items', { keyPath: 'id' });
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  }));
  async function run(mode, fn) {
    const d = await db();
    return new Promise((ok, no) => {
      const tx = d.transaction('items', mode), req = fn(tx.objectStore('items'));
      tx.oncomplete = () => ok(req.result);
      tx.onabort = () => no(tx.error);
    });
  }
  const newId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const fail = () => alert('Could not save or load. Your device storage may be full or blocked.');
  let urls = [], items = [], locked = [];

  async function render() {
    items = (await run('readonly', (s) => s.getAll())).filter((i) => i.year === year.value).sort((a, b) => a.id.localeCompare(b.id));
    urls.forEach(URL.revokeObjectURL);
    urls = [];
    grid.innerHTML = items.filter((i) => i.kind === 'photo').map((i) => {
      const u = URL.createObjectURL(i.blob);
      urls.push(u);
      return `<figure><img src="${u}" alt="Vision board photo"><button class="rm-btn" data-vision="del" data-id="${esc(i.id)}" aria-label="Delete photo">✕</button></figure>`;
    }).join('') || '<p>No photos for this year yet.</p>';
    goals.innerHTML = items.filter((i) => i.kind === 'goal').map((i) => `<article class="rm-card">
      <label style="display:flex;gap:10px;font-weight:800;overflow-wrap:anywhere"><input type="checkbox" data-done="${esc(i.id)}"${i.done ? ' checked' : ''}><span style="${i.done ? 'text-decoration:line-through' : ''}">${esc(i.title)}</span></label>
      <div class="rm-row"><button class="rm-btn" data-vision="send" data-id="${esc(i.id)}">Do today</button><button class="rm-btn rm-danger" data-vision="del" data-id="${esc(i.id)}">Delete</button></div></article>`).join('');
  }

  // Shrink large photos before saving.
  async function shrink(file) {
    const img = await createImageBitmap(file);
    const k = Math.min(1, 1400 / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = img.width * k; c.height = img.height * k;
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('image'))), 'image/jpeg', 0.85));
  }

  // Copies a yearly task into today's to-do list; the board keeps its own copy.
  function send(item) {
    try {
      const raw = localStorage.getItem('cozy_tasks_v2'), state = JSON.parse(raw), d = new Date();
      const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      state.tasks.push({ id: `t_${newId()}`, title: item.title, categoryId: 'cat_default', date, time: '', notes: '', priority: 'normal', repeat: false, tags: [], subtasks: [], completed: false, completedAt: null, createdAt: Date.now() });
      localStorage.setItem('cozy_tasks_v2', JSON.stringify(state));
      sessionStorage.setItem('cozy_open_vision', year.value);
      location.reload();
    } catch (_e) { fail(); }
  }

  view.querySelector('input[type="file"]').addEventListener('change', async (e) => {
    const files = [...e.target.files], y = year.value;
    e.target.value = '';
    try {
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
      for (const f of files) {
        const blob = await shrink(f);
        await run('readwrite', (s) => s.put({ id: newId(), year: y, kind: 'photo', blob }));
      }
      await render();
    } catch (_e) { fail(); }
  });
  view.querySelector('form').addEventListener('submit', (e) => {
    e.preventDefault();
    const title = e.target.goal.value.trim();
    if (title) run('readwrite', (s) => s.put({ id: newId(), year: year.value, kind: 'goal', title, done: false })).then(() => { e.target.reset(); return render(); }).catch(fail);
  });
  year.addEventListener('change', () => render().catch(fail));
  goals.addEventListener('change', (e) => {
    const item = items.find((i) => i.id === e.target.dataset.done);
    if (item) run('readwrite', (s) => s.put({ ...item, done: e.target.checked })).then(render).catch(fail);
  });
  shell.addEventListener('click', (e) => {
    const b = e.target.closest('[data-vision]');
    if (!b) return;
    const act = b.dataset.vision;
    if (act === 'open') {
      locked = [...shell.children].filter((el) => el !== view && !el.inert);
      locked.forEach((el) => { el.inert = true; });
      view.hidden = false;
      render().catch(fail);
    } else if (act === 'close') { view.hidden = true; locked.forEach((el) => { el.inert = false; }); }
    else if (act === 'send') send(items.find((i) => i.id === b.dataset.id));
    else if (act === 'del' && confirm('Delete this from your vision board?')) run('readwrite', (s) => s.delete(b.dataset.id)).then(render).catch(fail);
  });

  const open = document.createElement('button');
  open.type = 'button'; open.className = 'rm-btn'; open.dataset.vision = 'open'; open.textContent = '🌟 Vision board';
  shell.querySelector('.rm-home').appendChild(open);
  const back = sessionStorage.getItem('cozy_open_vision');
  if (back) { sessionStorage.removeItem('cozy_open_vision'); year.value = back; open.click(); }
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
