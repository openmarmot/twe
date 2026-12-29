/**
 * Click selection should follow the visible sprite and draw order.
 * A vehicle near a soldier must not steal the click, and a dropped
 * weapon under a vehicle must not steal it either.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import { after, test } from "node:test";

import { Graphics_2D_Pygame } from "../code/engine/graphics_2d_pygame.js";
import * as log from "../code/engine/log.js";
import {
    pick_clicked_object,
    pick_strategic_map_square,
    SMALL_UNIT_FORGIVE_PX,
} from "../code/engine/mouse_selection.js";

after(() => {
    fs.rmSync(log.log_folder, { recursive: true, force: true });
});

function lookup(scale: number): { scale: number } {
    return { scale: scale };
}

function sprite_object(options: any): any {
    const source_size = options.source_size;
    const scale = options.scale;
    return {
        name: options.name,
        screen_coords: options.screen_coords,
        rotation_angle: options.rotation_angle || 0,
        scale_modifier: 0,
        image_rotation_offset: [0, 0],
        source_size: source_size,
        opaque_bounds: options.opaque_bounds,
        image_size: [
            source_size[0] * scale,
            source_size[1] * scale,
        ],
        render_level: options.render_level,
        is_human: !!options.is_human,
        is_vehicle: !!options.is_vehicle,
        is_gun: !!options.is_gun,
        collision_radius: options.collision_radius || 5,
    };
}

function panzer_at(screen_coords: number[], scale: number, rotation: number = 0): any {
    // 180x180 chassis with a hull that does not fill the transparent padding.
    return sprite_object({
        name: "panzer",
        screen_coords: screen_coords,
        source_size: [180, 180],
        opaque_bounds: [40, 55, 100, 70],
        scale: scale,
        rotation_angle: rotation,
        render_level: 3,
        is_vehicle: true,
        collision_radius: 100,
    });
}

function soldier_at(screen_coords: number[], scale: number): any {
    return sprite_object({
        name: "soldier",
        screen_coords: screen_coords,
        source_size: [40, 40],
        opaque_bounds: [10, 8, 20, 24],
        scale: scale,
        render_level: 5,
        is_human: true,
        collision_radius: 15,
    });
}

function rifle_at(screen_coords: number[], scale: number): any {
    return sprite_object({
        name: "rifle",
        screen_coords: screen_coords,
        source_size: [40, 40],
        opaque_bounds: [8, 16, 24, 8],
        scale: scale,
        render_level: 2,
        is_gun: true,
        collision_radius: 5,
    });
}

test("soldier beside a vehicle inside the old 75px vehicle grab selects the soldier", () => {
    const scale = 1;
    const vehicle = panzer_at([400, 300], scale);
    const soldier = soldier_at([460, 300], scale);
    // Click on the soldier. Distance to vehicle center is 60px, inside the
    // old 75px vehicle-first radius, and inside the vehicle collision_radius.
    const picked = pick_clicked_object(
        [vehicle, soldier],
        [460, 300],
        lookup(scale)
    );
    assert.equal(picked, soldier);
});

test("click on the vehicle hull selects the vehicle", () => {
    const scale = 1;
    const vehicle = panzer_at([400, 300], scale);
    const soldier = soldier_at([460, 300], scale);
    const picked = pick_clicked_object(
        [vehicle, soldier],
        [400, 300],
        lookup(scale)
    );
    assert.equal(picked, vehicle);
});

test("click on transparent vehicle padding beside the hull does not select the vehicle", () => {
    const scale = 1;
    const vehicle = panzer_at([400, 300], scale);
    // Full sprite is 180px, so (400, 220) is inside the sprite square
    // (90px above center) but outside the opaque hull (bounds y starts at 55,
    // center is 90, so hull top is 35px above center).
    const picked = pick_clicked_object(
        [vehicle],
        [400, 220],
        lookup(scale)
    );
    assert.equal(picked, null);
});

test("vehicle covering a dropped weapon keeps the click on the vehicle", () => {
    const scale = 1;
    const rifle = rifle_at([400, 300], scale);
    const vehicle = panzer_at([400, 300], scale);
    const picked = pick_clicked_object(
        [rifle, vehicle],
        [400, 300],
        lookup(scale)
    );
    assert.equal(picked, vehicle);
});

test("soldier standing on a dropped weapon selects the soldier", () => {
    const scale = 1;
    const rifle = rifle_at([200, 200], scale);
    const soldier = soldier_at([200, 200], scale);
    const picked = pick_clicked_object(
        [rifle, soldier],
        [200, 200],
        lookup(scale)
    );
    assert.equal(picked, soldier);
});

test("overlapping soldiers prefer the one drawn on top", () => {
    const scale = 1;
    const lower = soldier_at([200, 200], scale);
    lower.name = "lower";
    const upper = soldier_at([204, 200], scale);
    upper.name = "upper";
    const picked = pick_clicked_object(
        [lower, upper],
        [202, 200],
        lookup(scale)
    );
    assert.equal(picked, upper);
});

test("small-unit forgiveness does not override a vehicle hull under the cursor", () => {
    const scale = 1;
    const vehicle = panzer_at([400, 300], scale);
    // Soldier just outside the hull, close enough that forgiveness would
    // reach a click on the hull edge if pass 2 ran.
    const soldier = soldier_at([400, 348], scale);
    const picked = pick_clicked_object(
        [vehicle, soldier],
        [400, 332],
        lookup(scale)
    );
    assert.equal(picked, vehicle);
});

test("infantry remains clickable with a small halo when nothing visible is under the cursor", () => {
    const scale = 1;
    const soldier = soldier_at([200, 200], scale);
    // Opaque soldier body extends about 12px right of center. Click just
    // outside that body, within the forgiveness halo.
    const click = [200 + 10 + SMALL_UNIT_FORGIVE_PX - 1, 200];
    const picked = pick_clicked_object(
        [soldier],
        click,
        lookup(scale)
    );
    assert.equal(picked, soldier);
});

test("selection follows zoom: soldier beside a vehicle at 2.5x and 0.5x", () => {
    for (const scale of [2.5, 0.5, 0.1]) {
        const vehicle = panzer_at([400, 300], scale);
        const soldier_x = 400 + 60 * scale;
        const soldier = soldier_at([soldier_x, 300], scale);
        const on_soldier = pick_clicked_object(
            [vehicle, soldier],
            [soldier_x, 300],
            lookup(scale)
        );
        assert.equal(on_soldier, soldier, "soldier at scale " + scale);
        const on_vehicle = pick_clicked_object(
            [vehicle, soldier],
            [400, 300],
            lookup(scale)
        );
        assert.equal(on_vehicle, vehicle, "vehicle at scale " + scale);
    }
});

test("rotated vehicle hull still selects the vehicle", () => {
    const scale = 1;
    const vehicle = panzer_at([400, 300], scale, 90);
    // Opaque hull is 100x70, centered near the sprite center. After 90 deg
    // the long axis runs vertically. A point 30px above center should still
    // be on the hull; a point 80px above center is padding / outside.
    const on_hull = pick_clicked_object(
        [vehicle],
        [400, 270],
        lookup(scale)
    );
    assert.equal(on_hull, vehicle);
    const on_padding = pick_clicked_object(
        [vehicle],
        [400, 210],
        lookup(scale)
    );
    assert.equal(on_padding, null);
});

test("engine click uses render lists and opens the menu on the picked object", () => {
    const engine: any = Object.create(Graphics_2D_Pygame.prototype);
    engine.mode = 1;
    engine.images = {};
    engine.opaque_bounds_cache = new Map();
    const vehicle = panzer_at([400, 300], 1);
    const soldier = soldier_at([460, 300], 1);
    const rifle = rifle_at([400, 300], 1);
    engine.renderlists = [
        [],
        [],
        [rifle],
        [vehicle],
        [],
        [soldier],
    ];
    let activated = null;
    engine.world = {
        scale: 1,
        player: { ai: { large_pickup: null } },
        world_menu: {
            activate_menu(obj: any): void {
                activated = obj;
            },
        },
    };

    engine.select_closest_object_with_mouse([460, 300]);
    assert.equal(activated, soldier);

    engine.select_closest_object_with_mouse([400, 300]);
    assert.equal(activated, vehicle);
});

test("zoomed-out vehicle does not keep a large empty-ground halo", () => {
    const scale = 0.1;
    const vehicle = panzer_at([400, 300], scale);
    // Hull half-width is about 5px at this zoom. A click 20px away is
    // outside the old 75px grab only after zoom, and must miss the vehicle.
    const picked = pick_clicked_object(
        [vehicle],
        [420, 300],
        lookup(scale)
    );
    assert.equal(picked, null);
});

test("strategic map click still picks the nearest square", () => {
    const west = { name: "west", screen_coords: [100, 100], image_size: [40, 40] };
    const east = { name: "east", screen_coords: [160, 100], image_size: [40, 40] };
    assert.equal(pick_strategic_map_square([west, east], [104, 98]), west);
    assert.equal(pick_strategic_map_square([west, east], [400, 400]), null);
});
