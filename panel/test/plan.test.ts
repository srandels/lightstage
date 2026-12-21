import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  centre,
  floorBounds,
  idFrom,
  inkOn,
  inside,
  liveLook,
  namePoint,
  pan,
  rescaled,
  roomAt,
  shifted,
  shortLabel,
  snapCorner,
  withCorner,
  withoutCorner,
  toFloor,
  zoomAt,
} from "../src/plan";
import type { Floor, Spot } from "../src/types";

const close = (actual: number, wanted: number) =>
  assert.ok(Math.abs(actual - wanted) < 1e-6, `${actual} is not ${wanted}`);

const spot = (over: Partial<Spot> = {}): Spot => ({
  label: "chandelier/3",
  entity: "light.example_chandelier_3",
  floor: "ground",
  room: "living",
  fixture: "chandelier",
  at: [2.4, 2.3, 2.0],
  role: "decorative",
  mount: "pendant",
  beam: "all",
  estimated: false,
  ...over,
});

const floor: Floor = {
  id: "ground",
  rooms: [{ id: "living", outline: [[0, 0], [5, 0], [5, 4], [0, 4]] }],
  anchors: [{ id: "window", at: [2.5, -0.2] }],
  fixtures: [{ id: "strip", shape: "path", path: [[4.8, 1], [5.4, 3]] }],
};

describe("floorBounds", () => {
  it("holds rooms, anchors, strips and spots, with a margin", () => {
    const b = floorBounds(floor, [spot({ at: [-0.5, 2, 0] })]);
    close(b.x, -1.2);
    close(b.y, -0.9);
    close(b.x + b.w, 6.1);
    close(b.y + b.h, 4.7);
  });
  it("gives an empty floor something to show", () => {
    assert.deepEqual(floorBounds(undefined, []), { x: -2, y: -2, w: 4, h: 4 });
  });
});

describe("zoomAt and pan", () => {
  const bounds = { x: 0, y: 0, w: 10, h: 5 };
  it("keeps the point under the finger still", () => {
    const view = zoomAt(bounds, { x: 2, y: 1 }, 2, bounds);
    close(view.w, 5);
    close(view.h, 2.5);
    // The point was 20% across and 20% down, and still is.
    close((2 - view.x) / view.w, 0.2);
    close((1 - view.y) / view.h, 0.2);
  });
  it("stops at a metre across, and at four floors wide", () => {
    assert.equal(zoomAt(bounds, { x: 5, y: 2 }, 1000, bounds).w, 1);
    assert.equal(zoomAt(bounds, { x: 5, y: 2 }, 0.001, bounds).w, 40);
  });
  it("pans by metres", () => {
    assert.deepEqual(pan(bounds, 1, -2), { x: -1, y: 2, w: 10, h: 5 });
  });
});

describe("toFloor", () => {
  it("allows for the bars of a plan that fits by height", () => {
    // A 4 by 4 metre view in an 800 by 400 box: 100 px a metre, 200 px bars.
    const view = { x: 0, y: 0, w: 4, h: 4 };
    const box = { left: 10, top: 20, width: 800, height: 400 };
    const p = toFloor(view, box, 10 + 200, 20);
    close(p.x, 0);
    close(p.y, 0);
    close(p.metresPerPixel, 0.01);
    const q = toFloor(view, box, 10 + 600, 20 + 400);
    close(q.x, 4);
    close(q.y, 4);
  });
});

describe("shortLabel", () => {
  it("is the number within the fixture", () => {
    assert.equal(shortLabel(spot()), "3");
  });
  it("is nothing for a label somebody chose", () => {
    assert.equal(shortLabel(spot({ label: "reading_lamp", fixture: "reading_lamp" })), null);
    assert.equal(shortLabel(spot({ label: "chandelier/north" })), null);
  });
});

describe("liveLook", () => {
  const state = (s: string, attributes: Record<string, unknown> = {}) => ({
    entity_id: "light.example_chandelier_3",
    state: s,
    attributes,
  });
  it("shows a light's colour, glowing with its brightness", () => {
    const look = liveLook(spot(), state("on", { brightness: 128, rgb_color: [255, 0, 64] }));
    assert.equal(look.fill, "#ff0040");
    assert.ok(look.glow > 0.6);
    assert.equal(look.text, "on, 50%");
  });
  it("gives a white-only light a warm white", () => {
    assert.equal(liveLook(spot(), state("on", { brightness: 255 })).fill, "#ffd68c");
  });
  it("never says 0% for a light that is on", () => {
    assert.equal(liveLook(spot(), state("on", { brightness: 1 })).text, "on, 1%");
  });
  it("tells off, silent and empty apart", () => {
    assert.equal(liveLook(spot(), state("off")).text, "off");
    assert.equal(liveLook(spot(), state("unavailable")).text, "not answering");
    assert.equal(liveLook(spot(), undefined).faded, true);
    assert.equal(liveLook(spot({ entity: null }), undefined).text, "no bulb yet");
  });
});

describe("inkOn and centre", () => {
  it("picks ink that reads", () => {
    assert.equal(inkOn("#ffd84d"), "#111111");
    assert.equal(inkOn("#30108a"), "#ffffff");
  });
  it("finds the middle of a room", () => {
    assert.deepEqual(centre([[0, 0], [4, 0], [4, 2], [0, 2]]), { x: 2, y: 1 });
  });
});

