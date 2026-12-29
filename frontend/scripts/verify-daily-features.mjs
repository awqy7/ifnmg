import assert from "node:assert/strict";
import { weekly } from "../src/lib/activity-order.ts";
import { filterActivities, toggle, journalKey, readJournal, saveJournal } from "../src/lib/daily.ts";

const items = ["submitted", "pending", "manual_completed", "closed"].map((status, i) => ({
  title: "Química", course_name: i ? "Física" : "Biologia", status,
  description: i === 1 ? "Reação" : "", due_date: new Date(2026, 11, 21 + i).toISOString()
}));
assert.equal(filterActivities(items, "quimica").length, 4);
assert.deepEqual(filterActivities(items, " REACAO "), [items[1]]);
assert.deepEqual(filterActivities(items, "fisica", "", "pending"), [items[1]]);
assert.deepEqual(filterActivities(items, "quimica", "Física", "done"), [items[2]]);
assert.deepEqual(filterActivities(items, "quimica", "Biologia", "pending"), []);
const now = new Date(2026, 11, 27);
assert.deepEqual(weekly([], now), {total:0, done:0, goal:0});
assert.deepEqual(weekly([...items, {due_date:null}, {due_date:new Date(2026,11,28).toISOString()}], now),
  {total:4, done:2, goal:4});
assert.deepEqual(weekly(items, now, 1), {total:4, done:2, goal:1});
assert.equal(weekly([{due_date:"2026-02-30T12:00:00Z"}],new Date(2026,2,2)).total,0);
const map = new Map();
const storage = {getItem:key => map.get(key), setItem:(key,value) => map.set(key,value)};
const key = journalKey("a", 1, "x");
const data = {note:"Revisar", items:[{text:"Ler",done:false}]};
const next = toggle(data, 0);
assert.equal(next.items[0].done, true);
assert.equal(data.items[0].done, false);
assert.deepEqual(toggle(next, 0), data);
assert.ok(saveJournal(key, next, storage));
assert.deepEqual(readJournal(key, storage), next);
for (const other of [journalKey("b",1,"x"),journalKey("a",2,"x"),journalKey("a",1,"y")])
  assert.deepEqual(readJournal(other, storage), {note:"",items:[]});
console.log("OK: busca, filtros, semana, meta, checklist e armazenamento isolado.");
