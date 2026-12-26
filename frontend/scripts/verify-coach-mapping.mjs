import assert from "node:assert/strict";
import { badges, riskMap, issues, startBy, failure } from "../src/lib/coach.ts";

const item = { activity_id: "a", title: "Relatório", reason: "Confira o prazo", risk: "high" };
const map = riskMap({ average_delay_days: null, items: [item] });
assert.deepEqual(badges[map.get("a").risk], ["Risco alto", "text-atraso"]);
assert.deepEqual(badges.medium, ["Risco médio", "text-prazo"]);
assert.deepEqual(badges.low, ["Risco baixo", "text-campus"]);
assert.match(startBy("2026-12-27T01:00:00Z"), /Comece até 26\/12.*22:00/);
const late = { ...item, activity_id: "b", due: "2026-12-23T12:00:00Z" };
assert.deepEqual(issues({ conflicts: [item, late], backlog: [late] }), [
  { title: "Conflitos", items: [item] }, { title: "Backlog", items: [late] },
]);
assert.deepEqual(issues({ conflicts: [], backlog: [] }), []);
assert.match(failure(429, "60"), /60 s/);
assert.equal(new Set([401,403,404,422,429].map(code => failure(code, null))).size, 5);
console.log("OK: risco objetivo, horários de Brasília, conflitos, backlog e erros.");
