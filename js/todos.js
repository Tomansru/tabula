// Daily TODOs. A task lives one of two lives:
// open: it waits until it is done; past its day it moves to "Unfinished" and is never removed on its own;
// done: it goes to the day it was finished on, and is removed once the "keep completed" time is over.
// So the history holds finished tasks only. It collapses by recency:
// this week → per day, this month → per week, this year → per month, older → per year.
import { settings as S, setSetting, load, save } from './store.js';
import { t, getLang } from './i18n.js';
import { h, svg, ICONS, uid, ymd, parseYmd, isoWeek, startOfWeek, cap } from './util.js';

let todos = load('todos', null);
let open = load('todoOpen', {});
let root;
let keepAdding = false;

const persist = () => save('todos', todos);
const fmt = (opts, d) => new Intl.DateTimeFormat(getLang(), opts).format(d);

export const KEEP_DAYS = { week: 7, month: 30, year: 365 }; // anything else keeps them forever

// The day a task is listed under: the day it was finished on, otherwise the day it was written for.
// Tasks ticked off before `doneAt` existed stay on their own day.
export const dayOf = td => (td.done && td.doneAt ? ymd(new Date(td.doneAt)) : td.date);

// A finished task whose time is over. Whole days are counted, so nothing disappears in the middle of a day.
// `from` is the day the rule began: what was finished before it is counted from that day, so that
// the update that brought the rule deletes nothing by itself, and old tasks get the whole time too.
export function expired(td, keep, now, from) {
  const days = KEEP_DAYS[keep];
  if (!days || !td.done) return false;
  const day = dayOf(td);
  return (from > day ? from : day) < ymd(new Date(now.getFullYear(), now.getMonth(), now.getDate() - days));
}

// Finished tasks used to stay forever. Whoever already has a history keeps a year of it; a new install keeps a month.
export const firstKeep = (list, now) => (list?.some(td => td.date < ymd(now)) ? 'year' : 'month');

export const expiredCount = keep => { const now = new Date(); return (todos || []).filter(td => expired(td, keep, now, S.todoKeepFrom)).length; };

export function initTodos(el) {
  root = el;
  if (!S.todoKeep || !S.todoKeepFrom) {
    const now = new Date();
    setSetting({ todoKeep: S.todoKeep || firstKeep(todos, now), todoKeepFrom: S.todoKeepFrom || ymd(now) });
  }
  if (!todos) {
    // First run: one sample task for today.
    todos = [{ id: uid(), text: t('welcomeTodo'), done: false, date: ymd(new Date()), ts: Date.now() }];
    persist();
  }
  sweepTodos();
}

// Runs when the page opens, at midnight and when the setting changes.
export function sweepTodos() {
  const now = new Date();
  const kept = todos.filter(td => !expired(td, S.todoKeep, now, S.todoKeepFrom));
  if (kept.length !== todos.length) { todos = kept; persist(); }
  // Groups come and go with time; so does what was remembered about them being open.
  const keys = new Set(todos.map(td => groupOf(td, now).key));
  const gone = Object.keys(open).filter(k => !keys.has(k));
  if (gone.length) { for (const k of gone) delete open[k]; save('todoOpen', open); }
  renderTodos();
}

export function reloadTodos() {
  todos = load('todos', []);
  open = load('todoOpen', {});
  renderTodos();
}

export function groupOf(td, now) {
  const date = dayOf(td), today = ymd(now);
  if (date === today) return { key: 'today', kind: 'today' };
  if (!td.done && date < today) return { key: 'late', kind: 'late' };
  const d = parseYmd(date);
  const a = isoWeek(d), b = isoWeek(now);
  if ((a.year === b.year && a.week === b.week) || d > now) return { key: 'd:' + date, kind: 'day', date: d };
  if (d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth())
    return { key: `w:${a.year}-${a.week}`, kind: 'week', week: a.week, start: startOfWeek(d) };
  if (d.getFullYear() === now.getFullYear())
    return { key: `m:${d.getFullYear()}-${d.getMonth()}`, kind: 'month', date: new Date(d.getFullYear(), d.getMonth(), 1) };
  return { key: 'y:' + d.getFullYear(), kind: 'year', year: d.getFullYear() };
}

function labelOf(g, now) {
  switch (g.kind) {
    case 'today':
      return [t('today'), fmt({ weekday: 'short', day: 'numeric', month: 'short' }, now)];
    case 'late':
      return [t('todoLate'), ''];
    case 'day': {
      const y = new Date(now); y.setDate(y.getDate() - 1);
      const isYesterday = ymd(y) === ymd(g.date);
      return [isYesterday ? t('yesterday') : cap(fmt({ weekday: 'long' }, g.date)), fmt({ day: 'numeric', month: 'short' }, g.date)];
    }
    case 'week': {
      const end = new Date(g.start); end.setDate(end.getDate() + 6);
      return [t('week', { n: g.week }), new Intl.DateTimeFormat(getLang(), { day: 'numeric', month: 'short' }).formatRange(g.start, end)];
    }
    case 'month':
      return [cap(fmt({ month: 'long' }, g.date)), ''];
    default:
      return [String(g.year), ''];
  }
}

