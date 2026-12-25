import assert from "node:assert/strict";
import { sortActivities } from "../src/lib/activity-order.ts";

const early = "2026-12-24T12:00:00Z";
const later = "2026-12-25T12:00:00Z";
const items = [
  ["closed", early, "Fim"],
  ["pending", null, "A"],
  ["manual_completed", early, "Manual"],
  ["pending", later, "B"],
  ["submitted", early, "Envio"],
  ["pending", early, "Zebra"],
  ["late", null, "Sem prazo"],
  ["pending", early, "Árvore"],
  ["late", later, "Atraso"],
].map(([status, due_date, title], id) => ({ status, due_date, title, id }));
const ids = rows => rows.map(row => row.id);
const sorted = sortActivities(items);
assert.deepEqual(ids(sorted), [8, 6, 7, 5, 3, 1, 4, 2, 0]);
assert.deepEqual(ids(items), [0, 1, 2, 3, 4, 5, 6, 7, 8]);
assert.deepEqual(ids(sorted.filter(row => row.status === "pending")), [7, 5, 3, 1]);
assert.deepEqual(ids(sorted.filter(row => row.title.includes("A"))), [8, 1]);
console.log("OK: status, prazos, datas nulas, títulos pt-BR, imutabilidade e filtros.");
