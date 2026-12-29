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
    is_tactical_click_target,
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

function mount_on(human: any, vehicle: any): any {
    human.ai = {
        memory: {
            current_task: "task_vehicle_crew",
            task_vehicle_crew: {
                vehicle_role: { vehicle: vehicle },
            },
        },
        in_vehicle(): boolean {
            return true;
        },
    };
    return human;
}

function alpha_sprite(
    width: number,
    height: number,
    is_opaque: (x: number, y: number) => boolean
): any {
    return {
        width: width,
        height: height,
        get_size(): number[] {
            return [width, height];
        },
        _ctx: {
            getImageData(x: number, y: number, w: number, h: number): any {
                const data = new Uint8ClampedArray(w * h * 4);
                for (let row = 0; row < h; row++) {
                    for (let col = 0; col < w; col++) {
                        const px = x + col;
                        const py = y + row;
                        const i = (row * w + col) * 4;
                        const opaque = (
                            px >= 0
                            && py >= 0
                            && px < width
                            && py < height
                            && is_opaque(px, py)
                        );
                        data[i] = opaque ? 40 : 0;
                        data[i + 1] = opaque ? 40 : 0;
                        data[i + 2] = opaque ? 40 : 0;
                        data[i + 3] = opaque ? 255 : 0;
                    }
                }
                return { data: data };
            },
        },
    };
}

