import { test } from "node:test";
import assert from "node:assert/strict";
import { decodeCompressed, encodeCompressed } from "./compress-share.ts";

test("round trip keeps the data and is URL safe", () => {
  const data = { name: "Naran trip", legs: Array.from({ length: 20 }, (_, i) => ({ label: `Leg ${i}`, km: 120 + i })) };
  const token = encodeCompressed(data);
  assert.match(token, /^[A-Za-z0-9_-]+$/);
  assert.ok(token.length < JSON.stringify(data).length, "compressed token is shorter than raw JSON");
  assert.deepEqual(decodeCompressed(token), data);
  assert.deepEqual(decodeCompressed(`#t=${token}`), data);
});

test("garbage decodes to null", () => {
  assert.equal(decodeCompressed("not-a-token"), null);
  assert.equal(decodeCompressed(""), null);
});
