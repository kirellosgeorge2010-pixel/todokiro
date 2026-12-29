/* =========================================================
   Cozy Tasks — Clean State, Stationery UI & 24h Auto-Delete
   ========================================================= */
(function () {
  'use strict';

  const STORAGE_KEY = 'cozy_tasks_v2';
  const LEGACY_STORAGE_KEY = 'buddy_todo_state_v1';
  const AUTO_DELETE_MS = 24 * 60 * 60 * 1000; // 24 hours
  const URGENT_MS = 60 * 60 * 1000; // Last 1 hour
  const TIMER_CIRCUMFERENCE = 2 * Math.PI * 82;

  // Remember — personal notebook (separate storage, never touches To-Do data)
  const REMEMBER_KEY = 'cozy_remember_v1';
  const TODO_BACKUP_KEY = 'cozy_tasks_v2_backup';
  const MAX_NOTE_VERSIONS = 50;

  const NOTE_CATEGORIES = [
    { id: 'cat_notes', name: 'Notes', theme: 'mint', icon: 'clipboard' },
    { id: 'cat_ideas', name: 'Ideas', theme: 'peach', icon: 'burger' },
    { id: 'cat_journal', name: 'Journal', theme: 'rose', icon: 'pet' },
    { id: 'cat_work', name: 'Work', theme: 'lilac', icon: 'backpack' },
    { id: 'cat_life', name: 'Life', theme: 'sage', icon: 'heart' }
  ];

  const TAG_OPTIONS = ['🥦', '🍪', '🦷', '📚', '🏠', '💪', '⭐', '☕', '🎵', '💊'];
  const DEFAULT_CATEGORIES = [
    { id: 'cat_default', name: 'Default', theme: 'mint', icon: 'clipboard' },
    { id: 'cat_family', name: 'Family', theme: 'peach', icon: 'burger' },
    { id: 'cat_study', name: 'Study', theme: 'rose', icon: 'backpack' },
    { id: 'cat_pet', name: 'Pet', theme: 'lilac', icon: 'pet' },
    { id: 'cat_health', name: 'Health', theme: 'sage', icon: 'heart' }
  ];
  const ICON_BY_THEME = {
    mint: 'clipboard',
    peach: 'burger',
    rose: 'backpack',
    lilac: 'pet',
    sage: 'heart'
  };

  const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const MONTH_FULL = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];
  const WEEK_DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const MOOD_CYCLE = ['moodEmpty', 'moodOnion', 'moodHappy', 'moodCalm', 'moodMeh'];

  const $ = (id) => document.getElementById(id);

  // Runtime UI state
  let activeNavTab = 'tasks'; // 'tasks' | 'calendar' | 'stats' | 'focus'
  let activeCategoryFilter = 'all'; // 'all' or categoryId
  let completedCollapsed = false;
  let activeSheetId = null;

  // Calendar view state
  let calViewYear = new Date().getFullYear();
  let calViewMonth = new Date().getMonth();
  let calSelectedDate = toDateKey();

  // Task form draft state
  let draftCategoryId = 'cat_default';
  let draftPriority = 'normal';
  let draftRepeat = false;
  let draftTags = [];
  let draftSubtasks = [];
  let newCatTheme = 'mint';

  // Habit form draft state
  let draftHabitCategoryId = 'cat_health';
  let draftHabitGoal = 6;

  // Focus timer state
  let timerTotalSec = 25 * 60;
  let timerRemainingSec = 25 * 60;
  let timerRunning = false;
  let timerIntervalId = null;

  // Persistent state — starts completely empty (NO sample tasks!)
  let state = loadState();

  // App mode: 'home' | 'todo' | 'remember'
  let appMode = 'home';

  // Remember persistent state (notes live in their own storage key)
  let rememberState = loadRememberState();

  // Remember view state
  let rememberSearch = '';
  let rememberSortDir = 'new'; // 'new' | 'old'
  let rememberDateFilter = 'all'; // 'all' | 'today' | '7d' | '30d' | 'date'
  let rememberDatePick = '';
  let rememberCatFilter = 'all';

  // Note form draft state
  let draftNoteCat = 'cat_notes';
  let draftNoteTags = [];

  // Pending confirm + version-restore context
  let pendingConfirmCb = null;
  let pendingRestoreCtx = null;

  if (rememberState.settings) {
    rememberSortDir = rememberState.settings.sortDir === 'old' ? 'old' : 'new';
    rememberDateFilter = ['all', 'today', '7d', '30d', 'date'].includes(rememberState.settings.dateFilter)
      ? rememberState.settings.dateFilter
      : 'all';
  }

  function uid(prefix = 'id') {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function toDateKey(date = new Date()) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function offsetDateKey(daysDelta) {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + daysDelta);
    return toDateKey(d);
  }

  function createEmptyState() {
    return {
      categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })),
      tasks: [],
      habits: [],
      weeklyMoods: {},
      stats: {
        totalAutoDeleted: 0,
        totalCompletedEver: 0
      }
    };
  }

  function loadState() {
    try {
      // Remove legacy demo state if present so the user gets a clean empty app
      if (localStorage.getItem(LEGACY_STORAGE_KEY)) {
        localStorage.removeItem(LEGACY_STORAGE_KEY);
      }
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const empty = createEmptyState();
        localStorage.setItem(STORAGE_KEY, JSON.stringify(empty));
        return empty;
      }
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.tasks)) {
        return createEmptyState();
      }
      if (!Array.isArray(parsed.categories) || parsed.categories.length === 0) {
        parsed.categories = DEFAULT_CATEGORIES.map((c) => ({ ...c }));
      }
      if (!Array.isArray(parsed.habits)) {
        parsed.habits = [];
      }
      if (!parsed.weeklyMoods || typeof parsed.weeklyMoods !== 'object') {
        parsed.weeklyMoods = {};
      }
      if (!parsed.stats) {
        parsed.stats = { totalAutoDeleted: 0, totalCompletedEver: 0 };
      }
      return parsed;
    } catch (_err) {
      return createEmptyState();
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_err) {
      // ignore quota errors
    }
  }

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getCategory(catId) {
    return state.categories.find((c) => c.id === catId) || state.categories[0];
  }

  function getIconSvg(name) {
    const icons = window.COZY_ICONS || {};
    return icons[name] || icons.clipboard || '';
  }

  function formatDisplayDateTime(dateKey, timeStr) {
    if (!dateKey && !timeStr) return '';
    let out = '';
    if (dateKey) {
      const parts = dateKey.split('-');
      if (parts.length === 3) {
        const mIdx = Math.max(0, Math.min(11, Number(parts[1]) - 1));
        out = `${MONTH_NAMES[mIdx]} ${Number(parts[2])}`;
      }
    }
    if (timeStr) {
      out = out ? `${out} ${timeStr}` : timeStr;
    }
    return out;
  }

  // =========================================================
  // 24-Hour Auto-Delete Engine
  // =========================================================
  function purgeExpiredTasks(now = Date.now(), silent = false) {
    let removedCount = 0;
    let mutated = false;
    const kept = [];

    for (const task of state.tasks) {
      if (task.completed) {
        if (typeof task.completedAt !== 'number' || Number.isNaN(task.completedAt)) {
          task.completedAt = now;
          mutated = true;
        }
        if (now - task.completedAt >= AUTO_DELETE_MS) {
          removedCount += 1;
          mutated = true;
          continue;
        }
      } else if (Array.isArray(task.subtasks) && task.subtasks.length > 0) {
        const nextSubs = [];
        for (const sub of task.subtasks) {
          if (sub.completed) {
            if (typeof sub.completedAt !== 'number' || Number.isNaN(sub.completedAt)) {
              sub.completedAt = now;
              mutated = true;
            }
            if (now - sub.completedAt >= AUTO_DELETE_MS) {
              removedCount += 1;
              mutated = true;
              continue;
            }
          }
          nextSubs.push(sub);
        }
        task.subtasks = nextSubs;
      }
      kept.push(task);
    }

    if (removedCount > 0) {
      state.tasks = kept;
      state.stats.totalAutoDeleted = (state.stats.totalAutoDeleted || 0) + removedCount;
      saveState();
      if (!silent) {
        showToast(`${removedCount} completed ${removedCount === 1 ? 'item' : 'items'} auto-deleted (24h)`);
      }
      return true;
    }
    if (mutated) saveState();
    return false;
  }

  function getRemainingMs(completedAt, now = Date.now()) {
    if (!completedAt) return AUTO_DELETE_MS;
    return Math.max(0, completedAt + AUTO_DELETE_MS - now);
  }

  function formatCountdown(ms) {
    if (ms <= 0) return 'Deleting...';
    const totalSec = Math.ceil(ms / 1000);
    const hours = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    if (hours >= 1) {
      return `${hours}h ${String(mins).padStart(2, '0')}m`;
    }
    return `${mins}m ${String(secs).padStart(2, '0')}s`;
  }

  function showToast(msg) {
    const host = $('toastHost');
    if (!host) return;
    const pill = document.createElement('div');
    pill.className = 'toast-pill';
    pill.textContent = msg;
    host.appendChild(pill);
    setTimeout(() => {
      pill.style.opacity = '0';
      pill.style.transition = 'opacity 0.24s ease';
      setTimeout(() => pill.remove(), 250);
    }, 2600);
  }

  // =========================================================
  // Static Sticker Mount
  // =========================================================
  function mountChromeIcons() {
    $('fabPencilIcon').innerHTML = getIconSvg('pencil');
    $('dockIconTasks').innerHTML = getIconSvg('dockTasks');
    $('dockIconHabits').innerHTML = getIconSvg('dockHabits');
    $('dockIconCalendar').innerHTML = getIconSvg('dockCalendar');
    $('dockIconStats').innerHTML = getIconSvg('dockStats');
    $('dockIconFocus').innerHTML = getIconSvg('dockFocus');

    $('goHomeBtnIcon').innerHTML = getIconSvg('homeHouse');
    $('rememberSearchIcon').innerHTML = getIconSvg('search');
    $('rememberDateFilterBtnIcon').innerHTML = getIconSvg('calendarFilter');

    const dayEl = $('dockCalDay');
    if (dayEl) {
      dayEl.textContent = String(new Date().getDate());
    }
  }

  // =========================================================
  // Render Coordinator
  // =========================================================
  function renderAll() {
    // Top-level mode switching: Home | To-Do | Remember
    const inTodo = appMode === 'todo';
    $('viewHome').hidden = appMode !== 'home';
    $('viewRemember').hidden = appMode !== 'remember';
    $('goHomeBtn').hidden = appMode === 'home';
    $('filterDropdownBtn').hidden = !inTodo;
    $('openMenuBtn').hidden = !inTodo;
    $('rememberTools').hidden = appMode !== 'remember';
    $('bottomDock').hidden = !inTodo;
    $('openCreateTaskBtn').hidden = appMode === 'home' || (inTodo && (activeNavTab === 'stats' || activeNavTab === 'focus'));

    if (appMode === 'home') {
      renderHomeView();
      return;
    }
    if (appMode === 'remember') {
      renderRememberView();
      return;
    }

    // Update top filter pill text
    if (activeNavTab === 'habits') {
      $('filterPillLabel').textContent = 'Habits';
    } else if (activeNavTab === 'calendar') {
      $('filterPillLabel').textContent = 'Calendar';
    } else if (activeNavTab === 'stats') {
      $('filterPillLabel').textContent = 'Stats';
    } else if (activeNavTab === 'focus') {
      $('filterPillLabel').textContent = 'Focus';
    } else if (activeCategoryFilter === 'all') {
      $('filterPillLabel').textContent = 'All Tasks';
    } else {
      const cat = getCategory(activeCategoryFilter);
      $('filterPillLabel').textContent = cat ? cat.name : 'All Tasks';
    }

    // Category strip visible on Tasks tab
    $('categoryStrip').hidden = activeNavTab !== 'tasks';
    renderCategoryStrip();

    // Toggle visible main view
    $('viewTasks').hidden = activeNavTab !== 'tasks';
    $('viewHabits').hidden = activeNavTab !== 'habits';
    $('viewCalendar').hidden = activeNavTab !== 'calendar';
    $('viewStats').hidden = activeNavTab !== 'stats';
    $('viewFocus').hidden = activeNavTab !== 'focus';

    // Update bottom dock active state
    document.querySelectorAll('.dock-item').forEach((btn) => {
      const isActive = btn.dataset.navTab === activeNavTab;
      btn.classList.toggle('is-active', isActive);
      btn.setAttribute('aria-current', isActive ? 'page' : 'false');
    });

    // Show pencil FAB on tasks, habits & calendar views
    $('openCreateTaskBtn').hidden = activeNavTab === 'stats' || activeNavTab === 'focus';

    if (activeNavTab === 'tasks') renderTasksView();
    else if (activeNavTab === 'habits') renderHabitsView();
    else if (activeNavTab === 'calendar') renderCalendarView();
    else if (activeNavTab === 'stats') renderStatsView();
    else if (activeNavTab === 'focus') renderFocusView();
  }

  function renderCategoryStrip() {
    const strip = $('categoryStrip');
    strip.innerHTML = state.categories
      .map((cat) => {
        const count = state.tasks.filter((t) => !t.completed && t.categoryId === cat.id).length;
        const isActive = activeCategoryFilter === cat.id;
        return `
          <button type="button" class="cat-bubble-btn theme-${esc(cat.theme)} ${isActive ? 'is-active' : ''}" data-cat-filter="${esc(cat.id)}" aria-label="${esc(cat.name)} (${count})" title="${esc(cat.name)}">
            ${getIconSvg(cat.icon || ICON_BY_THEME[cat.theme] || 'clipboard')}
            <span class="cat-count-badge">${count}</span>
          </button>
        `;
      })
      .join('');
  }

  // =========================================================
  // View 1: Tasks (Today, Next 7 days, Later, Completed)
  // =========================================================
  function sectionHeadingHtml(label, count, opts = {}) {
    const toggleAttr = opts.collapsible ? `data-action="toggle-completed-collapse"` : '';
    const ribbonClass = opts.ribbon ? `ribbon-${opts.ribbon}` : 'ribbon-honey';
    return `
      <button type="button" class="section-header-row" ${toggleAttr}>
        <h2 class="section-title ${ribbonClass}">${esc(label)}</h2>
        <span class="section-count-pill">${count}</span>
      </button>
    `;
  }

  function checkMarkSvg() {
    return `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.2 4.2L19 7"/></svg>`;
  }

  function doubleChevronSvg() {
    return `<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 10.5l5-4.5 5 4.5"/><path d="M5 14.5l5-4.5 5 4.5"/></svg>`;
  }

  function repeatSvg() {
    return `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M17 2l4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/></svg>`;
  }

  function renderTaskRow(task) {
    const cat = getCategory(task.categoryId);
    const theme = cat ? cat.theme : 'mint';
    const iconName = cat ? (cat.icon || ICON_BY_THEME[theme]) : 'clipboard';
    const dtLabel = formatDisplayDateTime(task.date, task.time);
    const isCompleted = Boolean(task.completed);

    const tagsHtml = Array.isArray(task.tags) && task.tags.length > 0
      ? `<span class="task-tag-icons">${task.tags.map((tg) => esc(tg)).join('')}</span>`
      : '';

    const repeatHtml = task.repeat
      ? `<span class="task-indicator-icon" title="Repeats daily">${repeatSvg()}</span>`
      : '';

    const noteHtml = task.notes
      ? `<span class="task-indicator-icon" title="${esc(task.notes)}">🗒</span>`
      : '';

    const priorityHtml = !isCompleted && task.priority === 'high'
      ? `<button type="button" class="priority-chevron-btn" data-action="toggle-priority" data-id="${esc(task.id)}" aria-label="High priority (tap to lower)">${doubleChevronSvg()}</button>`
      : '';

    const subtasks = Array.isArray(task.subtasks) ? task.subtasks : [];
    const subtasksHtml = !isCompleted && subtasks.length > 0
      ? `
        <div class="inline-subtasks">
          ${subtasks
            .map((sub) => {
              const subRem = sub.completed ? formatCountdown(getRemainingMs(sub.completedAt)) : '';
              return `
                <div class="subtask-row ${sub.completed ? 'is-done' : ''}">
                  <span class="subtask-dash">–</span>
                  <button type="button" class="subtask-checkbox ${sub.completed ? 'is-checked' : ''}" data-action="toggle-subtask" data-id="${esc(task.id)}" data-sub-id="${esc(sub.id)}" aria-label="Toggle subtask">
                    ${checkMarkSvg()}
                  </button>
                  <span class="subtask-text">${esc(sub.title)}</span>
                  ${sub.completed ? `<span class="subtask-expiry-tag" data-sub-expiry="${esc(sub.id)}">${subRem}</span>` : ''}
                </div>
              `;
            })
            .join('')}
        </div>
      `
      : '';

    let completedFooterHtml = '';
    let drainBarHtml = '';
    if (isCompleted) {
      const rem = getRemainingMs(task.completedAt);
      const pct = Math.max(0, Math.min(100, (rem / AUTO_DELETE_MS) * 100));
      const isUrgent = rem <= URGENT_MS;
      completedFooterHtml = `
        <div class="completed-expiry-row">
          <span class="expiry-pill ${isUrgent ? 'is-urgent' : ''}" data-expiry-pill="${esc(task.id)}">
            <span data-expiry-text="${esc(task.id)}">Deletes in ${formatCountdown(rem)}</span>
          </span>
          <div class="completed-btns">
            <button type="button" class="tiny-btn" data-action="restore" data-id="${esc(task.id)}">Restore</button>
            <button type="button" class="tiny-btn is-delete" data-action="delete" data-id="${esc(task.id)}">Delete</button>
          </div>
        </div>
      `;
      drainBarHtml = `
        <div class="drain-track">
          <div class="drain-fill ${isUrgent ? 'is-urgent' : ''}" data-expiry-bar="${esc(task.id)}" style="width: ${pct.toFixed(2)}%"></div>
        </div>
      `;
    }

    return `
      <div class="task-row" data-task-id="${esc(task.id)}">
        <div class="check-col">
          <button type="button" class="task-checkbox ${isCompleted ? 'is-checked' : ''}" data-action="${isCompleted ? 'restore' : 'complete'}" data-id="${esc(task.id)}" aria-label="${isCompleted ? 'Restore task' : 'Complete task'}">
            ${checkMarkSvg()}
          </button>
        </div>
        <article class="task-card theme-${esc(theme)} ${isCompleted ? 'is-completed' : ''}" data-action="edit" data-id="${esc(task.id)}">
          <div class="task-card-top">
            <div class="task-sticker-icon">${getIconSvg(iconName)}</div>
            <div class="task-main-info">
              <div class="task-title">${esc(task.title)}</div>
              <div class="task-meta">
                <span class="task-cat-chip">${esc(cat ? cat.name : 'Default')}</span>
                ${dtLabel ? `<span>${esc(dtLabel)}</span>` : ''}
                ${tagsHtml}
                ${repeatHtml}
                ${noteHtml}
              </div>
            </div>
            ${priorityHtml}
          </div>
          ${subtasksHtml}
          ${completedFooterHtml}
          ${drainBarHtml}
        </article>
      </div>
    `;
  }

  function renderTasksView() {
    const container = $('viewTasks');
    const filtered = state.tasks.filter((t) =>
      activeCategoryFilter === 'all' ? true : t.categoryId === activeCategoryFilter
    );

    if (filtered.length === 0) {
      const catLabel = activeCategoryFilter === 'all' ? '' : ` in ${getCategory(activeCategoryFilter).name}`;
      const waitingBin = state.tasks.filter((t) => t.completed).length;
      const autoDel = state.stats.totalAutoDeleted || 0;
      container.innerHTML = `
        <section class="sticker-card is-blush has-ribbon">
          <span class="tilted-ribbon">✦ Tasks</span>
          <div class="hero-medallion">
            <div class="medallion-circle">${getIconSvg('clipboard')}</div>
            <div class="medallion-bridge">✓</div>
            <div class="medallion-circle is-right">${getIconSvg('dockHabits')}</div>
          </div>
          <div class="hero-eyebrow">No tasks yet${esc(catLabel)}</div>
          <div class="hero-big-num">0</div>
          <div class="hero-sublabel">tasks waiting</div>
          <div class="hero-pill-btn-wrap">
            <button type="button" class="hero-white-pill" id="emptyAddTaskBtn">+ Add your first task</button>
          </div>
        </section>

        <div class="twin-stat-grid">
          <div class="twin-stat-card is-butter">
            <div class="twin-stat-icon">🕒</div>
            <div class="twin-stat-copy">
              <strong>${waitingBin}</strong>
              <span>In 24h bin</span>
            </div>
          </div>
          <div class="twin-stat-card is-blush">
            <div class="twin-stat-icon">🧹</div>
            <div class="twin-stat-copy">
              <strong>${autoDel}</strong>
              <span>Auto-deleted</span>
            </div>
          </div>
        </div>

        <button type="button" class="feature-bar-card" style="width:100%;text-align:left;" data-nav-shortcut="menu">
          <div class="feature-bar-left">
            <div class="feature-icon-circle">🔔</div>
            <div class="feature-bar-copy">
              <strong>24h Auto-Delete</strong>
              <span>Completed tasks clear automatically after 24 hours.</span>
            </div>
          </div>
          <span class="feature-gold-badge">ON</span>
        </button>
      `;
      return;
    }

    const todayKey = toDateKey();
    const next7Key = offsetDateKey(7);

    const todayTasks = [];
    const next7Tasks = [];
    const laterTasks = [];
    const completedTasks = [];

    for (const task of filtered) {
      if (task.completed) {
        completedTasks.push(task);
      } else if (!task.date) {
        laterTasks.push(task);
      } else if (task.date <= todayKey) {
        todayTasks.push(task);
      } else if (task.date <= next7Key) {
        next7Tasks.push(task);
      } else {
        laterTasks.push(task);
      }
    }

    const sortOngoing = (arr) =>
      arr.sort((a, b) => {
        if (a.priority !== b.priority) return a.priority === 'high' ? -1 : 1;
        if ((a.date || '') !== (b.date || '')) return (a.date || '9999').localeCompare(b.date || '9999');
        if ((a.time || '') !== (b.time || '')) return (a.time || '99:99').localeCompare(b.time || '99:99');
        return (a.createdAt || 0) - (b.createdAt || 0);
      });

    sortOngoing(todayTasks);
    sortOngoing(next7Tasks);
    sortOngoing(laterTasks);
    completedTasks.sort((a, b) => (a.completedAt || 0) - (b.completedAt || 0));

    let html = '';

    if (todayTasks.length > 0) {
      html += `
        <section class="task-section">
          ${sectionHeadingHtml('Today', todayTasks.length, { ribbon: 'honey' })}
          <div class="task-rows-stack">${todayTasks.map(renderTaskRow).join('')}</div>
        </section>
      `;
    }

    if (next7Tasks.length > 0) {
      html += `
        <section class="task-section">
          ${sectionHeadingHtml('Next 7 days', next7Tasks.length, { ribbon: 'butter' })}
          <div class="task-rows-stack">${next7Tasks.map(renderTaskRow).join('')}</div>
        </section>
      `;
    }

    if (laterTasks.length > 0) {
      html += `
        <section class="task-section">
          ${sectionHeadingHtml('Later', laterTasks.length, { ribbon: 'mint' })}
          <div class="task-rows-stack">${laterTasks.map(renderTaskRow).join('')}</div>
        </section>
      `;
    }

    if (completedTasks.length > 0) {
      html += `
        <section class="task-section is-completed-box">
          ${sectionHeadingHtml('Completed', completedTasks.length, { collapsible: true, ribbon: 'pink' })}
          <div class="section-auto-note">🕒 Auto-deletes 24h after completion</div>
          ${completedCollapsed ? '' : `<div class="task-rows-stack">${completedTasks.map(renderTaskRow).join('')}</div>`}
        </section>
      `;
    }

    container.innerHTML = html;
  }

  // =========================================================
  // View 2: Habits (Weekly Activity Log + Streak Cards)
  // =========================================================
  function getMondayIndex(date = new Date()) {
    return (date.getDay() + 6) % 7;
  }

  function renderHabitsView() {
    const container = $('viewHabits');
    const mondayIdx = getMondayIndex();
    const todayKey = toDateKey();
    const monthPrefix = todayKey.slice(0, 7);

    const moodButtonsHtml = WEEK_DAY_LABELS.map((lbl, i) => {
      const key = offsetDateKey(i - mondayIdx);
      const mood = state.weeklyMoods[key] || 'moodEmpty';
      const isToday = i === mondayIdx;
      return `
        <button type="button" class="mood-day-btn ${isToday ? 'is-today' : ''}" data-mood-date="${key}" aria-label="Log mood for ${lbl}">
          <span class="mood-day-svg">${getIconSvg(mood)}</span>
          <span class="mood-day-lbl">${lbl}</span>
        </button>
      `;
    }).join('');

    const weeklyBannerHtml = `
      <section class="weekly-activity-card" aria-label="Weekly Activity Log">
        <span class="tilted-ribbon is-mint">🌿 Weekly Log</span>
        <div class="weekly-activity-head">
          <span class="weekly-activity-hint">Tap a day to log mood</span>
        </div>
        <div class="weekly-mood-grid">${moodButtonsHtml}</div>
      </section>
    `;

    if (state.habits.length === 0) {
      container.innerHTML = `
        ${weeklyBannerHtml}
        <section class="sticker-card is-blush has-ribbon">
          <span class="tilted-ribbon">✦ Habits</span>
          <div class="hero-medallion">
            <div class="medallion-circle">${getIconSvg('dockHabits')}</div>
            <div class="medallion-bridge">✨</div>
            <div class="medallion-circle is-right">${getIconSvg('heart')}</div>
          </div>
          <div class="hero-eyebrow">Daily streak tracker</div>
          <div class="hero-big-num">0</div>
          <div class="hero-sublabel">habits tracked</div>
          <div class="hero-pill-btn-wrap">
            <button type="button" class="hero-white-pill" id="emptyAddHabitBtn">+ Add your first habit</button>
          </div>
        </section>
      `;
      return;
    }

    const last7Keys = new Set();
    for (let i = 0; i < 7; i++) {
      last7Keys.add(offsetDateKey(-i));
    }

    const habitCardsHtml = state.habits
      .map((habit) => {
        const cat = getCategory(habit.categoryId);
        const theme = cat ? cat.theme : 'sage';
        const iconName = cat ? (cat.icon || ICON_BY_THEME[theme]) : 'heart';
        const history = Array.isArray(habit.history) ? habit.history : [];
        const doneToday = history.includes(todayKey);
        const weeklyTarget = Math.max(1, Math.min(7, Number(habit.weeklyTarget || 6)));
        const doneLast7Count = new Set(history.filter((k) => last7Keys.has(k))).size;
        const monthCount = new Set(history.filter((k) => k.startsWith(monthPrefix))).size;

        const weekSlotsHtml = Array.from({ length: weeklyTarget }, (_, i) => {
          const filled = i < doneLast7Count;
          return `<span class="habit-week-slot ${filled ? 'is-done' : ''}">${filled ? '✓' : ''}</span>`;
        }).join('');

        const dotsHtml = Array.from({ length: 28 }, (_, i) => {
          const k = offsetDateKey(-(27 - i));
          return `<span class="habit-heat-dot ${history.includes(k) ? 'is-done' : ''}"></span>`;
        }).join('');

        return `
          <div class="task-row" data-habit-id="${esc(habit.id)}">
            <div class="check-col">
              <button type="button" class="task-checkbox ${doneToday ? 'is-checked' : ''}" data-action="toggle-habit-today" data-id="${esc(habit.id)}" aria-label="Toggle ${esc(habit.title)} for today">
                ${checkMarkSvg()}
              </button>
            </div>
            <article class="task-card theme-${esc(theme)}" data-action="edit-habit" data-id="${esc(habit.id)}">
              <div class="task-card-top">
                <div class="task-sticker-icon">${getIconSvg(iconName)}</div>
                <div class="task-main-info">
                  <div class="task-title">${esc(habit.title)}</div>
                  <div class="task-meta">
                    <span>${esc(cat ? cat.name : 'Health')}</span>
                    <span>${doneToday ? 'Checked today!' : 'Tap box for today'}</span>
                  </div>
                </div>
              </div>
              <div class="habit-footer-row">
                <div class="habit-week-checks" title="Last 7 days">${weekSlotsHtml}</div>
                <div class="habit-month-block">
                  <div class="habit-month-label">monthly<br/><strong>${monthCount} ${monthCount === 1 ? 'day' : 'days'}</strong></div>
                  <div class="habit-heatmap-grid" aria-label="28-day heatmap">${dotsHtml}</div>
                </div>
              </div>
            </article>
          </div>
        `;
      })
      .join('');

    container.innerHTML = `
      ${weeklyBannerHtml}
      <section class="task-section">
        ${sectionHeadingHtml('Habits', state.habits.length)}
        <div class="task-rows-stack">${habitCardsHtml}</div>
      </section>
    `;
  }

  function toggleHabitToday(habitId) {
    const habit = state.habits.find((h) => h.id === habitId);
    if (!habit) return;
    if (!Array.isArray(habit.history)) habit.history = [];
    const todayKey = toDateKey();
    const idx = habit.history.indexOf(todayKey);
    if (idx >= 0) {
      habit.history.splice(idx, 1);
    } else {
      habit.history.push(todayKey);
      if (!state.weeklyMoods[todayKey] || state.weeklyMoods[todayKey] === 'moodEmpty') {
        state.weeklyMoods[todayKey] = 'moodHappy';
      }
      showToast(`Checked "${habit.title}" for today!`);
    }
    saveState();
    renderHabitsView();
  }

  function renderHabitCategoryPicker() {
    $('habitCategoryPicker').innerHTML = state.categories
      .map((cat) => `
        <button type="button" class="cat-pick-chip ${draftHabitCategoryId === cat.id ? 'is-active' : ''}" data-pick-habit-cat="${esc(cat.id)}">
          <span class="cat-pick-dot theme-${esc(cat.theme)}"></span>
          <span>${esc(cat.name)}</span>
        </button>
      `)
      .join('');
  }

  function syncHabitGoalLabel() {
    $('habitGoalLabel').textContent = `${draftHabitGoal} ${draftHabitGoal === 1 ? 'day' : 'days'} / week`;
  }

  function openCreateHabitSheet() {
    $('habitSheetTitle').textContent = 'New Habit';
    $('editingHabitId').value = '';
    $('habitTitleInput').value = '';
    $('deleteHabitInSheetBtn').hidden = true;
    $('saveHabitBtn').textContent = 'Add Habit';
    const healthCat = state.categories.find((c) => c.theme === 'sage') || state.categories[0];
    draftHabitCategoryId = healthCat.id;
    draftHabitGoal = 6;
    renderHabitCategoryPicker();
    syncHabitGoalLabel();
    openSheet('habitSheet');
    setTimeout(() => $('habitTitleInput').focus(), 200);
  }

  function openEditHabitSheet(habitId) {
    const habit = state.habits.find((h) => h.id === habitId);
    if (!habit) return;
    $('habitSheetTitle').textContent = 'Edit Habit';
    $('editingHabitId').value = habit.id;
    $('habitTitleInput').value = habit.title;
    $('deleteHabitInSheetBtn').hidden = false;
    $('saveHabitBtn').textContent = 'Save Habit';
    draftHabitCategoryId = habit.categoryId || state.categories[0].id;
    draftHabitGoal = Math.max(1, Math.min(7, Number(habit.weeklyTarget || 6)));
    renderHabitCategoryPicker();
    syncHabitGoalLabel();
    openSheet('habitSheet');
  }

  function handleSaveHabit(e) {
    e.preventDefault();
    const title = $('habitTitleInput').value.trim();
    if (!title) return;
    const editingId = $('editingHabitId').value;
    if (editingId) {
      const habit = state.habits.find((h) => h.id === editingId);
      if (habit) {
        habit.title = title;
        habit.categoryId = draftHabitCategoryId;
        habit.weeklyTarget = draftHabitGoal;
        showToast('Habit updated');
      }
    } else {
      state.habits.push({
        id: uid('h'),
        title,
        categoryId: draftHabitCategoryId,
        weeklyTarget: draftHabitGoal,
        history: [],
        createdAt: Date.now()
      });
      showToast('Habit added');
    }
    saveState();
    closeAllSheets();
    renderAll();
  }

  function deleteHabit(habitId) {
    state.habits = state.habits.filter((h) => h.id !== habitId);
    saveState();
    showToast('Habit deleted');
    renderAll();
  }

  // =========================================================
  // View 2: Calendar
  // =========================================================
  function renderCalendarView() {
    const container = $('viewCalendar');
    const todayKey = toDateKey();
    const firstDay = new Date(calViewYear, calViewMonth, 1);
    const startOffset = firstDay.getDay(); // 0=Sun
    const daysInMonth = new Date(calViewYear, calViewMonth + 1, 0).getDate();
    const prevMonthDays = new Date(calViewYear, calViewMonth, 0).getDate();

    const taskDates = new Set(state.tasks.filter((t) => !t.completed && t.date).map((t) => t.date));
    const cells = [];

    for (let i = 0; i < 42; i++) {
      let y = calViewYear;
      let m = calViewMonth;
      let d;
      let other = false;
      if (i < startOffset) {
        d = prevMonthDays - startOffset + 1 + i;
        m -= 1;
        other = true;
      } else if (i >= startOffset + daysInMonth) {
        d = i - (startOffset + daysInMonth) + 1;
        m += 1;
        other = true;
      } else {
        d = i - startOffset + 1;
      }
      const key = toDateKey(new Date(y, m, d));
      const isToday = key === todayKey;
      const isSel = key === calSelectedDate;
      const hasDot = taskDates.has(key);
      cells.push(`
        <button type="button" class="cal-day-btn ${other ? 'is-other-month' : ''} ${isToday ? 'is-today' : ''} ${isSel ? 'is-selected' : ''}" data-cal-date="${key}">
          <span>${d}</span>
          ${hasDot ? '<span class="cal-dot"></span>' : ''}
        </button>
      `);
    }

    const dayTasks = state.tasks.filter((t) => t.date === calSelectedDate && !t.completed);
    const dayLabel = formatDisplayDateTime(calSelectedDate, '') || calSelectedDate;

    container.innerHTML = `
      <div class="cal-card">
        <div class="cal-header">
          <button type="button" class="cal-nav-btn" id="calPrevBtn" aria-label="Previous month">‹</button>
          <span class="cal-month-label">${MONTH_FULL[calViewMonth]} ${calViewYear}</span>
          <button type="button" class="cal-nav-btn" id="calNextBtn" aria-label="Next month">›</button>
        </div>
        <div class="cal-weekdays">
          <span>Su</span><span>Mo</span><span>Tu</span><span>We</span><span>Th</span><span>Fr</span><span>Sa</span>
        </div>
        <div class="cal-grid">${cells.join('')}</div>
      </div>

      <section class="task-section">
        ${sectionHeadingHtml(dayLabel, dayTasks.length)}
        ${dayTasks.length > 0
          ? `<div class="task-rows-stack">${dayTasks.map(renderTaskRow).join('')}</div>`
          : `<div class="panel-card"><div class="expiring-empty">No tasks scheduled for ${esc(dayLabel)}. Tap the pencil to add one.</div></div>`}
      </section>
    `;
  }

  // =========================================================
  // View 3: Stats & 24h Auto-Delete (Hero Sticker Layout!)
  // =========================================================
  function renderStatsView() {
    const container = $('viewStats');
    const todayKey = toDateKey();
    const ongoingTasks = state.tasks.filter((t) => !t.completed);
    const ongoing = ongoingTasks.length;
    const completedWaiting = state.tasks
      .filter((t) => t.completed)
      .sort((a, b) => (a.completedAt || 0) - (b.completedAt || 0));
    const autoDeleted = state.stats.totalAutoDeleted || 0;
    const habitsDoneToday = state.habits.filter((h) => (h.history || []).includes(todayKey)).length;
    const maxCat = Math.max(1, ...state.categories.map((c) => ongoingTasks.filter((t) => t.categoryId === c.id).length));

    const catBars = state.categories
      .map((cat) => {
        const cnt = ongoingTasks.filter((t) => t.categoryId === cat.id).length;
        const width = Math.round((cnt / maxCat) * 100);
        return `
          <div class="cat-bar-row">
            <span class="cat-bar-name">${esc(cat.name)}</span>
            <div class="cat-bar-track"><div class="cat-bar-fill theme-${esc(cat.theme)}" style="width: ${width}%"></div></div>
            <span class="cat-bar-num">${cnt}</span>
          </div>
        `;
      })
      .join('');

    // Real upcoming tasks mapped to the "COMING UP" card style!
    const upcoming = ongoingTasks
      .filter((t) => t.date)
      .sort((a, b) => a.date.localeCompare(b.date) || (a.time || '99:99').localeCompare(b.time || '99:99'))
      .slice(0, 4);

    const comingUpHtml = upcoming.length
      ? upcoming
          .map((t) => {
            const isToday = t.date <= todayKey;
            const dLabel = formatDisplayDateTime(t.date, '') || t.date;
            const yearOrTime = t.time || t.date.slice(0, 4);
            return `
              <div class="coming-up-row">
                <div class="coming-up-left">
                  <span class="date-pill-badge ${isToday ? 'is-gold' : ''}">${esc(dLabel)}</span>
                  <span class="coming-up-title">${esc(t.title)}</span>
                </div>
                <span class="coming-up-right">${esc(yearOrTime)}</span>
              </div>
            `;
          })
          .join('')
      : `<div class="expiring-empty">No upcoming dated tasks yet.</div>`;

    const expiringRows = completedWaiting.length
      ? completedWaiting
          .map((t) => {
            const rem = getRemainingMs(t.completedAt);
            const urgent = rem <= URGENT_MS;
            const cat = getCategory(t.categoryId);
            return `
              <div class="coming-up-row">
                <div class="coming-up-left">
                  <span class="date-pill-badge ${urgent ? 'is-urgent' : 'is-gold'}" data-stats-expiry="${esc(t.id)}">${formatCountdown(rem)}</span>
                  <span class="coming-up-title">${esc(t.title)}</span>
                </div>
                <span class="coming-up-right">${esc(cat ? cat.name : '')}</span>
              </div>
            `;
          })
          .join('')
      : `<div class="expiring-empty">No completed tasks waiting to expire.</div>`;

    container.innerHTML = `
      <section class="sticker-card is-blush has-ribbon">
        <span class="tilted-ribbon">♥ Overview</span>
        <div class="hero-medallion">
          <div class="medallion-circle">${getIconSvg('clipboard')}</div>
          <div class="medallion-bridge">✓</div>
          <div class="medallion-circle is-right">${getIconSvg('dockHabits')}</div>
        </div>
        <div class="hero-eyebrow">Your Tasks &amp; Habits</div>
        <div class="hero-big-num">${ongoing}</div>
        <div class="hero-sublabel">ongoing ${ongoing === 1 ? 'task' : 'tasks'}</div>
        <div class="hero-pill-btn-wrap">
          <button type="button" class="hero-white-pill" data-nav-shortcut="menu">
            ${habitsDoneToday}/${state.habits.length} habits today ✎
          </button>
        </div>
      </section>

      <div class="twin-stat-grid">
        <div class="twin-stat-card is-butter">
          <div class="twin-stat-icon">🕒</div>
          <div class="twin-stat-copy">
            <strong>${completedWaiting.length}</strong>
            <span>In 24h cleanup bin</span>
          </div>
        </div>
        <div class="twin-stat-card is-blush">
          <div class="twin-stat-icon">🧹</div>
          <div class="twin-stat-copy">
            <strong>${autoDeleted}</strong>
            <span>Auto-deleted (24h)</span>
          </div>
        </div>
      </div>

      <section class="panel-card">
        <h3>Coming Up</h3>
        <div class="coming-up-list">${comingUpHtml}</div>
      </section>

      <section class="panel-card">
        <h3>24h Auto-Delete Queue</h3>
        <div class="coming-up-list">${expiringRows}</div>
      </section>

      <section class="panel-card">
        <h3>Ongoing by Category</h3>
        ${catBars}
      </section>

      <button type="button" class="feature-bar-card" style="width:100%;text-align:left;" data-nav-shortcut="menu">
        <div class="feature-bar-left">
          <div class="feature-icon-circle">🔔</div>
          <div class="feature-bar-copy">
            <strong>24h Auto-Delete Rule</strong>
            <span>Completed tasks &amp; subtasks remove after 24h.</span>
          </div>
        </div>
        <span class="feature-gold-badge">ON</span>
      </button>
    `;
  }

  // =========================================================
  // View 4: Focus Timer
  // =========================================================
  function renderFocusView() {
    const container = $('viewFocus');
    const mm = String(Math.floor(timerRemainingSec / 60)).padStart(2, '0');
    const ss = String(timerRemainingSec % 60).padStart(2, '0');
    const ratio = timerTotalSec > 0 ? timerRemainingSec / timerTotalSec : 0;
    const offset = TIMER_CIRCUMFERENCE * (1 - ratio);
    const activeMin = Math.round(timerTotalSec / 60);

    container.innerHTML = `
      <section class="sticker-card is-blush has-ribbon">
        <span class="tilted-ribbon">✦ Focus</span>
        <div class="focus-wrap">
          <div class="timer-ring-box">
            <svg class="timer-svg" viewBox="0 0 200 200">
              <circle cx="100" cy="100" r="82" class="timer-track"></circle>
              <circle cx="100" cy="100" r="82" class="timer-progress" id="timerProgressCircle" style="stroke-dashoffset: ${offset}"></circle>
            </svg>
            <div class="timer-center">
              <div class="timer-sticker">${getIconSvg('dockFocus')}</div>
              <div class="timer-readout" id="timerReadout">${mm}:${ss}</div>
            </div>
          </div>

          <div class="preset-row">
            ${[5, 15, 25, 45]
              .map((m) => `<button type="button" class="preset-chip ${activeMin === m ? 'is-active' : ''}" data-timer-min="${m}">${m} min</button>`)
              .join('')}
          </div>

          <div class="focus-actions">
            <button type="button" class="soft-pill-btn" id="timerResetBtn">Reset</button>
            <button type="button" class="primary-pill-btn" id="timerToggleBtn">${timerRunning ? 'Pause' : timerRemainingSec < timerTotalSec ? 'Resume' : 'Start Focus'}</button>
          </div>
        </div>
      </section>
    `;
  }

  function updateFocusTimerDom() {
    const readout = $('timerReadout');
    const circle = $('timerProgressCircle');
    const toggle = $('timerToggleBtn');
    if (!readout || !circle) return;
    const mm = String(Math.floor(timerRemainingSec / 60)).padStart(2, '0');
    const ss = String(timerRemainingSec % 60).padStart(2, '0');
    readout.textContent = `${mm}:${ss}`;
    const ratio = timerTotalSec > 0 ? timerRemainingSec / timerTotalSec : 0;
    circle.style.strokeDashoffset = String(TIMER_CIRCUMFERENCE * (1 - ratio));
    if (toggle) {
      toggle.textContent = timerRunning ? 'Pause' : timerRemainingSec < timerTotalSec ? 'Resume' : 'Start Focus';
    }
  }

  function stopFocusTimer() {
    clearInterval(timerIntervalId);
    timerIntervalId = null;
    timerRunning = false;
    updateFocusTimerDom();
  }

  function toggleFocusTimer() {
    if (timerRunning) {
      stopFocusTimer();
      return;
    }
    if (timerRemainingSec <= 0) timerRemainingSec = timerTotalSec;
    timerRunning = true;
    updateFocusTimerDom();
    timerIntervalId = setInterval(() => {
      timerRemainingSec = Math.max(0, timerRemainingSec - 1);
      updateFocusTimerDom();
      if (timerRemainingSec === 0) {
        stopFocusTimer();
        showToast('Focus session complete!');
      }
    }, 1000);
  }

  // =========================================================
  // Live 24h Countdown Ticker
  // =========================================================
  function tickCountdowns() {
    const now = Date.now();
    if (purgeExpiredTasks(now, false)) {
      renderAll();
      return;
    }

    document.querySelectorAll('[data-expiry-text]').forEach((el) => {
      const id = el.getAttribute('data-expiry-text');
      const task = state.tasks.find((t) => t.id === id);
      if (!task || !task.completed) return;
      const rem = getRemainingMs(task.completedAt, now);
      el.textContent = `Deletes in ${formatCountdown(rem)}`;
      const pill = el.closest('.expiry-pill');
      if (pill) pill.classList.toggle('is-urgent', rem <= URGENT_MS);
    });

    document.querySelectorAll('[data-expiry-bar]').forEach((bar) => {
      const id = bar.getAttribute('data-expiry-bar');
      const task = state.tasks.find((t) => t.id === id);
      if (!task || !task.completed) return;
      const rem = getRemainingMs(task.completedAt, now);
      bar.style.width = `${Math.max(0, Math.min(100, (rem / AUTO_DELETE_MS) * 100)).toFixed(2)}%`;
      bar.classList.toggle('is-urgent', rem <= URGENT_MS);
    });

    document.querySelectorAll('[data-sub-expiry]').forEach((el) => {
      const subId = el.getAttribute('data-sub-expiry');
      for (const task of state.tasks) {
        const sub = (task.subtasks || []).find((s) => s.id === subId);
        if (sub && sub.completed) {
          el.textContent = formatCountdown(getRemainingMs(sub.completedAt, now));
          break;
        }
      }
    });

    document.querySelectorAll('[data-stats-expiry]').forEach((el) => {
      const id = el.getAttribute('data-stats-expiry');
      const task = state.tasks.find((t) => t.id === id);
      if (task && task.completed) {
        const rem = getRemainingMs(task.completedAt, now);
        el.textContent = formatCountdown(rem);
        el.classList.toggle('is-urgent', rem <= URGENT_MS);
      }
    });
  }

  // =========================================================
  // Task Actions
  // =========================================================
  function completeTask(id) {
    const task = state.tasks.find((t) => t.id === id);
    if (!task) return;
    task.completed = true;
    task.completedAt = Date.now();
    state.stats.totalCompletedEver = (state.stats.totalCompletedEver || 0) + 1;
    saveState();
    showToast('Completed! Auto-deletes in 24h');
    renderAll();
  }

  function restoreTask(id) {
    const task = state.tasks.find((t) => t.id === id);
    if (!task) return;
    task.completed = false;
    task.completedAt = null;
    saveState();
    showToast('Restored task');
    renderAll();
  }

  function deleteTaskNow(id) {
    const row = document.querySelector(`[data-task-id="${id}"]`);
    const finish = () => {
      state.tasks = state.tasks.filter((t) => t.id !== id);
      saveState();
      showToast('Task deleted');
      renderAll();
    };
    if (row) {
      row.classList.add('is-removing');
      setTimeout(finish, 220);
    } else {
      finish();
    }
  }

  function togglePriority(id) {
    const task = state.tasks.find((t) => t.id === id);
    if (!task) return;
    task.priority = task.priority === 'high' ? 'normal' : 'high';
    saveState();
    renderAll();
  }

  function toggleSubtask(taskId, subId) {
    const task = state.tasks.find((t) => t.id === taskId);
    if (!task || !Array.isArray(task.subtasks)) return;
    const sub = task.subtasks.find((s) => s.id === subId);
    if (!sub) return;
    sub.completed = !sub.completed;
    sub.completedAt = sub.completed ? Date.now() : null;
    if (sub.completed) {
      showToast('Subtask done! Auto-deletes in 24h');
    }
    saveState();
    renderAll();
  }

  // =========================================================
  // Remember — Personal Notebook (persistent, versioned)
  // =========================================================
  function backupTodoDataOnce() {
    try {
      const current = localStorage.getItem(STORAGE_KEY);
      if (current && !localStorage.getItem(TODO_BACKUP_KEY)) {
        localStorage.setItem(TODO_BACKUP_KEY, current);
      }
      const legacy = localStorage.getItem(LEGACY_STORAGE_KEY);
      if (legacy && !localStorage.getItem(`${TODO_BACKUP_KEY}_legacy`)) {
        localStorage.setItem(`${TODO_BACKUP_KEY}_legacy`, legacy);
      }
    } catch (_err) { /* ignore quota errors */ }
  }

  function loadRememberState() {
    try {
      const raw = localStorage.getItem(REMEMBER_KEY);
      if (!raw) {
        const fresh = { notes: [], settings: { sortDir: 'new', dateFilter: 'all' } };
        localStorage.setItem(REMEMBER_KEY, JSON.stringify(fresh));
        return fresh;
      }
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.notes)) {
        return { notes: [], settings: { sortDir: 'new', dateFilter: 'all' } };
      }
      if (!parsed.settings) parsed.settings = { sortDir: 'new', dateFilter: 'all' };
      return parsed;
    } catch (_err) {
      return { notes: [], settings: { sortDir: 'new', dateFilter: 'all' } };
    }
  }

  function saveRememberState() {
    try {
      rememberState.settings = { sortDir: rememberSortDir, dateFilter: rememberDateFilter };
      localStorage.setItem(REMEMBER_KEY, JSON.stringify(rememberState));
    } catch (_err) { /* ignore quota errors */ }
  }

  function getNoteCategory(catId) {
    return NOTE_CATEGORIES.find((c) => c.id === catId) || NOTE_CATEGORIES[0];
  }

  function formatTs(ts) {
    const d = new Date(ts);
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${MONTH_NAMES[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()} · ${hh}:${mm}`;
  }

  function setAppMode(mode) {
    appMode = mode;
    closeAllSheets();
    renderAll();
  }

  // =========================================================
  // Home Screen — Two Experiences, One App
  // =========================================================
  function renderHomeView() {
    const container = $('viewHome');
    const ongoing = state.tasks.filter((t) => !t.completed).length;
    const noteCount = rememberState.notes.length;
    container.innerHTML = `
      <div class="home-hero">
        <div class="hero-medallion">
          <div class="medallion-circle">${getIconSvg('clipboard')}</div>
          <div class="medallion-bridge">✦</div>
          <div class="medallion-circle is-right">${getIconSvg('notebook')}</div>
        </div>
        <div class="home-app-name">Cozy Tasks</div>
        <div class="home-app-sub">What would you like to open?</div>
      </div>

      <button type="button" class="home-option-card" data-home-go="todo">
        <div class="home-option-icon theme-mint">${getIconSvg('clipboard')}</div>
        <div class="home-option-copy">
          <strong>To-Do List</strong>
          <span>Tasks, habits, calendar, stats &amp; focus timer</span>
        </div>
        <span class="home-option-count">${ongoing}</span>
        <span class="home-option-arrow">›</span>
      </button>

      <button type="button" class="home-option-card is-remember" data-home-go="remember">
        <div class="home-option-icon theme-rose">${getIconSvg('notebook')}</div>
        <div class="home-option-copy">
          <strong>Remember</strong>
          <span>Personal notebook with dates, tags &amp; history</span>
        </div>
        <span class="home-option-count">${noteCount}</span>
        <span class="home-option-arrow">›</span>
      </button>

      <div class="home-foot-note">To-Do for things you need to do · Remember for things you never want to forget</div>
    `;
  }

  // =========================================================
  // Remember — Browse, Search, Filter, Sort
  // =========================================================
  function getFilteredNotes() {
    const q = rememberSearch.trim().toLowerCase();
    const now = Date.now();
    return rememberState.notes.filter((n) => {
      if (rememberCatFilter !== 'all' && n.categoryId !== rememberCatFilter) return false;
      if (rememberDateFilter === 'today' && n.createdDateKey !== toDateKey()) return false;
      if (rememberDateFilter === '7d' && now - n.createdAt > 7 * 24 * 60 * 60 * 1000) return false;
      if (rememberDateFilter === '30d' && now - n.createdAt > 30 * 24 * 60 * 60 * 1000) return false;
      if (rememberDateFilter === 'date' && (!rememberDatePick || n.createdDateKey !== rememberDatePick)) return false;
      if (!q) return true;
      const hay = `${n.title} ${n.description} ${(n.tags || []).join(' ')}`.toLowerCase();
      return hay.includes(q);
    });
  }

  function renderRememberView() {
    const container = $('viewRemember');
    const notes = getFilteredNotes();

    const dir = rememberSortDir === 'old' ? 1 : -1;
    const pinned = notes.filter((n) => n.pinned).sort((a, b) => (a.createdAt - b.createdAt) * dir);
    const rest = notes.filter((n) => !n.pinned).sort((a, b) => (a.createdAt - b.createdAt) * dir);

    const sortLabel = rememberSortDir === 'old' ? 'Oldest first' : 'Newest first';
    const dateLabels = { all: 'All time', today: 'Today', '7d': 'Last 7 days', '30d': 'Last 30 days', date: 'Pick a date' };
    let dateLabel = dateLabels[rememberDateFilter];
    if (rememberDateFilter === 'date' && rememberDatePick) {
      dateLabel = formatDisplayDateTime(rememberDatePick, '') || rememberDatePick;
    }

    const stripHtml = NOTE_CATEGORIES.map((cat) => {
      const count = notes.filter((n) => n.categoryId === cat.id).length;
      const isActive = rememberCatFilter === cat.id;
      return `
        <button type="button" class="cat-bubble-btn theme-${esc(cat.theme)} ${isActive ? 'is-active' : ''}" data-note-action="note-cat-filter" data-cat="${esc(cat.id)}" aria-label="${esc(cat.name)} (${count})" title="${esc(cat.name)}">
          ${getIconSvg(cat.icon)}
          <span class="cat-count-badge">${count}</span>
        </button>
      `;
    }).join('');

    let listHtml = '';
    if (notes.length === 0) {
      const emptyMsg = rememberSearch.trim()
        ? 'No notes match your search'
        : (rememberDateFilter !== 'all' || rememberCatFilter !== 'all')
          ? 'No notes match this filter'
          : 'Your personal notebook — save anything you never want to forget';
      listHtml = `
        <section class="sticker-card is-blush has-ribbon">
          <span class="tilted-ribbon">✦ Remember</span>
          <div class="hero-medallion">
            <div class="medallion-circle">${getIconSvg('notebook')}</div>
            <div class="medallion-bridge">✎</div>
            <div class="medallion-circle is-right">${getIconSvg('heart')}</div>
          </div>
          <div class="hero-eyebrow">${esc(emptyMsg)}</div>
          <div class="hero-big-num">${rememberState.notes.length}</div>
          <div class="hero-sublabel">notes saved</div>
          <div class="hero-pill-btn-wrap">
            <button type="button" class="hero-white-pill" data-note-action="remember-add">+ Write your first note</button>
          </div>
        </section>
      `;
    } else {
      if (pinned.length > 0) {
        listHtml += `<div class="remember-group-label">📌 Pinned</div>` + pinned.map(renderNoteCard).join('');
      }
      if (rest.length > 0) {
        listHtml += `<div class="remember-group-label">${rememberSortDir === 'old' ? '📖 Oldest notes' : '🕘 Newest notes'}</div>` + rest.map(renderNoteCard).join('');
      }
    }

    container.innerHTML = `
      <div class="remember-controls">
        <button type="button" class="remember-control-pill" data-note-action="remember-sort">
          ${getIconSvg('sortArrows')}<span>${sortLabel}</span>
        </button>
        <button type="button" class="remember-control-pill" data-note-action="remember-datefilter">
          ${getIconSvg('calendarFilter')}<span>${esc(dateLabel)}</span>
        </button>
        <span class="remember-result-count">${notes.length} ${notes.length === 1 ? 'note' : 'notes'}</span>
      </div>
      <nav class="category-strip remember-cat-strip" aria-label="Note categories">${stripHtml}</nav>
      <div class="remember-list">${listHtml}</div>
    `;
  }

  function renderNoteCard(note) {
    const cat = getNoteCategory(note.categoryId);
    const preview = (note.description || '').slice(0, 160);
    const tagsHtml = (note.tags || []).length
      ? `<div class="note-tags">${note.tags.map((t) => `<span class="note-tag-chip">#${esc(t)}</span>`).join('')}</div>`
      : '';
    return `
      <div class="note-row ${note.pinned ? 'is-pinned' : ''}" data-note-id="${esc(note.id)}">
        <article class="note-card theme-${esc(cat.theme)}" data-note-action="edit-note" data-id="${esc(note.id)}">
          <div class="note-card-top">
            <div class="note-title">${esc(note.title)}</div>
            <button type="button" class="note-pin-btn ${note.pinned ? 'is-pinned' : ''}" data-note-action="pin-note" data-id="${esc(note.id)}" aria-label="Pin note" title="${note.pinned ? 'Unpin note' : 'Pin note'}">${getIconSvg('pinIcon')}</button>
          </div>
          ${preview ? `<div class="note-preview">${esc(preview)}${(note.description || '').length > 160 ? '…' : ''}</div>` : ''}
          ${tagsHtml}
          <div class="note-meta">
            <span class="task-cat-chip">${esc(cat.name)}</span>
            <span>Created ${esc(formatTs(note.createdAt))}</span>
            ${note.edited
              ? `<span class="note-edited-badge">Edited ${esc(formatTs(note.lastModifiedAt))}</span>`
              : `<span class="note-original-badge">Original</span>`}
          </div>
        </article>
      </div>
    `;
  }

  // =========================================================
  // Remember — Note Editor (create / edit, never loses createdAt)
  // =========================================================
  function renderNoteCategoryPicker() {
    $('noteCategoryPicker').innerHTML = NOTE_CATEGORIES.map((cat) => `
      <button type="button" class="cat-pick-chip ${draftNoteCat === cat.id ? 'is-active' : ''}" data-pick-note-cat="${esc(cat.id)}">
        <span class="cat-pick-dot theme-${esc(cat.theme)}"></span>
        <span>${esc(cat.name)}</span>
      </button>
    `).join('');
  }

  function renderNoteTagDrafts() {
    $('noteTagDraftList').innerHTML = draftNoteTags.map((t, i) => `
      <div class="subtask-draft-row">
        <span>#${esc(t)}</span>
        <button type="button" data-rm-note-tag="${i}" aria-label="Remove tag">✕</button>
      </div>
    `).join('');
  }

  function openCreateNoteSheet() {
    $('noteSheetTitle').textContent = 'New Note';
    $('editingNoteId').value = '';
    $('noteTitleInput').value = '';
    $('noteDescInput').value = '';
    $('noteTagDraftInput').value = '';
    $('deleteNoteInSheetBtn').hidden = true;
    $('saveNoteBtn').textContent = 'Save Note';
    $('noteInfoCard').hidden = true;
    draftNoteCat = rememberCatFilter !== 'all' ? rememberCatFilter : 'cat_notes';
    draftNoteTags = [];
    renderNoteCategoryPicker();
    renderNoteTagDrafts();
    openSheet('noteSheet');
    setTimeout(() => $('noteTitleInput').focus(), 200);
  }

  function openEditNoteSheet(noteId) {
    const note = rememberState.notes.find((n) => n.id === noteId);
    if (!note) return;
    $('noteSheetTitle').textContent = 'Edit Note';
    $('editingNoteId').value = note.id;
    $('noteTitleInput').value = note.title;
    $('noteDescInput').value = note.description || '';
    $('noteTagDraftInput').value = '';
    $('deleteNoteInSheetBtn').hidden = false;
    $('saveNoteBtn').textContent = 'Save Changes';
    $('noteInfoCard').hidden = false;
    $('noteCreatedInfo').textContent = formatTs(note.createdAt);
    $('noteModifiedInfo').textContent = formatTs(note.lastModifiedAt);
    $('noteStatusInfo').textContent = note.edited ? 'Edited' : 'Original (never edited)';
    $('noteVersionCountInfo').textContent = `${(note.versions || []).length} saved`;
    draftNoteCat = note.categoryId || 'cat_notes';
    draftNoteTags = Array.isArray(note.tags) ? [...note.tags] : [];
    renderNoteCategoryPicker();
    renderNoteTagDrafts();
    openSheet('noteSheet');
  }

  function snapshotNoteContent(note) {
    return {
      title: note.title,
      description: note.description || '',
      categoryId: note.categoryId,
      tags: Array.isArray(note.tags) ? [...note.tags] : []
    };
  }

  function pushNoteVersion(note, extra = {}) {
    if (!Array.isArray(note.versions)) note.versions = [];
    const nextV = (note.versions[note.versions.length - 1]?.v || 0) + 1;
    note.versions.push({ v: nextV, savedAt: Date.now(), ...snapshotNoteContent(note), ...extra });
    while (note.versions.length > MAX_NOTE_VERSIONS) note.versions.shift();
  }

  function handleSaveNote(e) {
    e.preventDefault();
    const title = $('noteTitleInput').value.trim();
    if (!title) return;
    const description = $('noteDescInput').value;
    const editingId = $('editingNoteId').value;

    if (editingId) {
      const note = rememberState.notes.find((n) => n.id === editingId);
      if (note) {
        note.title = title;
        note.description = description;
        note.categoryId = draftNoteCat;
        note.tags = [...draftNoteTags];
        note.lastModifiedAt = Date.now();
        note.edited = true;
        // createdAt / createdDateKey are NEVER touched here.
        pushNoteVersion(note);
        showToast('Note saved — previous version kept in history');
      }
    } else {
      const now = Date.now();
      const note = {
        id: uid('n'),
        title,
        description,
        categoryId: draftNoteCat,
        tags: [...draftNoteTags],
        pinned: false,
        createdAt: now,
        createdDateKey: toDateKey(),
        lastModifiedAt: now,
        edited: false,
        versions: []
      };
      pushNoteVersion(note);
      rememberState.notes.push(note);
      showToast('Note saved');
    }
    saveRememberState();
    closeAllSheets();
    renderAll();
  }

  function askConfirm(title, message, okLabel, cb) {
    $('confirmSheetTitle').textContent = title;
    $('confirmSheetMessage').textContent = message;
    $('confirmSheetOkBtn').textContent = okLabel;
    pendingConfirmCb = cb;
    openSheet('confirmSheet');
  }

  function deleteNoteWithConfirm(noteId) {
    const note = rememberState.notes.find((n) => n.id === noteId);
    if (!note) return;
    askConfirm(
      'Delete note?',
      `"${note.title}" will be permanently deleted, including its full edit history. This cannot be undone.`,
      'Delete Note',
      () => {
        rememberState.notes = rememberState.notes.filter((n) => n.id !== noteId);
        saveRememberState();
        showToast('Note deleted');
        renderAll();
      }
    );
  }

  function togglePinNote(noteId) {
    const note = rememberState.notes.find((n) => n.id === noteId);
    if (!note) return;
    note.pinned = !note.pinned;
    saveRememberState();
    renderRememberView();
  }

  // =========================================================
  // Remember — Edit History & Version Restore
  // =========================================================
  function openNoteHistory(noteId) {
    const note = rememberState.notes.find((n) => n.id === noteId);
    if (!note) return;
    const versions = [...(note.versions || [])].sort((a, b) => b.v - a.v);
    const latestV = versions.length ? versions[0].v : 0;
    $('noteHistoryTitle').textContent = `History · ${note.title}`;
    $('noteHistoryList').innerHTML = versions.map((v) => {
      const isCurrent = v.v === latestV;
      const isOriginal = v.v === 1;
      const label = isCurrent ? 'Current' : isOriginal ? 'Original' : (v.restoredFrom ? `Restored · v${v.restoredFrom}` : `Version ${v.v}`);
      return `
        <button type="button" class="version-row ${isCurrent ? 'is-current' : ''}" data-version-v="${v.v}">
          <span class="version-badge">${esc(label)}</span>
          <span class="version-meta">
            <strong>${esc(formatTs(v.savedAt))}</strong>
            <span>${esc((v.description || '').slice(0, 60))}${(v.description || '').length > 60 ? '…' : ''}</span>
          </span>
          <span class="version-arrow">›</span>
        </button>
      `;
    }).join('');
    openSheet('noteHistorySheet');
  }

  function openNoteVersionView(noteId, vNum) {
    const note = rememberState.notes.find((n) => n.id === noteId);
    if (!note) return;
    const v = (note.versions || []).find((x) => x.v === vNum);
    if (!v) return;
    pendingRestoreCtx = { noteId, vNum };
    $('noteVersionTitle').textContent = `Version ${v.v}`;
    $('noteVersionSavedAt').textContent = formatTs(v.savedAt);
    $('noteVersionLabel').textContent = v.v === 1 ? 'Original version' : (v.restoredFrom ? `Restored from version ${v.restoredFrom}` : `Version ${v.v}`);
    $('noteVersionViewTitle').textContent = v.title;
    $('noteVersionViewBody').textContent = v.description || '(no content)';
    const latestV = (note.versions[note.versions.length - 1]?.v) || 0;
    $('restoreVersionBtn').hidden = v.v === latestV;
    openSheet('noteVersionSheet');
  }

  function restorePendingVersion() {
    const ctx = pendingRestoreCtx;
    if (!ctx) return;
    const note = rememberState.notes.find((n) => n.id === ctx.noteId);
    const v = note && (note.versions || []).find((x) => x.v === ctx.vNum);
    if (!note || !v) return;
    askConfirm(
      'Restore this version?',
      `The note will be set back to version ${v.v} (saved ${formatTs(v.savedAt)}). A new version will be recorded so nothing is lost.`,
      'Restore Version',
      () => {
        note.title = v.title;
        note.description = v.description || '';
        note.categoryId = v.categoryId;
        note.tags = Array.isArray(v.tags) ? [...v.tags] : [];
        note.lastModifiedAt = Date.now();
        note.edited = true;
        // createdAt / createdDateKey remain untouched.
        pushNoteVersion(note, { restoredFrom: v.v });
        saveRememberState();
        closeAllSheets();
        showToast(`Restored version ${v.v}`);
        renderAll();
      }
    );
  }

  // =========================================================
  // Remember — Date Filter Sheet
  // =========================================================
  function renderRememberDateSheet() {
    const opts = [
      { id: 'all', label: 'All time' },
      { id: 'today', label: 'Today' },
      { id: '7d', label: 'Last 7 days' },
      { id: '30d', label: 'Last 30 days' },
      { id: 'date', label: 'Specific date' }
    ];
    $('rememberDateFilterBody').innerHTML = opts.map((o) => `
      <button type="button" class="filter-option-row ${rememberDateFilter === o.id ? 'is-active' : ''}" data-remember-date="${o.id}">
        <span>${o.label}</span>
        <span>${rememberDateFilter === o.id ? '✓' : ''}</span>
      </button>
    `).join('') + `
      <div class="date-pick-row ${rememberDateFilter === 'date' ? '' : 'is-disabled'}">
        <input type="date" id="rememberDatePickInput" class="text-input" value="${esc(rememberDatePick)}" />
        <button type="button" class="soft-pill-btn" id="rememberDatePickApply">Apply</button>
      </div>
    `;
  }

  // =========================================================
  // Bottom Sheets
  // =========================================================
  function openSheet(id) {
    closeAllSheets();
    const el = $(id);
    if (!el) return;
    activeSheetId = id;
    $('sheetBackdrop').hidden = false;
    el.hidden = false;
  }

  function closeAllSheets() {
    document.querySelectorAll('.bottom-sheet').forEach((s) => {
      s.hidden = true;
    });
    $('sheetBackdrop').hidden = true;
    activeSheetId = null;
  }

  function renderTaskCategoryPicker() {
    $('taskCategoryPicker').innerHTML = state.categories
      .map((cat) => `
        <button type="button" class="cat-pick-chip ${draftCategoryId === cat.id ? 'is-active' : ''}" data-pick-cat="${esc(cat.id)}">
          <span class="cat-pick-dot theme-${esc(cat.theme)}"></span>
          <span>${esc(cat.name)}</span>
        </button>
      `)
      .join('');
  }

  function renderTagPicker() {
    $('taskTagPicker').innerHTML = TAG_OPTIONS.map((tag) => `
      <button type="button" class="tag-pick-btn ${draftTags.includes(tag) ? 'is-active' : ''}" data-pick-tag="${tag}">${tag}</button>
    `).join('');
  }

  function renderSubtaskDrafts() {
    $('subtaskDraftList').innerHTML = draftSubtasks
      .map((sub, i) => `
        <div class="subtask-draft-row">
          <span>${sub.completed ? '☑' : '☐'} ${esc(sub.title)}</span>
          <button type="button" data-rm-sub="${i}" aria-label="Remove subtask">✕</button>
        </div>
      `)
      .join('');
  }

  function syncPriorityAndRepeat() {
    document.querySelectorAll('#taskPriorityPicker .priority-chip').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.priority === draftPriority);
    });
    $('taskRepeatToggle').classList.toggle('is-active', draftRepeat);
    $('taskRepeatToggle').setAttribute('aria-pressed', String(draftRepeat));
    $('taskRepeatLabel').textContent = draftRepeat ? 'Repeats' : 'Once';
  }

  function openCreateTaskSheet(prefillDate) {
    $('taskSheetTitle').textContent = 'New Task';
    $('editingTaskId').value = '';
    $('taskTitleInput').value = '';
    $('taskDateInput').value = prefillDate || toDateKey();
    $('taskTimeInput').value = '';
    $('taskNotesInput').value = '';
    $('subtaskDraftInput').value = '';
    $('deleteTaskInSheetBtn').hidden = true;
    $('saveTaskBtn').textContent = 'Add Task';

    draftCategoryId = activeCategoryFilter !== 'all' ? activeCategoryFilter : state.categories[0].id;
    draftPriority = 'normal';
    draftRepeat = false;
    draftTags = [];
    draftSubtasks = [];

    renderTaskCategoryPicker();
    renderTagPicker();
    renderSubtaskDrafts();
    syncPriorityAndRepeat();
    openSheet('taskSheet');
    setTimeout(() => $('taskTitleInput').focus(), 200);
  }

  function openEditTaskSheet(taskId) {
    const task = state.tasks.find((t) => t.id === taskId);
    if (!task) return;
    $('taskSheetTitle').textContent = 'Edit Task';
    $('editingTaskId').value = task.id;
    $('taskTitleInput').value = task.title;
    $('taskDateInput').value = task.date || '';
    $('taskTimeInput').value = task.time || '';
    $('taskNotesInput').value = task.notes || '';
    $('subtaskDraftInput').value = '';
    $('deleteTaskInSheetBtn').hidden = false;
    $('saveTaskBtn').textContent = 'Save Changes';

    draftCategoryId = task.categoryId || state.categories[0].id;
    draftPriority = task.priority || 'normal';
    draftRepeat = Boolean(task.repeat);
    draftTags = Array.isArray(task.tags) ? [...task.tags] : [];
    draftSubtasks = Array.isArray(task.subtasks) ? task.subtasks.map((s) => ({ ...s })) : [];

    renderTaskCategoryPicker();
    renderTagPicker();
    renderSubtaskDrafts();
    syncPriorityAndRepeat();
    openSheet('taskSheet');
  }

  function handleSaveTask(e) {
    e.preventDefault();
    const title = $('taskTitleInput').value.trim();
    if (!title) return;

    const pendingSub = $('subtaskDraftInput').value.trim();
    if (pendingSub) {
      draftSubtasks.push({ id: uid('st'), title: pendingSub, completed: false, completedAt: null });
    }

    const editingId = $('editingTaskId').value;
    if (editingId) {
      const task = state.tasks.find((t) => t.id === editingId);
      if (task) {
        task.title = title;
        task.categoryId = draftCategoryId;
        task.date = $('taskDateInput').value || '';
        task.time = $('taskTimeInput').value || '';
        task.notes = $('taskNotesInput').value.trim();
        task.priority = draftPriority;
        task.repeat = draftRepeat;
        task.tags = draftTags;
        task.subtasks = draftSubtasks;
        showToast('Task updated');
      }
    } else {
      state.tasks.push({
        id: uid('t'),
        title,
        categoryId: draftCategoryId,
        date: $('taskDateInput').value || '',
        time: $('taskTimeInput').value || '',
        notes: $('taskNotesInput').value.trim(),
        priority: draftPriority,
        repeat: draftRepeat,
        tags: draftTags,
        subtasks: draftSubtasks,
        completed: false,
        completedAt: null,
        createdAt: Date.now()
      });
      showToast('Task added');
    }

    saveState();
    closeAllSheets();
    renderAll();
  }

  function renderFilterSheet() {
    const totalOngoing = state.tasks.filter((t) => !t.completed).length;
    const rows = [
      `<button type="button" class="filter-option-row ${activeCategoryFilter === 'all' ? 'is-active' : ''}" data-sheet-filter="all">
        <span>All Tasks</span><span>${totalOngoing}</span>
      </button>`,
      ...state.categories.map((cat) => {
        const count = state.tasks.filter((t) => !t.completed && t.categoryId === cat.id).length;
        return `
          <button type="button" class="filter-option-row ${activeCategoryFilter === cat.id ? 'is-active' : ''}" data-sheet-filter="${esc(cat.id)}">
            <span style="display:inline-flex;align-items:center;gap:8px;">
              <span class="cat-pick-dot theme-${esc(cat.theme)}"></span>
              ${esc(cat.name)}
            </span>
            <span>${count}</span>
          </button>
        `;
      })
    ];
    $('filterSheetBody').innerHTML = rows.join('');
  }

  function renderMenuSheet() {
    $('manageCatsList').innerHTML = state.categories
      .map((cat) => {
        const canDelete = state.categories.length > 1;
        return `
          <div class="manage-cat-row">
            <div class="manage-cat-left">
              <span class="cat-pick-dot theme-${esc(cat.theme)}"></span>
              <span>${esc(cat.name)}</span>
            </div>
            ${canDelete ? `<button type="button" class="tiny-btn is-delete" data-del-cat="${esc(cat.id)}">Remove</button>` : ''}
          </div>
        `;
      })
      .join('');
  }

  // =========================================================
  // Event Delegation
  // =========================================================
  function bindEvents() {
    // Top bar
    $('filterDropdownBtn').addEventListener('click', () => {
      renderFilterSheet();
      openSheet('filterSheet');
    });
    $('openMenuBtn').addEventListener('click', () => {
      renderMenuSheet();
      openSheet('menuSheet');
    });

    // Home navigation
    $('goHomeBtn').addEventListener('click', () => setAppMode('home'));

    // Remember: live search (input lives in the static header, so focus is kept)
    $('rememberSearchInput').addEventListener('input', (e) => {
      rememberSearch = e.target.value;
      renderRememberView();
    });
    $('rememberDateFilterBtn').addEventListener('click', () => {
      renderRememberDateSheet();
      openSheet('rememberDateSheet');
    });

    // Remember date filter sheet interactions
    $('rememberDateFilterBody').addEventListener('click', (e) => {
      const row = e.target.closest('[data-remember-date]');
      if (row) {
        const val = row.dataset.rememberDate;
        if (val === 'date') {
          rememberDateFilter = 'date';
          if (!rememberDatePick) rememberDatePick = toDateKey();
          saveRememberState();
          renderRememberDateSheet();
          return;
        }
        rememberDateFilter = val;
        saveRememberState();
        closeAllSheets();
        renderRememberView();
        return;
      }
      if (e.target.closest('#rememberDatePickApply')) {
        const inp = $('rememberDatePickInput');
        if (inp && inp.value) {
          rememberDatePick = inp.value;
          rememberDateFilter = 'date';
          saveRememberState();
          closeAllSheets();
          renderRememberView();
        }
      }
    });

    // Note form controls
    $('noteCategoryPicker').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-pick-note-cat]');
      if (!btn) return;
      draftNoteCat = btn.dataset.pickNoteCat;
      renderNoteCategoryPicker();
    });

    $('addNoteTagDraftBtn').addEventListener('click', () => {
      const val = $('noteTagDraftInput').value.trim().replace(/^#+/, '');
      if (!val) return;
      if (!draftNoteTags.includes(val)) draftNoteTags.push(val);
      $('noteTagDraftInput').value = '';
      renderNoteTagDrafts();
    });

    $('noteTagDraftInput').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        $('addNoteTagDraftBtn').click();
      }
    });

    $('noteTagDraftList').addEventListener('click', (e) => {
      const rm = e.target.closest('[data-rm-note-tag]');
      if (!rm) return;
      draftNoteTags.splice(Number(rm.dataset.rmNoteTag), 1);
      renderNoteTagDrafts();
    });

    $('noteForm').addEventListener('submit', handleSaveNote);

    $('deleteNoteInSheetBtn').addEventListener('click', () => {
      const id = $('editingNoteId').value;
      if (id) deleteNoteWithConfirm(id);
    });

    $('noteHistoryBtn').addEventListener('click', () => {
      const id = $('editingNoteId').value;
      if (id) openNoteHistory(id);
    });

    // Note history version rows + version restore
    $('noteHistoryList').addEventListener('click', (e) => {
      const row = e.target.closest('[data-version-v]');
      if (!row) return;
      const historyNoteId = $('editingNoteId').value;
      if (historyNoteId) openNoteVersionView(historyNoteId, Number(row.dataset.versionV));
    });

    $('restoreVersionBtn').addEventListener('click', restorePendingVersion);

    // Generic confirm sheet
    $('confirmSheetOkBtn').addEventListener('click', () => {
      const cb = pendingConfirmCb;
      pendingConfirmCb = null;
      closeAllSheets();
      if (typeof cb === 'function') cb();
    });

    // Category bubble strip
    $('categoryStrip').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-cat-filter]');
      if (!btn) return;
      const cid = btn.dataset.catFilter;
      activeCategoryFilter = activeCategoryFilter === cid ? 'all' : cid;
      renderAll();
    });

    // Floating pencil button
    $('openCreateTaskBtn').addEventListener('click', () => {
      if (appMode === 'remember') {
        openCreateNoteSheet();
        return;
      }
      if (activeNavTab === 'habits') {
        openCreateHabitSheet();
      } else {
        openCreateTaskSheet(activeNavTab === 'calendar' ? calSelectedDate : toDateKey());
      }
    });

    // Bottom dock navigation
    document.querySelectorAll('.dock-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeNavTab = btn.dataset.navTab;
        renderAll();
      });
    });

    // Shared delegated handler for task rows across Tasks & Calendar views
    const onMainClick = (e) => {
      if (e.target.closest('#emptyAddTaskBtn')) {
        openCreateTaskSheet(toDateKey());
        return;
      }
      if (e.target.closest('#emptyAddHabitBtn')) {
        openCreateHabitSheet();
        return;
      }

      // Home screen: choose an experience
      const homeGo = e.target.closest('[data-home-go]');
      if (homeGo) {
        setAppMode(homeGo.dataset.homeGo === 'remember' ? 'remember' : 'todo');
        return;
      }

      // Remember section actions
      const noteAction = e.target.closest('[data-note-action]');
      if (noteAction) {
        const na = noteAction.dataset.noteAction;
        const nid = noteAction.dataset.id;
        if (na === 'remember-sort') {
          rememberSortDir = rememberSortDir === 'new' ? 'old' : 'new';
          saveRememberState();
          renderRememberView();
        } else if (na === 'remember-datefilter') {
          renderRememberDateSheet();
          openSheet('rememberDateSheet');
        } else if (na === 'remember-add') {
          openCreateNoteSheet();
        } else if (na === 'note-cat-filter') {
          const cid = noteAction.dataset.cat;
          rememberCatFilter = rememberCatFilter === cid ? 'all' : cid;
          renderRememberView();
        } else if (na === 'pin-note') {
          e.stopPropagation();
          togglePinNote(nid);
        } else if (na === 'edit-note') {
          openEditNoteSheet(nid);
        }
        return;
      }

      const shortcut = e.target.closest('[data-nav-shortcut]');
      if (shortcut && shortcut.dataset.navShortcut === 'menu') {
        renderMenuSheet();
        openSheet('menuSheet');
        return;
      }

      // Weekly mood badge tap on Habits page
      const moodBtn = e.target.closest('[data-mood-date]');
      if (moodBtn) {
        const key = moodBtn.dataset.moodDate;
        const curr = state.weeklyMoods[key] || 'moodEmpty';
        const nextIdx = (MOOD_CYCLE.indexOf(curr) + 1) % MOOD_CYCLE.length;
        state.weeklyMoods[key] = MOOD_CYCLE[nextIdx];
        saveState();
        renderHabitsView();
        return;
      }

      // Calendar controls
      if (e.target.closest('#calPrevBtn')) {
        calViewMonth -= 1;
        if (calViewMonth < 0) {
          calViewMonth = 11;
          calViewYear -= 1;
        }
        renderCalendarView();
        return;
      }
      if (e.target.closest('#calNextBtn')) {
        calViewMonth += 1;
        if (calViewMonth > 11) {
          calViewMonth = 0;
          calViewYear += 1;
        }
        renderCalendarView();
        return;
      }
      const calDay = e.target.closest('[data-cal-date]');
      if (calDay) {
        calSelectedDate = calDay.dataset.calDate;
        renderCalendarView();
        return;
      }

      // Focus timer controls
      const preset = e.target.closest('[data-timer-min]');
      if (preset) {
        stopFocusTimer();
        timerTotalSec = Number(preset.dataset.timerMin) * 60;
        timerRemainingSec = timerTotalSec;
        renderFocusView();
        return;
      }
      if (e.target.closest('#timerToggleBtn')) {
        toggleFocusTimer();
        return;
      }
      if (e.target.closest('#timerResetBtn')) {
        stopFocusTimer();
        timerRemainingSec = timerTotalSec;
        updateFocusTimerDom();
        return;
      }

      // Task actions
      const actionEl = e.target.closest('[data-action]');
      if (!actionEl) return;
      const action = actionEl.dataset.action;
      const id = actionEl.dataset.id;

      if (action === 'toggle-completed-collapse') {
        completedCollapsed = !completedCollapsed;
        renderTasksView();
      } else if (action === 'complete') {
        e.stopPropagation();
        completeTask(id);
      } else if (action === 'restore') {
        e.stopPropagation();
        restoreTask(id);
      } else if (action === 'delete') {
        e.stopPropagation();
        deleteTaskNow(id);
      } else if (action === 'toggle-priority') {
        e.stopPropagation();
        togglePriority(id);
      } else if (action === 'toggle-subtask') {
        e.stopPropagation();
        toggleSubtask(id, actionEl.dataset.subId);
      } else if (action === 'toggle-habit-today') {
        e.stopPropagation();
        toggleHabitToday(id);
      } else if (action === 'edit-habit') {
        openEditHabitSheet(id);
      } else if (action === 'edit') {
        openEditTaskSheet(id);
      }
    };
    $('mainScroll').addEventListener('click', onMainClick);

    // Close sheets
    $('sheetBackdrop').addEventListener('click', closeAllSheets);
    document.querySelectorAll('[data-close-sheet]').forEach((btn) => {
      btn.addEventListener('click', closeAllSheets);
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && activeSheetId) closeAllSheets();
    });

    // Task form controls
    $('taskCategoryPicker').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-pick-cat]');
      if (!btn) return;
      draftCategoryId = btn.dataset.pickCat;
      renderTaskCategoryPicker();
    });

    $('taskPriorityPicker').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-priority]');
      if (!btn) return;
      draftPriority = btn.dataset.priority;
      syncPriorityAndRepeat();
    });

    $('taskRepeatToggle').addEventListener('click', () => {
      draftRepeat = !draftRepeat;
      syncPriorityAndRepeat();
    });

    $('taskTagPicker').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-pick-tag]');
      if (!btn) return;
      const tag = btn.dataset.pickTag;
      if (draftTags.includes(tag)) {
        draftTags = draftTags.filter((t) => t !== tag);
      } else {
        draftTags.push(tag);
      }
      renderTagPicker();
    });

    $('addSubtaskDraftBtn').addEventListener('click', () => {
      const val = $('subtaskDraftInput').value.trim();
      if (!val) return;
      draftSubtasks.push({ id: uid('st'), title: val, completed: false, completedAt: null });
      $('subtaskDraftInput').value = '';
      renderSubtaskDrafts();
    });

    $('subtaskDraftInput').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        $('addSubtaskDraftBtn').click();
      }
    });

    $('subtaskDraftList').addEventListener('click', (e) => {
      const rm = e.target.closest('[data-rm-sub]');
      if (!rm) return;
      draftSubtasks.splice(Number(rm.dataset.rmSub), 1);
      renderSubtaskDrafts();
    });

    $('taskForm').addEventListener('submit', handleSaveTask);

    $('deleteTaskInSheetBtn').addEventListener('click', () => {
      const id = $('editingTaskId').value;
      if (id) {
        closeAllSheets();
        deleteTaskNow(id);
      }
    });

    // Habit sheet controls
    $('habitCategoryPicker').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-pick-habit-cat]');
      if (!btn) return;
      draftHabitCategoryId = btn.dataset.pickHabitCat;
      renderHabitCategoryPicker();
    });
    $('habitGoalMinus').addEventListener('click', () => {
      draftHabitGoal = Math.max(1, draftHabitGoal - 1);
      syncHabitGoalLabel();
    });
    $('habitGoalPlus').addEventListener('click', () => {
      draftHabitGoal = Math.min(7, draftHabitGoal + 1);
      syncHabitGoalLabel();
    });
    $('habitForm').addEventListener('submit', handleSaveHabit);
    $('deleteHabitInSheetBtn').addEventListener('click', () => {
      const id = $('editingHabitId').value;
      if (id) {
        closeAllSheets();
        deleteHabit(id);
      }
    });

    // Filter sheet click
    $('filterSheetBody').addEventListener('click', (e) => {
      const row = e.target.closest('[data-sheet-filter]');
      if (!row) return;
      activeCategoryFilter = row.dataset.sheetFilter;
      activeNavTab = 'tasks';
      closeAllSheets();
      renderAll();
    });

    // Menu sheet controls
    $('manageCatsList').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-del-cat]');
      if (!btn) return;
      const cid = btn.dataset.delCat;
      if (state.categories.length <= 1) return;
      const fallbackId = state.categories.find((c) => c.id !== cid).id;
      state.tasks.forEach((t) => {
        if (t.categoryId === cid) t.categoryId = fallbackId;
      });
      state.habits.forEach((h) => {
        if (h.categoryId === cid) h.categoryId = fallbackId;
      });
      state.categories = state.categories.filter((c) => c.id !== cid);
      if (activeCategoryFilter === cid) activeCategoryFilter = 'all';
      saveState();
      renderMenuSheet();
      renderAll();
      showToast('Category removed');
    });

    $('newCatColorRow').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-cat-theme]');
      if (!btn) return;
      newCatTheme = btn.dataset.catTheme;
      document.querySelectorAll('#newCatColorRow .swatch-btn').forEach((s) => {
        s.classList.toggle('is-active', s.dataset.catTheme === newCatTheme);
      });
    });

    $('newCatForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const name = $('newCatNameInput').value.trim();
      if (!name) return;
      state.categories.push({
        id: uid('cat'),
        name,
        theme: newCatTheme,
        icon: ICON_BY_THEME[newCatTheme] || 'clipboard'
      });
      $('newCatNameInput').value = '';
      saveState();
      renderMenuSheet();
      renderAll();
      showToast(`Added "${name}"`);
    });

    $('clearCompletedNowBtn').addEventListener('click', () => {
      const count = state.tasks.filter((t) => t.completed).length;
      if (count === 0) {
        showToast('No completed tasks to delete');
        return;
      }
      state.tasks = state.tasks.filter((t) => !t.completed);
      saveState();
      closeAllSheets();
      renderAll();
      showToast(`Deleted ${count} completed ${count === 1 ? 'task' : 'tasks'}`);
    });

    // Re-check 24h auto-delete whenever returning to the app
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && purgeExpiredTasks(Date.now(), false)) {
        renderAll();
      }
    });
    window.addEventListener('focus', () => {
      if (purgeExpiredTasks(Date.now(), false)) {
        renderAll();
      }
    });
  }

  function init() {
    purgeExpiredTasks(Date.now(), true);
    mountChromeIcons();
    bindEvents();
    renderAll();

    setInterval(tickCountdowns, 1000);
    setInterval(() => {
      if (purgeExpiredTasks(Date.now(), false)) renderAll();
    }, 10000);

    window.__cozyTasks = {
      AUTO_DELETE_MS,
      purgeExpiredTasks,
      getState: () => state
    };
  }

  init();
})();