describe("editing", () => {
  it("moves a point to the centimetre and keeps its height", () => {
    assert.deepEqual(shifted([1.2, 3.0, 2.0], 0.234, -0.1), [1.43, 2.9, 2.0]);
    assert.deepEqual(shifted([1, 1], 0.004, 0.006), [1, 1.01]);
  });
  it("knows which room a point is in", () => {
    const l = [[0, 0], [4, 0], [4, 2], [2, 2], [2, 4], [0, 4]];
    assert.ok(inside(1, 3, l));
    assert.ok(!inside(3, 3, l));
    assert.equal(roomAt(floor, 2, 2), "living");
    assert.equal(roomAt(floor, 9, 9), undefined);
    assert.equal(roomAt(undefined, 0, 0), undefined);
  });
  it("makes an ID from a name", () => {
    assert.equal(idFrom("Floor lamp"), "floor_lamp");
    assert.equal(idFrom("  Café  n°2! "), "cafe_n_2");
    assert.equal(idFrom("???"), "");
  });
});

describe("drawing rooms", () => {
  const corners = [[0, 0], [4, 0], [4, 3]];
  it("lands a tap on a corner that is already there", () => {
    assert.deepEqual(snapCorner({ x: 3.93, y: 0.08 }, [1, 1], corners, 0.15), [4, 0]);
  });
  it("picks the nearest of two corners in reach", () => {
    assert.deepEqual(snapCorner({ x: 4.05, y: 2.9 }, undefined, [[4, 3], [4.1, 2.9]], 0.3), [4.1, 2.9]);
  });
  it("squares a wall that is nearly level or nearly upright", () => {
    assert.deepEqual(snapCorner({ x: 7.012, y: 2.06 }, [5, 2], [], 0.1), [7.01, 2]);
    assert.deepEqual(snapCorner({ x: 5.07, y: 6.004 }, [5, 2], [], 0.1), [5, 6]);
  });
  it("leaves a slanted wall alone, to the centimetre", () => {
    assert.deepEqual(snapCorner({ x: 6.337, y: 3.501 }, [5, 2], [], 0.1), [6.34, 3.5]);
    assert.deepEqual(snapCorner({ x: 1.234, y: 5.678 }, undefined, [], 0.1), [1.23, 5.68]);
  });
});

describe("the scale of a plan image", () => {
  it("comes from one known length, and the first point stays put", () => {
    // Drawn 2 m apart, really 5 m: everything grows 2.5 times about (1, 1).
    const placed = rescaled({ x: 0, y: 0, metres_per_pixel: 0.01 }, [1, 1], [3, 1], 5);
    close(placed.metres_per_pixel, 0.025);
    close(placed.x, -1.5);
    close(placed.y, -1.5);
    // The first point is over the same pixel as before.
    close((1 - placed.x) / placed.metres_per_pixel, (1 - 0) / 0.01);
  });
  it("ignores a length that makes no sense", () => {
    const before = { x: 2, y: 3, metres_per_pixel: 0.02 };
    assert.deepEqual(rescaled(before, [1, 1], [1, 1], 5), before);
    assert.deepEqual(rescaled(before, [1, 1], [2, 1], 0), before);
  });
  it("makes room on the plan for the picture", () => {
    const b = floorBounds(floor, [], [[-3, -2], [9, 7]]);
    close(b.x, -3.7);
    close(b.y + b.h, 7.7);
  });
});

describe("rooms that are not rectangles", () => {
  // An L: a wide top, and a leg going down on the right.
  const ell = [[0, 0], [8, 0], [8, 6], [6, 6], [6, 2], [0, 2]];
  // A U, open at the top: two arms with nothing between them.
  const you = [[0, 0], [2, 0], [2, 3], [6, 3], [6, 0], [8, 0], [8, 5], [0, 5]];

  it("knows what is inside an L", () => {
    assert.equal(inside(7, 5, ell), true);
    assert.equal(inside(3, 1, ell), true);
    // Inside the rectangle around it, but not in the room.
    assert.equal(inside(3, 4, ell), false);
  });
  it("writes the name inside the room", () => {
    const at = namePoint(you, 0.3);
    // The middle of the corners, x = 4, is in the gap of the U.
    assert.equal(inside(4, 0.3, you), false);
    assert.equal(inside(at.x, at.y, you), true);
    close(at.y, 0.3);
    const wide = namePoint(ell, 0.3);
    close(wide.x, 4);
  });
  it("keeps the name in a room shorter than the drop", () => {
    const at = namePoint([[0, 0], [4, 0], [4, 0.2], [0, 0.2]], 0.3);
    close(at.y, 0.1);
    close(at.x, 2);
  });
  it("copes with a slanted wall", () => {
    const at = namePoint([[0, 0], [4, 0], [2, 4]], 1);
    close(at.x, 2);
    assert.equal(inside(at.x, at.y, [[0, 0], [4, 0], [2, 4]]), true);
  });
  it("adds a corner in the middle of a wall", () => {
    const square = [[0, 0], [4, 0], [4, 3], [0, 3]];
    assert.deepEqual(withCorner(square, 1), [[0, 0], [4, 0], [4, 1.5], [4, 3], [0, 3]]);
    // The last wall runs back to the first corner.
    assert.deepEqual(withCorner(square, 3), [[0, 0], [4, 0], [4, 3], [0, 3], [0, 1.5]]);
    assert.equal(square.length, 4);
  });
  it("takes a corner away, but never the third", () => {
    assert.deepEqual(withoutCorner(ell, 3), [[0, 0], [8, 0], [8, 6], [6, 2], [0, 2]]);
    const triangle = [[0, 0], [4, 0], [2, 4]];
    assert.deepEqual(withoutCorner(triangle, 0), triangle);
  });
});
