import assert from "node:assert/strict";
import { dailyPlan } from "../src/lib/activity-order.ts";

const now = new Date(2026, 11, 26, 10);
const date = day => new Date(2026, 11, day, 12).toISOString();
const task = (id, day, status = "pending") => ({ id, status, due_date: day ? date(day) : null });
const items = [task("a",26), task("b",27), task("c",28), task("d"), task("e",24,"submitted")];
const week = { days: [{ items: [{ activity_id:"d", start_by:date(25) }] }] };
const plan = dailyPlan(items,new Map(),week,now);
assert.equal(plan.focus.id,"d");
assert.equal(plan.next.id,"a");
assert.equal(plan.pending,4);
assert.deepEqual(plan.groups.map(g=>g.rows[0].id),["a","b","c"]);
const late = dailyPlan([task("x",24,"late"),task("y",25,"late")],new Map([["y",{risk:"high"}]]),undefined,now);
assert.equal(late.focus.id,"y");
assert.equal(late.late,2);
assert.equal(late.next,undefined);
assert.equal(dailyPlan([],new Map()).focus,undefined);
console.log("OK: prioridade, risco, grupos, contagens e estado vazio.");
