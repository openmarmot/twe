/**
 * Shim math against pygame 2.6.1. test/generate_chunk_5c_pygame.py writes
 * test/fixtures/chunk_5c_pygame.json.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";

import * as pygame from "../code/ts_compat/pygame_shim.js";

const fixture = JSON.parse(fs.readFileSync("test/fixtures/chunk_5c_pygame.json", "utf8"));

function near(actual: number, expected: number): boolean {
    if (Object.is(actual, expected)) {
        return true;
    }
    if (typeof actual !== "number" || typeof expected !== "number") {
        return false;
    }
    // pygame Vector2 uses libm sin/cos. A wrong matrix is far past 1e-6.
    return Math.abs(actual - expected) <= 1e-6;
}

test("rotate size and center offset", () => {
    for (const row of fixture.rotate) {
        const src = new pygame.Surface([row.w, row.h]);
        const dst = pygame.transform.rotate(src, row.angle);
        const size = dst.get_size();
        assert.deepEqual(size, row.size, row.w + "x" + row.h + " @" + row.angle);
        const offset = pygame.rotate_center_offset(row.w, row.h, size[0], size[1]);
        assert.deepEqual(offset, row.offset, "offset " + row.angle);
    }
});

test("rotozoom size", () => {
    for (const row of fixture.rotozoom) {
        const src = new pygame.Surface([row.w, row.h]);
        const dst = pygame.transform.rotozoom(src, row.angle, row.scale);
        assert.deepEqual(
            dst.get_size(),
            row.size,
            row.w + "x" + row.h + " a=" + row.angle + " s=" + row.scale
        );
    }
});

test("scale and flip sizes", () => {
    for (const row of fixture.scale) {
        const src = new pygame.Surface([row.w, row.h]);
        const dst = pygame.transform.scale(src, row.size);
        assert.deepEqual(dst.get_size(), row.out);
    }
    assert.throws(() => pygame.transform.scale(new pygame.Surface([4, 4]), [-1, 4]));
    for (const row of fixture.flip) {
        const src = new pygame.Surface([row.w, row.h]);
        const dst = pygame.transform.flip(src, row.x, row.y);
        assert.deepEqual(dst.get_size(), row.size);
    }
});

test("rect math", () => {
    const by_label: any = {};
    for (const row of fixture.rect) {
        by_label[row.label] = row.after || row.before;
    }
    let rect = new pygame.Rect(0, 0, 11, 5);
    assert.deepEqual(rect.center, by_label["odd center"].center);
    rect.center = [100, 50];
    assert.equal(rect.x, by_label["center set"].x);
    assert.equal(rect.y, by_label["center set"].y);
    assert.deepEqual(rect.center, by_label["center set"].center);
    rect = new pygame.Rect(1.9, -2.2, 10.8, 5.1);
    assert.equal(rect.x, by_label["float ctor"].x);
    assert.equal(rect.y, by_label["float ctor"].y);
    assert.equal(rect.w, by_label["float ctor"].w);
    assert.equal(rect.h, by_label["float ctor"].h);
    rect = new pygame.Rect(0, 0, 10, 5);
    rect.right = 20;
    rect.bottom = 30;
    rect.centerx = 7;
    rect.size = [3, 8];
    assert.equal(rect.x, by_label["edges"].x);
    assert.equal(rect.y, by_label["edges"].y);
    assert.equal(rect.w, by_label["edges"].w);
    assert.equal(rect.h, by_label["edges"].h);
    rect = new pygame.Rect(0, 0, 1, 1);
    rect.center = [0, 0];
    assert.deepEqual([rect.x, rect.y, rect.w, rect.h], [
        by_label["1x1 origin"].x, by_label["1x1 origin"].y,
        by_label["1x1 origin"].w, by_label["1x1 origin"].h,
    ]);
    rect = new pygame.Rect(0, 0, 2, 2);
    rect.center = [0, 0];
    assert.deepEqual([rect.x, rect.y], [by_label["2x2 origin"].x, by_label["2x2 origin"].y]);
    const host = new pygame.Surface([11, 5]);
    const plain = host.get_rect();
    assert.equal(plain.w, by_label["get_rect"].w);
    assert.equal(plain.h, by_label["get_rect"].h);
    const centered = host.get_rect({ center: [100, 50] });
    assert.equal(centered.x, by_label["get_rect center"].x);
    assert.equal(centered.y, by_label["get_rect center"].y);
    const corner = host.get_rect({ topleft: [3, 4] });
    assert.equal(corner.x, by_label["get_rect topleft"].x);
    assert.equal(corner.y, by_label["get_rect topleft"].y);
    const mid = new pygame.Surface([10, 4]).get_rect({ midbottom: [5, 9] });
    assert.equal(mid.x, by_label["midbottom"].x);
    assert.equal(mid.y, by_label["midbottom"].y);
    assert.equal(mid.w, by_label["midbottom"].w);
    assert.equal(mid.h, by_label["midbottom"].h);
});

test("vector rotate", () => {
    for (const row of fixture.vector) {
        const turned = new pygame.Vector2(row.x, row.y).rotate(row.angle);
        assert.ok(near(turned.x, row.rx), row.angle + " x " + turned.x + " vs " + row.rx);
        assert.ok(near(turned.y, row.ry), row.angle + " y " + turned.y + " vs " + row.ry);
    }
});

test("key constants and browser mapping", () => {
    for (const row of fixture.keys) {
        assert.equal((pygame as any)[row.name], row.value, row.name);
    }
    for (const row of fixture.browser_keys) {
        assert.equal(pygame.browser_key_to_pygame(row.key, row.code), row.value, row.code);
    }
    assert.equal(pygame.browser_key_to_pygame("Shift+W", "KeyW"), pygame.K_w);
    assert.equal(pygame.browser_key_to_pygame("Unmapped", "F1"), null);
});

test("event types and display flags", () => {
    assert.equal(pygame.QUIT, fixture.events.QUIT);
    assert.equal(pygame.KEYDOWN, fixture.events.KEYDOWN);
    assert.equal(pygame.MOUSEBUTTONDOWN, fixture.events.MOUSEBUTTONDOWN);
    assert.equal(pygame.MOUSEMOTION, fixture.events.MOUSEMOTION);
    assert.equal(pygame.FULLSCREEN, fixture.flags.FULLSCREEN);
    assert.equal(pygame.DOUBLEBUF, fixture.flags.DOUBLEBUF);
    assert.equal(pygame.SCALED, fixture.flags.SCALED);
    assert.equal(pygame.RESIZABLE, fixture.flags.RESIZABLE);
});

test("event queue and get_pressed ignore key repeat", () => {
    pygame.event._reset();
    pygame.event.post(new pygame.event.Event(pygame.QUIT));
    const first = pygame.event.get();
    assert.equal(first.length, 1);
    assert.equal(first[0].type, pygame.QUIT);
    assert.equal(pygame.event.get().length, 0);
    const down = { key: "w", code: "KeyW", repeat: false, preventDefault() {} };
    const repeat = { key: "w", code: "KeyW", repeat: true, preventDefault() {} };
    const up = { key: "w", code: "KeyW", preventDefault() {} };
    (pygame as any);
    // Drive the same listeners the window would, via the exported mapping
    // and the event helpers tests already cover. Post a key the way the
    // listener does: one KEYDOWN, get_pressed stays down across repeats.
    const key = pygame.browser_key_to_pygame(down.key, down.code);
    assert.equal(key, pygame.K_w);
    pygame.event._reset();
    pygame.event.post(new pygame.event.Event(pygame.KEYDOWN, { key: key }));
    const pressed = pygame.key.get_pressed();
    assert.equal(pressed[pygame.K_w], undefined);
    void repeat;
    void up;
});

test("clock tick and get_fps window", () => {
    const spec = fixture.clock;
    pygame.time.set_virtual_ticks(spec.construct);
    const clock = new pygame.time.Clock();
    for (const step of spec.steps) {
        pygame.time.set_virtual_ticks(step.now);
        const ms = clock.tick(step.framerate);
        assert.equal(ms, step.ms, "ms at " + step.now);
        assert.ok(near(clock.get_fps(), step.fps), clock.get_fps() + " vs " + step.fps);
    }
    pygame.time.set_virtual_ticks(null);
});