function with_alpha_image(obj: any, image: any): any {
    obj.image = image;
    obj.image_size = image.get_size();
    obj.image_center = [image.width * 0.5, image.height * 0.5];
    obj.image_blit_offset = [obj.image_center[0], obj.image_center[1]];
    return obj;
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

test("click on mounted crew of an open truck selects the truck", () => {
    const scale = 1;
    const truck = sprite_object({
        name: "zis_5",
        screen_coords: [400, 300],
        source_size: [160, 80],
        opaque_bounds: [20, 15, 120, 50],
        scale: scale,
        render_level: 3,
        is_vehicle: true,
        collision_radius: 70,
    });
    const driver = mount_on(soldier_at([400, 300], scale), truck);
    const passenger = mount_on(soldier_at([418, 300], scale), truck);
    assert.equal(
        pick_clicked_object([truck, driver, passenger], [400, 300], lookup(scale)),
        truck
    );
    assert.equal(
        pick_clicked_object([truck, driver, passenger], [418, 300], lookup(scale)),
        truck
    );
});

test("click on mounted crew of a towed gun selects the gun", () => {
    const scale = 1;
    const pak = sprite_object({
        name: "pak40",
        screen_coords: [300, 300],
        source_size: [90, 70],
        opaque_bounds: [20, 18, 50, 34],
        scale: scale,
        render_level: 3,
        is_vehicle: true,
        collision_radius: 50,
    });
    const gunner = mount_on(soldier_at([307, 291], scale), pak);
    assert.equal(
        pick_clicked_object([pak, gunner], [307, 291], lookup(scale)),
        pak
    );
});

test("independent soldier standing on a vehicle stays selectable", () => {
    const scale = 1;
    const vehicle = panzer_at([400, 300], scale);
    const soldier = soldier_at([400, 300], scale);
    assert.equal(
        pick_clicked_object([vehicle, soldier], [400, 300], lookup(scale)),
        soldier
    );
});

test("click on a turret barrel outside the hull selects the parent vehicle", () => {
    const scale = 1;
    const vehicle = panzer_at([400, 300], scale);
    const barrel = sprite_object({
        name: "pak_barrel",
        screen_coords: [400, 230],
        source_size: [40, 80],
        opaque_bounds: [16, 4, 8, 72],
        scale: scale,
        render_level: 4,
        collision_radius: 8,
    });
    barrel.is_turret = true;
    barrel.no_save = true;
    barrel.ai = { vehicle: vehicle };
    assert.equal(is_tactical_click_target(barrel, { ai: { large_pickup: null } }), true);
    assert.equal(
        pick_clicked_object([vehicle, barrel], [400, 230], lookup(scale)),
        vehicle
    );
});

test("click on a helicopter rotor selects the parent vehicle", () => {
    const scale = 1;
    const heli = sprite_object({
        name: "fa_223",
        screen_coords: [400, 300],
        source_size: [120, 80],
        opaque_bounds: [30, 20, 60, 40],
        scale: scale,
        render_level: 3,
        is_vehicle: true,
        collision_radius: 80,
    });
    const rotor = sprite_object({
        name: "fa_223_rotor",
        screen_coords: [400, 300],
        source_size: [200, 40],
        opaque_bounds: [10, 12, 180, 16],
        scale: scale,
        render_level: 4,
        collision_radius: 20,
    });
    rotor.is_rotor = true;
    rotor.ai = { vehicle: heli };
    assert.equal(
        pick_clicked_object([heli, rotor], [400, 300], lookup(scale)),
        heli
    );
});

test("hit marker and map pointer over a vehicle do not steal the click", () => {
    const scale = 1;
    const vehicle = panzer_at([400, 300], scale);
    const marker = sprite_object({
        name: "hit_marker",
        screen_coords: [400, 300],
        source_size: [24, 24],
        opaque_bounds: [4, 4, 16, 16],
        scale: scale,
        render_level: 6,
        collision_radius: 5,
    });
    marker.is_hit_marker = true;
    const pointer = sprite_object({
        name: "map_pointer",
        screen_coords: [400, 300],
        source_size: [20, 28],
        opaque_bounds: [4, 2, 12, 24],
        scale: scale,
        render_level: 4,
        collision_radius: 5,
    });
    pointer.is_map_pointer = true;
    assert.equal(
        pick_clicked_object(
            [vehicle, pointer, marker],
            [400, 300],
            lookup(scale)
        ),
        vehicle
    );
});

test("overlays remain selectable on empty ground", () => {
    const scale = 1;
    const marker = sprite_object({
        name: "hit_marker",
        screen_coords: [120, 120],
        source_size: [24, 24],
        opaque_bounds: [4, 4, 16, 16],
        scale: scale,
        render_level: 6,
        collision_radius: 5,
    });
    marker.is_hit_marker = true;
    assert.equal(
        pick_clicked_object([marker], [120, 120], lookup(scale)),
        marker
    );
});

test("zoomed-out vehicle halo selects a near miss on the hull", () => {
    const scale = 0.1;
    const vehicle = panzer_at([400, 300], scale);
    // Hull half-width is 5px. The modest halo covers a 3px miss.
    assert.equal(
        pick_clicked_object([vehicle], [408, 300], lookup(scale)),
        vehicle
    );
});

test("halo fallback prefers the nearest candidate", () => {
    const scale = 1;
    const rifle = rifle_at([200, 200], scale);
    const soldier = soldier_at([231, 200], scale);
    // Rifle opaque right edge is 12px from center. Click 2px past that.
    // Soldier body is about 7px from the same click.
    const picked = pick_clicked_object(
        [rifle, soldier],
        [214, 200],
        lookup(scale)
    );
    assert.equal(picked, rifle);
});

test("browser alpha path ignores transparent padding and hits opaque hull", () => {
    const scale = 1;
    const vehicle = panzer_at([400, 300], scale);
    with_alpha_image(
        vehicle,
        alpha_sprite(180, 180, (x, y) => (
            x >= 40 && x < 140 && y >= 55 && y < 125
        ))
    );
    assert.equal(
        pick_clicked_object([vehicle], [400, 300], lookup(scale)),
        vehicle
    );
    assert.equal(
        pick_clicked_object([vehicle], [400, 220], lookup(scale)),
        null
    );
});

test("browser alpha path still remaps mounted crew to the vehicle", () => {
    const scale = 1;
    const truck = sprite_object({
        name: "zis_5",
        screen_coords: [400, 300],
        source_size: [160, 80],
        opaque_bounds: [20, 15, 120, 50],
        scale: scale,
        render_level: 3,
        is_vehicle: true,
        collision_radius: 70,
    });
    with_alpha_image(
        truck,
        alpha_sprite(160, 80, (x, y) => (
            x >= 20 && x < 140 && y >= 15 && y < 65
        ))
    );
    const driver = mount_on(soldier_at([400, 300], scale), truck);
    with_alpha_image(
        driver,
        alpha_sprite(40, 40, (x, y) => (
            x >= 10 && x < 30 && y >= 8 && y < 32
        ))
    );
    assert.equal(
        pick_clicked_object([truck, driver], [400, 300], lookup(scale)),
        truck
    );
});

test("engine click includes no_save turrets and opens the parent vehicle", () => {
    const engine: any = Object.create(Graphics_2D_Pygame.prototype);
    engine.mode = 1;
    engine.images = {};
    engine.opaque_bounds_cache = new Map();
    const vehicle = panzer_at([400, 300], 1);
    const barrel = sprite_object({
        name: "barrel",
        screen_coords: [400, 230],
        source_size: [40, 80],
        opaque_bounds: [16, 4, 8, 72],
        scale: 1,
        render_level: 4,
        collision_radius: 8,
    });
    barrel.is_turret = true;
    barrel.no_save = true;
    barrel.ai = { vehicle: vehicle };
    engine.renderlists = [
        [],
        [],
        [],
        [vehicle],
        [barrel],
        [],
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
    engine.select_closest_object_with_mouse([400, 230]);
    assert.equal(activated, vehicle);
});

test("strategic map click still picks the nearest square", () => {
    const west = { name: "west", screen_coords: [100, 100], image_size: [40, 40] };
    const east = { name: "east", screen_coords: [160, 100], image_size: [40, 40] };
    assert.equal(pick_strategic_map_square([west, east], [104, 98]), west);
    assert.equal(pick_strategic_map_square([west, east], [400, 400]), null);
});
