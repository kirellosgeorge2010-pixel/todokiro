/* Type everything at once: split, categorize and timebox. Rule-based, runs on the device. */
(function () {
  'use strict';
  const TASKS = 'cozy_tasks_v2', PLAN = 'cozy_planner_v1';
  const shell = document.getElementById('appShell');
  const read = (k) => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (_e) { return {}; } };
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const dateKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const VERBS = 'buy|get|call|text|email|study|read|finish|do|make|clean|wash|cook|feed|walk|go|pay|send|write|submit|review|practice|exercise|run|visit|pick|drop|book|fix|water|take|prepare|plan|meet';
  // Words that point to each built-in category. Add your own words here.
  const WORDS = {
    family: 'mom|mum|dad|parent|parents|brother|sister|family|grandma|grandpa|dinner|cook|groceries|laundry|dishes',
    study: 'study|homework|assignment|exam|test|quiz|class|lecture|read|essay|project|code|coding|research|math|science',
    pet: 'pet|dog|cat|fish|bird|vet|puppy|kitten|litter',
    health: 'gym|exercise|workout|run|jog|doctor|dentist|medicine|sleep|meditate|yoga|stretch|drink water'
  };
  const has = (text, words) => new RegExp(`\\b(${words})\\b`, 'i').test(text);

  function split(text) {
    const parts = text.replace(/\b([ap])\.m\./gi, '$1m')
      .split(new RegExp(`[\\n;,]+|[.!?]+\\s+|\\s+(?:and then|then|also)\\s+|\\s+and\\s+(?=(?:${VERBS})\\b)`, 'i'));
    const out = [];
    parts.map((p) => p.replace(/^[\s\-•*]+|[\s.!?]+$/g, '').replace(/^(?:(?:and|then|also)\s+)+/i, '')).filter(Boolean).forEach((p) => {
      const prev = out[out.length - 1];
      // Keep shopping lists together: "buy milk, eggs, bread".
      if (prev && /^(?:and )?[a-z]+$/i.test(p) && !has(p, VERBS) && /\b(buy|get)\b/i.test(prev)) out[out.length - 1] = `${prev}, ${p}`;
      else out.push(p);
    });
    return out;
  }

  function parse(raw, cats) {
    let title = raw, time = '', min = 0, date = dateKey(new Date());
    const cut = (re, fn) => { const m = title.match(re); if (m) { fn(m); title = title.replace(m[0], ' '); } };
    cut(/\b(?:for )?(\d+(?:\.\d+)?)\s*(hours?|hrs?|h|minutes?|mins?|m)\b/i, (m) => { min = Math.round(Number(m[1]) * (/^h/i.test(m[2]) ? 60 : 1)); });
    cut(/\bat (\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/i, (m) => {
      let h = Number(m[1]);
      const ap = (m[3] || '').toLowerCase();
      if (ap) h = (h % 12) + (ap === 'pm' ? 12 : 0); else if (h >= 1 && h <= 7) h += 12;
      if (h < 24 && Number(m[2] || 0) < 60) time = `${String(h).padStart(2, '0')}:${m[2] || '00'}`;
    });
    cut(/\btomorrow\b/i, () => { const d = new Date(); d.setDate(d.getDate() + 1); date = dateKey(d); });
    cut(/\btoday\b/i, () => {});
    const high = /\b(urgent|important|asap|deadline)\b/i.test(raw);
    cut(/\b(urgent|important|asap)\b/i, () => {});
    title = title.replace(/^\s*(?:i (?:need|have|want) to|i gotta|remember to)\s+/i, '').replace(/\s+/g, ' ').trim();
    title = (title.charAt(0).toUpperCase() + title.slice(1)).slice(0, 90);
    const cat = cats.find((c) => has(raw, c.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))
      || cats.find((c) => WORDS[c.name.toLowerCase()] && has(raw, WORDS[c.name.toLowerCase()]))
      || cats.find((c) => c.id === 'cat_default') || cats[0];
    return { title, time, date, high, min: min || (high ? 60 : 30), categoryId: cat ? cat.id : 'cat_default' };
  }

  const view = document.createElement('section');
  view.className = 'rm-screen';
  view.hidden = true;
  view.innerHTML = `
    <div class="rm-bar"><button class="rm-btn" data-smart="close">‹ Back</button><h2>Add tasks</h2><span></span></div>
    <textarea class="rm-paper" style="flex:0 0 170px" aria-label="Your tasks" placeholder="study math for 45 min, feed the dog at 6pm and call mom tomorrow"></textarea>
    <button class="rm-btn rm-main" data-smart="sort">Sort my tasks</button>
    <div></div>`;
  shell.appendChild(view);
  const [box, results] = [view.querySelector('textarea'), view.lastElementChild];
  let drafts = [], locked = [];

  function sort() {
    const cats = read(TASKS).categories || [];
    drafts = split(box.value).map((p) => parse(p, cats)).filter((d) => d.title);
    results.innerHTML = drafts.map((d, i) => `<article class="rm-card" data-i="${i}">
      <input class="text-input" data-f="title" maxlength="90" value="${esc(d.title)}" aria-label="Task title">
      <div class="rm-row"><select class="text-input" data-f="categoryId" aria-label="Category">${cats.map((c) => `<option value="${esc(c.id)}"${c.id === d.categoryId ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
      <label>Minutes<input class="text-input" type="number" min="5" max="240" data-f="min" value="${d.min}"></label></div>
      <small>${d.date === dateKey(new Date()) ? 'Today' : 'Tomorrow'}${d.time ? ` at ${d.time}` : ''}${d.high ? ', high priority' : ''}</small></article>`).join('')
      + (drafts.length ? '<p>Check these over. Clear a title to skip it.</p><button class="rm-btn rm-main" data-smart="add">Add tasks</button>' : '<p>Type at least one task first.</p>');
  }

  function save() {
    try {
      const raw = localStorage.getItem(TASKS), state = JSON.parse(raw);
      if (!Array.isArray(state.tasks)) throw new Error('unreadable');
      const plan = read(PLAN);
      plan.mins = plan.mins || {};
      let count = 0;
      drafts.forEach((d, i) => {
        const title = d.title.trim();
        if (!title) return;
        const id = `t_${Date.now().toString(36)}_${i}_${Math.random().toString(36).slice(2, 6)}`;
        state.tasks.push({ id, title, categoryId: d.categoryId, date: d.date, time: d.time, notes: '', priority: d.high ? 'high' : 'normal', repeat: false, tags: [], subtasks: [], completed: false, completedAt: null, createdAt: Date.now() + i });
        plan.mins[id] = Math.min(240, Math.max(5, Number(d.min) || 30));
        count++;
      });
      if (!count) return;
      delete plan.plan;
      localStorage.setItem('cozy_backup_before_quickadd', raw);
      localStorage.setItem(PLAN, JSON.stringify(plan));
      localStorage.setItem(TASKS, JSON.stringify(state));
      sessionStorage.setItem('cozy_open_plan', '1');
      location.reload(); // so the to-do list picks up the new tasks
    } catch (_e) { alert('Could not add the tasks. Your text is still here.'); }
  }

  view.addEventListener('input', (e) => {
    const card = e.target.closest('[data-i]');
    if (card) drafts[card.dataset.i][e.target.dataset.f] = e.target.value;
  });
  shell.addEventListener('click', (e) => {
    const b = e.target.closest('[data-smart]');
    if (!b) return;
    const act = b.dataset.smart;
    if (act === 'open') {
      locked = [...shell.children].filter((el) => el !== view && !el.inert);
      locked.forEach((el) => { el.inert = true; });
      view.hidden = false; box.focus();
    } else if (act === 'close') { view.hidden = true; locked.forEach((el) => { el.inert = false; }); }
    else if (act === 'sort') sort();
    else if (act === 'add') save();
  });
  const open = document.createElement('button');
  open.type = 'button'; open.className = 'rm-btn'; open.dataset.smart = 'open'; open.textContent = '✨ Type all my tasks';
  shell.querySelector('.rm-home').appendChild(open);
  if (sessionStorage.getItem('cozy_open_plan')) {
    sessionStorage.removeItem('cozy_open_plan');
    shell.querySelector('[data-plan="open"]').click();
  }
  window.__smartAdd = { split, parse };
})();
