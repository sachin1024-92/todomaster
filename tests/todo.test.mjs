import { test } from "node:test";
import assert from "node:assert/strict";
import {
  addDays, addMonths, allTags, completeTask, createTask, deleteTask, filterTasks, formatTimer,
  isOverdue, isValidDate, loadTasks, parseQuickAdd, reopenTask, sortTasks, weekday,
} from "../web/todo.js";

const TODAY = "2026-12-13"; // a Sunday
let n = 0;
const opts = () => ({ id: `t${++n}`, created: `2026-12-01T00:00:${String(n).padStart(2, "0")}Z` });

test("dates: validity, day and month arithmetic", () => {
  assert.equal(weekday(TODAY), 0);
  assert.ok(isValidDate("2028-02-29"));
  assert.ok(!isValidDate("2026-02-29"));
  assert.ok(!isValidDate("2026-13-01"));
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(addDays("2026-03-01", -1), "2026-02-28");
  assert.equal(addMonths("2026-01-31", 1), "2026-02-28");
  assert.equal(addMonths("2026-12-15", 1), "2027-01-15");
});

test("quick add: title, priority, tags, due date, repeat", () => {
  assert.deepEqual(parseQuickAdd("Submit thesis chapter !high #phd #Writing @fri", TODAY), {
    title: "Submit thesis chapter", priority: "high", tags: ["phd", "writing"], due: "2026-12-18", repeat: null,
  });
  assert.deepEqual(parseQuickAdd("buy milk", TODAY), {
    title: "buy milk", priority: "medium", tags: [], due: null, repeat: null,
  });
  assert.equal(parseQuickAdd("x @today", TODAY).due, TODAY);
  assert.equal(parseQuickAdd("x @sunday", TODAY).due, TODAY); // today counts
  assert.equal(parseQuickAdd("x @mon", TODAY).due, "2026-12-14");
  assert.equal(parseQuickAdd("x @tomorrow", TODAY).due, "2026-12-14");
  assert.equal(parseQuickAdd("x @2027-01-05", TODAY).due, "2027-01-05");
  assert.equal(parseQuickAdd("x !3", TODAY).priority, "low");
});

test("quick add: unknown markers stay in the title; repeat defaults due to today", () => {
  const p = parseQuickAdd("email @someone about !important *stuff", TODAY);
  assert.equal(p.title, "email @someone about !important *stuff");
  assert.equal(p.due, null);
  const r = parseQuickAdd("water plants *weekly", TODAY);
  assert.deepEqual([r.title, r.repeat, r.due], ["water plants", "weekly", TODAY]);
});

test("createTask rejects empty titles and cleans fields", () => {
  assert.throws(() => createTask({ title: "  " }));
  const t = createTask({ title: " a ", priority: "urgent", tags: ["X", "x"], due: "2026-02-30", repeat: "yearly" }, opts());
  assert.deepEqual([t.title, t.priority, t.tags, t.due, t.repeat, t.done], ["a", "medium", ["x"], null, null, false]);
});

test("completing a plain task marks it done; reopen and delete work", () => {
  const a = createTask({ title: "a" }, opts());
  let tasks = completeTask([a], a.id, TODAY, opts());
  assert.equal(tasks.length, 1);
  assert.equal(tasks[0].done, true);
  assert.equal(completeTask(tasks, a.id, TODAY, opts()).length, 1); // completing twice adds nothing
  tasks = reopenTask(tasks, a.id);
  assert.equal(tasks[0].done, false);
  assert.deepEqual(deleteTask(tasks, a.id), []);
});

test("completing a repeating task creates the next one", () => {
  const w = createTask({ title: "report", due: "2026-12-10", repeat: "weekly" }, opts());
  const tasks = completeTask([w], w.id, TODAY, opts());
  assert.equal(tasks.length, 2);
  assert.equal(tasks[1].due, "2026-12-17");
  assert.equal(tasks[1].done, false);
  assert.equal(tasks[1].repeat, "weekly");
  // a daily task left for a week moves to today, not to a past day
  const d = createTask({ title: "walk", due: "2026-12-01", repeat: "daily" }, opts());
  assert.equal(completeTask([d], d.id, TODAY, opts())[1].due, TODAY);
  const m = createTask({ title: "rent", due: "2026-12-31", repeat: "monthly" }, opts());
  assert.equal(completeTask([m], m.id, TODAY, opts())[1].due, "2027-01-31");
});

test("overdue, filtering and sorting", () => {
  const late = createTask({ title: "late", due: "2026-12-01", priority: "low", tags: ["phd"] }, opts());
  const hi = createTask({ title: "Hi prio", priority: "high" }, opts());
  const lo = createTask({ title: "lo prio", priority: "low" }, opts());
  const done = { ...createTask({ title: "finished", due: "2026-11-01" }, opts()), done: true };
  const tasks = [lo, done, hi, late];
  assert.ok(isOverdue(late, TODAY));
  assert.ok(!isOverdue(done, TODAY));
  assert.deepEqual(sortTasks(tasks).map((t) => t.title), ["late", "Hi prio", "lo prio", "finished"]);
  assert.deepEqual(filterTasks(tasks).map((t) => t.title), ["lo prio", "Hi prio", "late"]);
  assert.deepEqual(filterTasks(tasks, { status: "done" }).map((t) => t.title), ["finished"]);
  assert.deepEqual(filterTasks(tasks, { tag: "phd" }).map((t) => t.title), ["late"]);
  assert.deepEqual(filterTasks(tasks, { query: "PRIO" }).map((t) => t.title), ["lo prio", "Hi prio"]);
  assert.deepEqual(allTags(tasks), ["phd"]);
});

test("loadTasks survives bad data and keeps good tasks", () => {
  assert.deepEqual(loadTasks("not json"), []);
  assert.deepEqual(loadTasks('{"a":1}'), []);
  const saved = JSON.stringify([
    { id: "1", title: "ok", done: true, created: "c" },
    { id: "2", title: "" },
    { title: "no id" },
    null,
  ]);
  const tasks = loadTasks(saved);
  assert.equal(tasks.length, 1);
  assert.deepEqual([tasks[0].id, tasks[0].title, tasks[0].done], ["1", "ok", true]);
});

test("formatTimer", () => {
  assert.equal(formatTimer(25 * 60), "25:00");
  assert.equal(formatTimer(65), "01:05");
  assert.equal(formatTimer(-3), "00:00");
});
