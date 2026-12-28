import assert from "node:assert/strict";
import { deadline, deadlineClock } from "../src/lib/activity-order.ts";

const now = Date.parse("2026-12-28T14:00:00-03:00");
const after = minutes => deadlineClock(now + minutes * 60_000, now);
for (const invalid of [null, "2026-02-30T18:00:00Z", "sem data"]) {
  assert.equal(deadlineClock(deadline(invalid), now), null);
}
assert.deepEqual(after(720), { label:"Restante", value:"12h", fraction:0.5 });
assert.equal(after(1510).value, "1d 1h");
assert.equal(after(2880).fraction, 1);
assert.equal(after(1440).value, "1d");
assert.equal(after(1439).value, "23h 59min");
assert.equal(after(185).value, "3h 05min");
assert.equal(after(59).value, "59 min");
assert.equal(after(0.5).value, "<1 min");
assert.equal(after(0).label, "Agora");
assert.deepEqual(after(-90), { label:"Em atraso", value:"1h 30min", fraction:0 });
assert.equal(deadlineClock(deadline("2026-12-28T18:30:00Z"), now).value, "1h 30min");
console.log("OK relógio de entrega, virada de dia, atraso e datas inválidas");
