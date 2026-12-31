/**
 * Eastern Front airfield objects: spawn, sprites, and collision.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

import * as log from "../code/engine/log.js";
import * as math_2d from "../code/engine/math_2d.js";
import { OBJECT_REGISTRY } from "../code/engine/object_registry.js";
import * as world_builder from "../code/engine/world_builder.js";
import { World } from "../code/engine/world.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

const ENTERABLE = [
    "field_hangar_wooden",
    "tent_hangar",
    "hangar_camo",
    "wooden_barracks_hut",
    "flight_control_hut",
    "control_building_brick",
    "turf_dugout",
];

const STATIC_WITH_IMAGE = [
    "revetment_fighter",
    "revetment_twin",
    "camo_net",
    "landing_t",
    "windsock",
    "flak_pit_light",
    "flak_pit_heavy",
    "fuel_drum_dump",
    "bomb_crate_dump",
    "slit_trench",
    "barbed_wire_fence",
    "soviet_log_shelter",
    "airfield_grass",
    "airfield_worn_track",
    "airfield_gravel",
];

after(() => {
    fs.rmSync(log.log_folder, { recursive: true, force: true });
});

function png_info(file_path: string): { w: number, h: number, color: number } {
    const buf = fs.readFileSync(file_path);
    assert.equal(buf[0], 137);
    assert.equal(buf.toString("ascii", 1, 4), "PNG");
    return {
        w: buf.readUInt32BE(16),
        h: buf.readUInt32BE(20),
        color: buf[25],
    };
}

test("airfield buildings instantiate with outside/inside sprites and wall circles", () => {
    const world = new World();
    for (let i = 0; i < ENTERABLE.length; i++) {
        const identity = ENTERABLE[i];
        assert.equal(typeof OBJECT_REGISTRY[identity], "function");
        const building = world_builder.spawn_object(world, [40, 50], identity, false);
        assert.notEqual(building, null);
        assert.equal(building.is_building, true);
        assert.equal(building.image_list[0], identity + "_outside");
        assert.equal(building.image_list[1], identity + "_inside");
        assert.ok(building.bounding_circles.length >= 4);
        assert.ok(building.collision_radius > 50);

        const outside = path.join(ROOT, "code", "images", identity + "_outside.png");
        const inside = path.join(ROOT, "code", "images", identity + "_inside.png");
        assert.equal(fs.existsSync(outside), true);
        assert.equal(fs.existsSync(inside), true);
        const out_info = png_info(outside);
        const in_info = png_info(inside);
        assert.equal(out_info.color, 6);
        assert.equal(in_info.color, 6);
        assert.equal(out_info.w, in_info.w);
        assert.equal(out_info.h, in_info.h);
    }
});

test("airfield props and ground tiles spawn with valid images", () => {
    const world = new World();
    for (let i = 0; i < STATIC_WITH_IMAGE.length; i++) {
        const identity = STATIC_WITH_IMAGE[i];
        assert.equal(typeof OBJECT_REGISTRY[identity], "function");
        const obj = world_builder.spawn_object(world, [10, 20], identity, false);
        assert.notEqual(obj, null);
        assert.equal(obj.image_list[0], identity);
        const image = path.join(ROOT, "code", "images", identity + ".png");
        assert.equal(fs.existsSync(image), true);
        const info = png_info(image);
        assert.equal(info.color, 6);
        assert.ok(info.w > 8);
        assert.ok(info.h > 8);
    }
});

test("revetments keep the interior and opening walkable", () => {
    const world = new World();
    const fighter = world_builder.spawn_object(world, [0, 0], "revetment_fighter", false);
    fighter.rotation_angle = 0;
    assert.equal(fighter.is_building, false);
    assert.ok(fighter.bounding_circles.length >= 8);
    assert.equal(math_2d.check_collision_bounding_circles([0, 0], fighter), false);
    // Opening is on local +Y, which maps to world +X at rotation 0.
    assert.equal(math_2d.check_collision_bounding_circles([180, 0], fighter), false);
    // Back wall is local -Y, which maps to world -X at rotation 0.
    assert.equal(math_2d.check_collision_bounding_circles([-227, 0], fighter), true);

    const twin = world_builder.spawn_object(world, [2000, 0], "revetment_twin", false);
    twin.rotation_angle = 0;
    assert.equal(math_2d.check_collision_bounding_circles([2000, 0], twin), false);
    assert.ok(twin.bounding_circles.length >= 8);
});

test("camo net, landing T, and ground tiles have no collision", () => {
    const world = new World();
    const net = world_builder.spawn_object(world, [0, 0], "camo_net", false);
    assert.equal(net.collision, false);
    assert.equal(net.render_level, 7);
    assert.equal(net.static_render_level, true);

    const landing = world_builder.spawn_object(world, [0, 0], "landing_t", false);
    assert.equal(landing.collision, false);
    assert.equal(landing.is_ground_texture, true);

    for (const identity of ["airfield_grass", "airfield_worn_track", "airfield_gravel"]) {
        const tile = world_builder.spawn_object(world, [0, 0], identity, false);
        assert.equal(tile.collision, false);
        assert.equal(tile.is_ground_texture, true);
        const info = png_info(path.join(ROOT, "code", "images", identity + ".png"));
        assert.equal(info.w, 80);
        assert.equal(info.h, 80);
    }
});

test("windsock collides at the mast and hangar_camo matches hangar collision", () => {
    const world = new World();
    const sock = world_builder.spawn_object(world, [0, 0], "windsock", false);
    sock.rotation_angle = 0;
    assert.equal(sock.collision, true);
    assert.ok(sock.bounding_circles.length >= 1);

    const hangar = world_builder.spawn_object(world, [0, 0], "hangar", false);
    const camo = world_builder.spawn_object(world, [0, 0], "hangar_camo", false);
    assert.equal(camo.collision_radius, hangar.collision_radius);
    assert.equal(camo.bounding_circles.length, hangar.bounding_circles.length);
    const hangar_png = png_info(path.join(ROOT, "code", "images", "hangar_outside.png"));
    const camo_png = png_info(path.join(ROOT, "code", "images", "hangar_camo_outside.png"));
    assert.equal(camo_png.w, hangar_png.w);
    assert.equal(camo_png.h, hangar_png.h);
});

test("flak pits and dumps have wall collision with an open interior or bank", () => {
    const world = new World();
    const light = world_builder.spawn_object(world, [0, 0], "flak_pit_light", false);
    light.rotation_angle = 0;
    assert.ok(light.bounding_circles.length >= 8);
    assert.equal(math_2d.check_collision_bounding_circles([0, 0], light), false);

    const heavy = world_builder.spawn_object(world, [0, 0], "flak_pit_heavy", false);
    heavy.rotation_angle = 0;
    assert.ok(heavy.bounding_circles.length >= 8);
    assert.equal(math_2d.check_collision_bounding_circles([0, 0], heavy), false);

    const fuel = world_builder.spawn_object(world, [0, 0], "fuel_drum_dump", false);
    fuel.rotation_angle = 0;
    assert.ok(fuel.bounding_circles.length >= 8);
    assert.equal(math_2d.check_collision_bounding_circles([0, 0], fuel), false);

    const wire = world_builder.spawn_object(world, [0, 0], "barbed_wire_fence", false);
    assert.equal(wire.collision, true);
    assert.ok(wire.bounding_circles.length >= 3);
});
