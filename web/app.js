import {
  allTags, completeTask, createTask, deleteTask, filterTasks, formatTimer, isOverdue,
  loadTasks, localDate, parseQuickAdd, reopenTask, sortTasks,
} from "./todo.js";

const KEY = "todomaster.tasks.v1";
const $ = (id) => document.getElementById(id);

function readStore() {
  try {
    return loadTasks(localStorage.getItem(KEY) ?? "[]");
  } catch {
    return [];
  }
}

function writeStore(tasks) {
  try {
    localStorage.setItem(KEY, JSON.stringify(tasks));
  } catch {
    // storage blocked (private mode): the list still works until the page closes
  }
}

let tasks = readStore();

function save(next) {
  tasks = next;
  writeStore(tasks);
  render();
}

function render() {
  const today = localDate();
  const tagSelect = $("tag");
  const chosen = tagSelect.value;
  tagSelect.replaceChildren(new Option("All tags", ""), ...allTags(tasks).map((t) => new Option(`#${t}`, t)));
  tagSelect.value = allTags(tasks).includes(chosen) ? chosen : "";

  const shown = sortTasks(filterTasks(tasks, { status: $("status").value, tag: tagSelect.value || null, query: $("search").value }));
  const list = $("list");
  list.replaceChildren(...shown.map((t) => item(t, today)));
  $("empty").hidden = shown.length > 0;
}

function item(task, today) {
  const li = document.createElement("li");
  li.className = `p-${task.priority}${task.done ? " done" : ""}`;

  const box = document.createElement("input");
  box.type = "checkbox";
  box.checked = task.done;
  box.setAttribute("aria-label", `Done: ${task.title}`);
  box.addEventListener("change", () =>
    save(box.checked ? completeTask(tasks, task.id, localDate()) : reopenTask(tasks, task.id)),
  );

  const body = document.createElement("div");
  body.className = "body";
  const title = document.createElement("div");
  title.className = "title";
  title.textContent = task.title;
  const meta = document.createElement("div");
  meta.className = "meta";
  const bits = [task.priority];
  if (task.due) {
    const due = document.createElement("span");
    due.textContent = task.due === today ? "due today" : `due ${task.due}`;
    if (isOverdue(task, today)) {
      due.className = "late";
      due.textContent = `overdue (${task.due})`;
    }
    bits.push(due);
  }
  if (task.repeat) bits.push(`repeats ${task.repeat}`);
  for (const bit of bits) meta.append(typeof bit === "string" ? Object.assign(document.createElement("span"), { textContent: bit }) : bit);
  for (const tag of task.tags) {
    const b = Object.assign(document.createElement("button"), { type: "button", className: "tag", textContent: `#${tag}` });
    b.addEventListener("click", () => {
      $("tag").value = tag;
      render();
    });
    meta.append(b);
  }
  body.append(title, meta);

  const del = Object.assign(document.createElement("button"), { type: "button", className: "del", textContent: "×" });
  del.setAttribute("aria-label", `Delete: ${task.title}`);
  del.addEventListener("click", () => save(deleteTask(tasks, task.id)));

  li.append(box, body, del);
  return li;
}

$("add-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const input = $("quick-add");
  const parsed = parseQuickAdd(input.value, localDate());
  if (!parsed.title) {
    input.setCustomValidity("Add some words for the task, not only markers.");
    input.reportValidity();
    return;
  }
  save([...tasks, createTask(parsed)]);
  input.value = "";
});
$("quick-add").addEventListener("input", (e) => e.target.setCustomValidity(""));
for (const id of ["search", "status", "tag"]) $(id).addEventListener("input", render);

// Focus timer: 25 minutes of focus, then 5 minutes of break.
const PHASES = { Focus: 25 * 60, Break: 5 * 60 };
let phase = "Focus";
let endsAt = null;
let remaining = PHASES.Focus;
let tick = null;

function showTimer() {
  $("timer").textContent = formatTimer(remaining);
  $("phase").textContent = phase;
  $("timer-start").textContent = endsAt ? "Pause" : "Start";
  document.title = endsAt ? `${formatTimer(remaining)} · TodoMaster` : "TodoMaster";
}

function step() {
  remaining = Math.max(0, (endsAt - Date.now()) / 1000);
  if (remaining === 0) {
    phase = phase === "Focus" ? "Break" : "Focus";
    remaining = PHASES[phase];
    endsAt = Date.now() + remaining * 1000;
  }
  showTimer();
}

$("timer-start").addEventListener("click", () => {
  if (endsAt) {
    clearInterval(tick);
    remaining = Math.max(0, (endsAt - Date.now()) / 1000);
    endsAt = null;
  } else {
    endsAt = Date.now() + remaining * 1000;
    tick = setInterval(step, 500);
  }
  showTimer();
});
$("timer-reset").addEventListener("click", () => {
  clearInterval(tick);
  endsAt = null;
  phase = "Focus";
  remaining = PHASES.Focus;
  showTimer();
});

window.addEventListener("storage", (e) => {
  if (e.key === KEY) {
    tasks = readStore();
    render();
  }
});

render();
showTimer();
