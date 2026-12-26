import assert from "node:assert/strict";
import { reconcile, graded, dailyQueue, record, midnight } from "../src/lib/sm2.ts";

const now = +new Date(2026, 11, 26, 16);
const tomorrow = +new Date(2026, 11, 27);
let id = 0;
const makeId = () => String(++id);
const item = {front:"A", back:"B"};
const empty = {cards:[], introduced:[]};
const legacy = reconcile(empty, "legacy", [item], now, makeId);
const [fresh] = legacy.cards;
const grade = (card, name) => graded(card, name, now);
for (const [name, days, ef, reps, lapses] of [
  ["Errei",1,2.3,0,1], ["Difícil",1,2.35,1,0],
  ["Bom",1,2.5,1,0], ["Fácil",4,2.65,1,0],
]) {
  const c = grade(fresh, name);
  assert.deepEqual([c.intervalDays,c.easeFactor,c.repetitions,c.lapses,c.lastGrade],
    [days,ef,reps,lapses,name]);
  assert.equal(c.nextReviewAt, +new Date(2026,11,26+days));
}
assert.equal(fresh.lastGrade, null);
let good = fresh;
for (const days of [1,6,15,38]) {
  good = grade(good,"Bom");
  assert.equal(good.intervalDays, days);
}
assert.equal(grade(good,"Difícil").intervalDays,46);
assert.equal(grade(good,"Fácil").intervalDays,124);
assert.equal(grade({...good,intervalDays:200000},"Bom").intervalDays,365000);
let miss = grade(good,"Errei");
assert.deepEqual([miss.repetitions,miss.lapses,miss.intervalDays],[0,1,1]);
assert.equal(grade(miss,"Fácil").intervalDays,3);
for (let i=0;i<10;i++) miss = grade(miss,"Errei");
assert.equal(miss.easeFactor,1.3);
assert.equal(midnight(now,1),tomorrow);

let book = reconcile(legacy,"b",Array(14).fill(item),now,makeId);
assert.equal(dailyQueue(book,now).length,12);
book = record(book,fresh.cardId,"Errei",now);
assert.throws(()=>record(book,fresh.cardId,"Bom",now));
assert.equal(dailyQueue(book,now).length,11);
book = reconcile(book,"legacy",[item],now,makeId);
assert.equal(book.cards.at(-1).lapses,1);
for (const card of dailyQueue(book,now)) book = record(book,card.cardId,"Bom",now);
assert.equal(dailyQueue(book,tomorrow-1).length,0);
assert.equal(dailyQueue(book,tomorrow).length,15);
const due = [tomorrow-1,now-100000,now-200000,tomorrow].map(nextReviewAt=>({...good,nextReviewAt}));
assert.deepEqual(dailyQueue({...empty,cards:[fresh,...due]},now),[due[2],due[1],due[0],fresh]);
console.log("OK: SM-2, notas, limites, reconciliação, fila e calendário local.");