export function renderTodos() {
  if (!root) return;
  const now = new Date();
  const groups = new Map([['today', { key: 'today', kind: 'today', items: [], last: ymd(now) }]]);
  for (const td of todos) {
    const g = groupOf(td, now), day = dayOf(td);
    if (!groups.has(g.key)) groups.set(g.key, { ...g, items: [], last: day });
    const G = groups.get(g.key);
    G.items.push(td);
    if (day > G.last) G.last = day;
  }
  // Today, then what is still waiting, then the history from the newest.
  const rank = g => (g.kind === 'today' ? 0 : g.kind === 'late' ? 1 : 2);
  const list = [...groups.values()].sort((a, b) => rank(a) - rank(b) || b.last.localeCompare(a.last));
  root.replaceChildren(...list.map(g => renderGroup(g, now)));
}

// "3 days ago", "2 wk. ago": how long an unfinished task has been waiting.
function ago(d, now) {
  const days = Math.round((parseYmd(ymd(now)) - d) / 864e5);
  const rtf = new Intl.RelativeTimeFormat(getLang(), { numeric: 'auto', style: 'short' });
  return days < 14 ? rtf.format(-days, 'day')
    : days < 60 ? rtf.format(-Math.floor(days / 7), 'week')
    : days < 365 ? rtf.format(-Math.floor(days / 30), 'month')
    : rtf.format(-Math.floor(days / 365), 'year');
}

// What a whole group can do: the waiting tasks all move to today, a piece of history is cleared.
function groupTools(g, row) {
  if (g.kind === 'late') {
    return h('button', {
      type: 'button', class: 'ibtn', title: t('moveAllToday'), 'aria-label': t('moveAllToday'), html: svg(ICONS.toToday),
      onclick: () => {
        const day = ymd(new Date());
        // Oldest first, as they were written.
        [...g.items].sort((a, b) => a.date.localeCompare(b.date) || a.ts - b.ts).forEach((it, i) => { it.date = day; it.ts = Date.now() + i; });
        persist();
        renderTodos();
      },
    });
  }
  // Only finished tasks are cleared: a task dated ahead (the clock was wrong once) can sit in a day of its own, still open.
  const finished = g.items.filter(it => it.done);
  if (!finished.length) return null;
  // Clearing takes many tasks at once and cannot be undone, so it asks: the first click arms the button, the second deletes.
  // A double click is one decision, not two: the second click counts only after a pause.
  const btn = h('button', { type: 'button', class: 'ibtn danger tclear', title: t('clearDone'), 'aria-label': t('clearDone'), html: svg(ICONS.trash) });
  let armedAt = 0;
  const disarm = () => {
    if (!row.classList.contains('armed')) return;
    row.classList.remove('armed');
    btn.innerHTML = svg(ICONS.trash);
  };
  btn.addEventListener('click', () => {
    if (!row.classList.contains('armed')) {
      row.classList.add('armed');
      armedAt = performance.now();
      btn.textContent = t('clearConfirm', { n: finished.length });
      return;
    }
    if (performance.now() - armedAt < 500) return;
    const gone = new Set(finished);
    todos = todos.filter(x => !gone.has(x));
    persist();
    renderTodos();
  });
  btn.addEventListener('blur', disarm);
  row.addEventListener('mouseleave', disarm);
  return btn;
}

function renderGroup(g, now) {
  const isToday = g.kind === 'today';
  const today = ymd(now);
  const isOpen = isToday || (open[g.key] ?? (g.kind === 'day' || g.kind === 'late'));
  const [label, sub] = labelOf(g, now);
  const count = h('span', { class: 'tcount' });
  const bar = h('i');

  const sec = h('section', { class: `tgroup ${g.kind}${isOpen ? ' open' : ''}` });
  const head = h(isToday ? 'div' : 'button', { class: 'thead', type: isToday ? null : 'button', 'aria-expanded': isToday ? null : String(isOpen) },
    isToday ? null : h('span', { class: 'chev', html: svg(ICONS.chevron, 2.2) }),
    h('span', { class: 'tlabel' }, label),
    sub && h('span', { class: 'tsub' }, sub),
    count);
  if (!isToday) {
    head.addEventListener('click', () => {
      const v = !sec.classList.contains('open');
      sec.classList.toggle('open', v);
      head.setAttribute('aria-expanded', String(v));
      open[g.key] = v;
      save('todoOpen', open);
    });
  }

  // Only today mixes open and finished tasks; every other group is all of one kind.
  const refresh = () => {
    const done = g.items.filter(i => i.done).length, total = g.items.length;
    count.textContent = !total ? '' : isToday ? `${done}/${total}` : total;
    bar.style.width = total ? (done / total) * 100 + '%' : '0';
  };
  refresh();

  // A task from the past finished today takes its place in today's list by when it was finished.
  const at = it => (isToday && it.doneAt && it.date !== today ? it.doneAt : it.ts);
  const items = [...g.items].sort((a, b) => (isToday ? 0 : dayOf(b).localeCompare(dayOf(a))) || at(a) - at(b));
  const ul = h('ul', { class: 'tlist' }, items.map(it => renderItem(it, { isToday, kind: g.kind, now, refresh })));
  if (isToday) ul.append(renderAdd());

  if (isToday) sec.append(head);
  else {
    const row = h('div', { class: 'thead-row' }, head);
    const tools = groupTools(g, row);
    if (tools) row.append(h('span', { class: 'tactions' }, tools));
    sec.append(row);
  }
  if (isToday) sec.append(h('div', { class: 'tprogress' }, bar));
  sec.append(h('div', { class: 'tbody' }, ul));
  return sec;
}

