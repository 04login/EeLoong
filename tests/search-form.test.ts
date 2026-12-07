import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_FORM, modeLabel, readSearchForm, rowToForm, validateSearchForm } from "../src/lib/carousell/search-form.ts";

const form = (entries: Record<string, string>) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(entries)) fd.append(k, v);
  return fd;
};

test("an unchecked LLM box means raw price check (checkboxes are absent when off)", () => {
  assert.equal(readSearchForm(form({ name: "a", query: "b" })).use_llm, false);
  assert.equal(readSearchForm(form({ name: "a", query: "b", use_llm: "on" })).use_llm, true);
});

test("the default create form is LLM mode", () => {
  assert.equal(DEFAULT_FORM.use_llm, true);
});

test("LLM mode needs no alert price and stores null", () => {
  const out = validateSearchForm({ ...DEFAULT_FORM, name: "n", query: "q", alert_price: "50" });
  assert.equal(out.use_llm, 1);
  assert.equal(out.alert_price, null);
});

test("raw price check requires a positive alert price", () => {
  const base = { ...DEFAULT_FORM, name: "n", query: "q", use_llm: false };
  assert.throws(() => validateSearchForm({ ...base, alert_price: "" }), /required/);
  assert.throws(() => validateSearchForm({ ...base, alert_price: "0" }), /positive/);
  assert.throws(() => validateSearchForm({ ...base, alert_price: "-5" }), /positive/);
  assert.throws(() => validateSearchForm({ ...base, alert_price: "abc" }), /positive/);
  const out = validateSearchForm({ ...base, alert_price: "49.95" });
  assert.equal(out.use_llm, 0);
  assert.equal(out.alert_price, 49.95);
});

test("price range keeps its old defaults and is independent of the alert price", () => {
  const out = validateSearchForm({ ...DEFAULT_FORM, name: "n", query: "q", min_price: "", max_price: "", use_llm: false, alert_price: "50" });
  assert.equal(out.min_price, 1);
  assert.equal(out.max_price, null);
  const ranged = validateSearchForm({ ...DEFAULT_FORM, name: "n", query: "q", min_price: "300", max_price: "600" });
  assert.equal(ranged.max_price, 600);
  assert.equal(ranged.alert_price, null);
});

test("name and query are required", () => {
  assert.throws(() => validateSearchForm({ ...DEFAULT_FORM, query: "q" }), /required/);
});

test("rowToForm reads SQLite 1/0 booleans and nullable prices", () => {
  const f = rowToForm({ name: "n", query: "q", min_price: 1, max_price: null, exclude_bumped: 0, use_llm: 0, alert_price: 50 });
  assert.equal(f.use_llm, false);
  assert.equal(f.exclude_bumped, false);
  assert.equal(f.max_price, "");
  assert.equal(f.alert_price, "50");
});

test("modeLabel", () => {
  assert.equal(modeLabel({ use_llm: 1, alert_price: 50 }), "LLM");
  assert.equal(modeLabel({ use_llm: 0, alert_price: 50 }), "Alert ≤ S$50.00");
  assert.equal(modeLabel({ use_llm: 0, alert_price: null }), "Alert price missing");
});
