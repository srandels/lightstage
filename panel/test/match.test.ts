import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { matched, nextSpot, picked } from "../src/match";

describe("saying which bulb is where", () => {
  it("keeps one bulb in one place", () => {
    let picks = picked({}, "ring/1", "light.a");
    picks = picked(picks, "ring/2", "light.b");
    assert.deepEqual(picks, { "ring/1": "light.a", "ring/2": "light.b" });
    // The person changes their mind: a is at 2 after all.
    picks = picked(picks, "ring/2", "light.a");
    assert.deepEqual(picks, { "ring/2": "light.a" });
  });
  it("clears a spot", () => {
    assert.deepEqual(picked({ "ring/1": "light.a" }, "ring/1", null), {});
  });
  it("does not change what it was given", () => {
    const before = { "ring/1": "light.a" };
    picked(before, "ring/1", "light.b");
    assert.deepEqual(before, { "ring/1": "light.a" });
  });
});

describe("the next spot to ask about", () => {
  const labels = ["ring/1", "ring/2", "ring/3"];
  it("goes round from the current one", () => {
    assert.equal(nextSpot(labels, {}, null), "ring/1");
    assert.equal(nextSpot(labels, { "ring/1": "light.a" }, "ring/1"), "ring/2");
    assert.equal(nextSpot(labels, { "ring/3": "light.a" }, "ring/3"), "ring/1");
    assert.equal(nextSpot(labels, { "ring/2": "light.a", "ring/3": "light.b" }, "ring/2"), "ring/1");
  });
  it("is nothing when every spot is spoken for", () => {
    const all = { "ring/1": "light.a", "ring/2": "light.b", "ring/3": "light.c" };
    assert.equal(nextSpot(labels, all, "ring/3"), null);
  });
});

describe("the list for match_bulbs", () => {
  const spots = [
    { label: "ring/1", entity: "light.a" },
    { label: "ring/2", entity: "light.b" },
    { label: "ring/3", entity: null },
  ];
  it("is in the fixture's order", () => {
    const picks = { "ring/3": "light.c", "ring/1": "light.b", "ring/2": "light.a" };
    assert.deepEqual(matched(spots, picks), ["light.b", "light.a", "light.c"]);
  });
  it("leaves a spot nobody spoke for as it was", () => {
    assert.deepEqual(matched(spots, { "ring/3": "light.c" }), ["light.a", "light.b", "light.c"]);
    assert.deepEqual(matched(spots, {}), ["light.a", "light.b", null]);
  });
  it("leaves a spot waiting when its bulb turned out to be elsewhere", () => {
    assert.deepEqual(matched(spots, { "ring/3": "light.a" }), [null, "light.b", "light.a"]);
  });
});
