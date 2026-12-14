import assert from "node:assert/strict";
import { daysSince, techCounts } from "../src/estagio.ts";
import type { InternEntry } from "../src/types.ts";

const now = new Date(2026, 11, 14, 15, 0);
assert.equal(daysSince("2026-12-14", now), 0);
assert.equal(daysSince("2026-12-01", now), 13);
assert.equal(daysSince("2026-12-15", now), null);
assert.equal(daysSince("", now), null);
assert.equal(daysSince("lixo", now), null);

const e = (tech?: string): InternEntry => ({ id: "x", day: "2026-12-14", kind: "tarefa", text: "t", tech });
const c = techCounts([e("git"), e("SQL"), e("Git"), e(" "), e(), e("Docker")]);
assert.deepEqual(c, [{ tech: "git", n: 2 }, { tech: "Docker", n: 1 }, { tech: "SQL", n: 1 }]);
console.log("estagio: ok");