function renderItem(it, ctx) {
  const li = h('li', { class: 'titem' + (it.done ? ' done' : ''), dataset: { id: it.id } });
  const cb = h('input', { type: 'checkbox', class: 'check', 'aria-label': it.text });
  cb.checked = it.done;
  cb.addEventListener('change', () => {
    it.done = cb.checked;
    if (it.done) it.doneAt = Date.now(); else delete it.doneAt;
    persist();
    // Today's own task stays in today's list either way; any other one changes its group.
    if (it.date === ymd(new Date())) { li.classList.toggle('done', it.done); ctx.refresh(); return; }
    // The list is rebuilt and the task has left it: the keyboard stays where it was, on the task's neighbour.
    const near = [li.nextElementSibling, li.previousElementSibling].find(x => x?.dataset.id)?.dataset.id;
    renderTodos();
    if (near) [...root.querySelectorAll('.titem')].find(x => x.dataset.id === near)?.querySelector('.check').focus();
  });

  const text = h('span', { class: 'ttext' }, it.text);
  text.addEventListener('dblclick', () => startEdit(it, text));

  const actions = h('span', { class: 'tactions' });
  if (!ctx.isToday && !it.done) {
    actions.append(h('button', {
      type: 'button', class: 'ibtn', title: t('moveToToday'), 'aria-label': t('moveToToday'), html: svg(ICONS.toToday),
      onclick: () => { it.date = ymd(new Date()); it.ts = Date.now(); persist(); renderTodos(); },
    }));
  }
  actions.append(h('button', {
    type: 'button', class: 'ibtn danger', title: t('delete'), 'aria-label': t('delete'), html: svg(ICONS.trash),
    onclick: () => { todos = todos.filter(x => x !== it); persist(); renderTodos(); },
  }));

  let day = null;
  const d = parseYmd(dayOf(it));
  if (ctx.kind === 'late') {
    day = h('span', { class: 'tday', title: fmt({ day: 'numeric', month: 'long', year: 'numeric' }, d) }, ago(d, ctx.now));
  } else if (ctx.kind === 'week' || ctx.kind === 'month' || ctx.kind === 'year') {
    day = h('span', { class: 'tday' }, ctx.kind === 'week'
      ? fmt({ weekday: 'short', day: 'numeric' }, d)
      : fmt(ctx.kind === 'year' ? { day: 'numeric', month: 'short' } : { day: 'numeric', weekday: 'short' }, d));
  }

  li.append(...[cb, text, day, actions].filter(Boolean));
  return li;
}

function startEdit(it, span) {
  const input = h('input', { class: 'tedit', type: 'text', maxlength: 500 });
  input.value = it.text;
  span.replaceWith(input);
  input.focus();
  let finished = false;
  const finish = commit => {
    if (finished) return;
    finished = true;
    if (commit) {
      const v = input.value.trim();
      if (v) it.text = v; else todos = todos.filter(x => x !== it);
      persist();
    }
    renderTodos();
  };
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.isComposing) finish(true);
    else if (e.key === 'Escape') finish(false);
  });
  input.addEventListener('blur', () => finish(true));
}

function renderAdd() {
  const li = h('li', { class: 'tadd' });
  const input = h('input', { class: 'tadd-input', type: 'text', maxlength: 500, placeholder: t('todoPlaceholder'), 'aria-label': t('addTodo') });
  const show = on => {
    keepAdding = on;
    li.classList.toggle('editing', on);
    if (on) input.focus();
  };
  const btn = h('button', { type: 'button', class: 'tadd-btn', onclick: () => show(true) },
    h('span', { class: 'plus', html: svg(ICONS.plus, 2.6) }), t('addTodo'));

  const commit = () => {
    const v = input.value.trim();
    if (!v) return false;
    input.value = ''; // so a blur during re-render can't add it twice
    todos.push({ id: uid(), text: v, done: false, date: ymd(new Date()), ts: Date.now() });
    persist();
    return true;
  };

  input.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.isComposing) {
      if (!commit()) return;
      keepAdding = true;
      renderTodos();
    } else if (e.key === 'Escape') {
      input.value = '';
      show(false);
    }
  });
  // Clicking away keeps what was typed.
  input.addEventListener('blur', () => {
    if (!li.isConnected) return;
    if (commit()) { keepAdding = false; renderTodos(); }
    else show(false);
  });

  li.append(btn, input);
  if (keepAdding) queueMicrotask(() => show(true));
  return li;
}
