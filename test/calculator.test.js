import test from "node:test";
import assert from "node:assert/strict";
import { calculate } from "../src/calculator.js";

test("calculates arithmetic with precedence, parentheses, and powers", () => {
  assert.equal(calculate("(12 + 5) * 3"), 51);
  assert.equal(calculate("2 ** 3 ** 2"), 512);
  assert.equal(calculate("-2 ** 2"), -4);
});

test("rejects invalid expressions and division by zero", () => {
  assert.throws(() => calculate("1 / 0"), /nol/);
  assert.throws(() => calculate("process.exit()"), /operator|valid/i);
  assert.throws(() => calculate("(2 + 3"), /Kurung/);
  assert.throws(() => calculate("1 .2"), /valid/i);
});
