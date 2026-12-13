// TodoMaster core logic. Pure functions only: no DOM, no storage, no clock.
// Dates are local calendar dates written as "YYYY-MM-DD".

export const PRIORITIES = ["high", "medium", "low"];
export const REPEATS = ["daily", "weekly", "monthly"];

const PRIORITY_ALIASES = {
  high: "high", h: "high", 1: "high",
  medium: "medium", med: "medium", m: "medium", 2: "medium",
  low: "low", l: "low", 3: "low",
};
const WEEKDAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function toUTC(date) {
  if (!isValidDate(date)) throw new Error(`not a date: ${date}`);
  const [y, m, d] = date.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

function fromUTC(ms) {
  return new Date(ms).toISOString().slice(0, 10);
}

export function isValidDate(date) {
  if (typeof date !== "string" || !DATE_RE.test(date)) return false;
  const [y, m, d] = date.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}

export function localDate(now = new Date()) {
  const p = (n) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

export function addDays(date, days) {
  return fromUTC(toUTC(date) + days * 86400000);
}

export function addMonths(date, months) {
  const [y, m, d] = date.split("-").map(Number);
  const total = y * 12 + (m - 1) + months;
  const ny = Math.floor(total / 12);
  const nm = total % 12;
  const lastDay = new Date(Date.UTC(ny, nm + 1, 0)).getUTCDate();
  return fromUTC(Date.UTC(ny, nm, Math.min(d, lastDay)));
}

export function weekday(date) {
  return new Date(toUTC(date)).getUTCDay();
}

/**
 * Parse a quick-add line.
 *   !high !med !low (or !h !m !l, !1 !2 !3)   priority, default medium
 *   #tag                                         tag (lower-cased), any number
 *   @today @tomorrow @mon..@sun @YYYY-MM-DD      due date; a weekday means its next
 *                                                occurrence, today included
 *   *daily *weekly *monthly                      repeat
 * Everything else is the title. Unknown !, @ or * words stay in the title.
 */
export function parseQuickAdd(text, today) {
  const words = String(text).trim().split(/\s+/).filter(Boolean);
  const title = [];
  const tags = [];
  let priority = "medium";
  let due = null;
  let repeat = null;
  for (const word of words) {
    const lower = word.toLowerCase();
    const rest = lower.slice(1);
    if (lower[0] === "!" && rest in PRIORITY_ALIASES) {
      priority = PRIORITY_ALIASES[rest];
    } else if (lower[0] === "#" && /^[\p{L}\p{N}_-]+$/u.test(rest)) {
      if (!tags.includes(rest)) tags.push(rest);
    } else if (lower[0] === "@" && parseDue(rest, today)) {
      due = parseDue(rest, today);
    } else if (lower[0] === "*" && REPEATS.includes(rest)) {
      repeat = rest;
    } else {
      title.push(word);
    }
  }
  if (repeat && !due) due = today;
  return { title: title.join(" "), priority, tags, due, repeat };
}

function parseDue(word, today) {
  if (word === "today") return today;
  if (word === "tomorrow" || word === "tmrw") return addDays(today, 1);
  if (isValidDate(word)) return word;
  const idx = WEEKDAYS.findIndex((d) => word === d || word === DAY_NAMES[d]);
  if (idx >= 0) return addDays(today, (idx - weekday(today) + 7) % 7);
  return null;
}

const DAY_NAMES = { sun: "sunday", mon: "monday", tue: "tuesday", wed: "wednesday", thu: "thursday", fri: "friday", sat: "saturday" };

let counter = 0;
export function newId() {
  counter += 1;
  return `${Date.now().toString(36)}-${counter.toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function createTask(fields, { id = newId(), created = new Date().toISOString() } = {}) {
  const title = String(fields.title ?? "").trim();
  if (!title) throw new Error("a task needs a title");
  return {
    id,
    title,
    priority: PRIORITIES.includes(fields.priority) ? fields.priority : "medium",
    tags: Array.isArray(fields.tags) ? [...new Set(fields.tags.map((t) => String(t).toLowerCase()))] : [],
    due: isValidDate(fields.due) ? fields.due : null,
    repeat: REPEATS.includes(fields.repeat) ? fields.repeat : null,
    done: false,
    created,
  };
}

export function nextDue(due, repeat) {
  if (repeat === "daily") return addDays(due, 1);
  if (repeat === "weekly") return addDays(due, 7);
  if (repeat === "monthly") return addMonths(due, 1);
  return null;
}

/**
 * Mark a task done. A repeating task also gets its next copy, due one period
 * after its due date; if that is still in the past, periods are skipped until
 * it is today or later. Returns a new array.
 */
export function completeTask(tasks, id, today, opts = {}) {
  const out = [];
  for (const task of tasks) {
    if (task.id !== id || task.done) {
      out.push(task);
      continue;
    }
    out.push({ ...task, done: true });
    if (task.repeat) {
      let due = nextDue(task.due ?? today, task.repeat);
      while (due < today) due = nextDue(due, task.repeat);
      out.push(createTask({ ...task, due }, opts));
    }
  }
  return out;
}

export function reopenTask(tasks, id) {
  return tasks.map((t) => (t.id === id ? { ...t, done: false } : t));
}

export function deleteTask(tasks, id) {
  return tasks.filter((t) => t.id !== id);
}

export function isOverdue(task, today) {
  return !task.done && task.due !== null && task.due < today;
}

export function filterTasks(tasks, { status = "open", tag = null, query = "" } = {}) {
  const q = query.trim().toLowerCase();
  return tasks.filter(
    (t) =>
      (status === "all" || (status === "done") === t.done) &&
      (!tag || t.tags.includes(tag)) &&
      (!q || t.title.toLowerCase().includes(q) || t.tags.some((g) => g.includes(q))),
  );
}

/** Open before done; then by due date (no date last); then priority; then oldest first. */
export function sortTasks(tasks) {
  const rank = (p) => PRIORITIES.indexOf(p);
  return [...tasks].sort(
    (a, b) =>
      Number(a.done) - Number(b.done) ||
      (a.due ?? "9999-99-99").localeCompare(b.due ?? "9999-99-99") ||
      rank(a.priority) - rank(b.priority) ||
      a.created.localeCompare(b.created),
  );
}

export function allTags(tasks) {
  return [...new Set(tasks.flatMap((t) => t.tags))].sort();
}

/** Read saved tasks, dropping anything malformed instead of failing. */
export function loadTasks(json) {
  let data;
  try {
    data = JSON.parse(json);
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];
  const tasks = [];
  for (const raw of data) {
    if (!raw || typeof raw !== "object" || typeof raw.id !== "string") continue;
    try {
      const t = createTask(raw, { id: raw.id, created: typeof raw.created === "string" ? raw.created : "" });
      tasks.push({ ...t, done: raw.done === true });
    } catch {
      // skip tasks without a title
    }
  }
  return tasks;
}

export function formatTimer(seconds) {
  const s = Math.max(0, Math.round(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}
