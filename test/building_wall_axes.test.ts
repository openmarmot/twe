/**
 * Village and industrial buildings store wall circles in engine axes, so
 * collision, projectiles, and LOS follow the outside sprite at every rotation.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

import * as log from "../code/engine/log.js";
import * as math_2d from "../code/engine/math_2d.js";
import { World } from "../code/engine/world.js";
import * as world_builder from "../code/engine/world_builder.js";
import { ImageTool } from "../code/tools/image_tool.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

const BUILDINGS = [
    "barn",
    "factory_hall",
    "freight_depot",
    "grain_mill",
    "hangar",
    "machine_shop",
    "ruined_factory",
    "ruined_house",
    "townhouse_l",
    "village_church",
    "village_house",
    "wooden_cottage",
];

after(() => {
    fs.rmSync(log.log_folder, { recursive: true, force: true });
});

function paeth(a: number, b: number, c: number): number {
    const p = a + b - c;
    const pa = Math.abs(p - a);
    const pb = Math.abs(p - b);
    const pc = Math.abs(p - c);
    if (pa <= pb && pa <= pc) {
        return a;
    }
    if (pb <= pc) {
        return b;
    }
    return c;
}

function decode_png(file_path: string): { w: number, h: number, rgba: Buffer } {
    const buf = fs.readFileSync(file_path);
    let offset = 8;
    const idats: Buffer[] = [];
    let w = 0;
    let h = 0;
    while (offset < buf.length) {
        const len = buf.readUInt32BE(offset);
        const type = buf.toString("ascii", offset + 4, offset + 8);
        if (type === "IHDR") {
            w = buf.readUInt32BE(offset + 8);
            h = buf.readUInt32BE(offset + 12);
            assert.equal(buf[offset + 17], 6);
        } else if (type === "IDAT") {
            idats.push(buf.subarray(offset + 8, offset + 8 + len));
        }
        offset += 12 + len;
    }
    const raw = zlib.inflateSync(Buffer.concat(idats));
    const stride = w * 4;
    const rgba = Buffer.alloc(w * h * 4);
    for (let y = 0; y < h; y++) {
        const filter = raw[y * (stride + 1)];
        const src = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
        for (let i = 0; i < stride; i++) {
            const left = i >= 4 ? rgba[y * stride + i - 4] : 0;
            const up = y > 0 ? rgba[(y - 1) * stride + i] : 0;
            const ul = (y > 0 && i >= 4) ? rgba[(y - 1) * stride + i - 4] : 0;
            let v = src[i];
            if (filter === 1) {
                v = (v + left) & 255;
            } else if (filter === 2) {
                v = (v + up) & 255;
            } else if (filter === 3) {
                v = (v + Math.floor((left + up) / 2)) & 255;
            } else if (filter === 4) {
                v = (v + paeth(left, up, ul)) & 255;
            }
            rgba[y * stride + i] = v;
        }
    }
    return { w, h, rgba };
}

function pixel_alpha(img: { w: number, rgba: Buffer }, px: number, py: number): number {
    const x = Math.max(0, Math.min(img.w - 1, Math.round(px)));
    const y = Math.round(py);
    return img.rgba[(y * img.w + x) * 4 + 3];
}

function first_opaque_from_top(img: { w: number, h: number, rgba: Buffer }, px: number): number {
    for (let y = 0; y < img.h; y++) {
        if (pixel_alpha(img, px, y) > 40) {
            return y;
        }
    }
    return -1;
}

function first_opaque_from_bottom(img: { w: number, h: number, rgba: Buffer }, px: number): number {
    for (let y = img.h - 1; y >= 0; y--) {
        if (pixel_alpha(img, px, y) > 40) {
            return y;
        }
    }
    return -1;
}

function first_opaque_from_left(img: { w: number, h: number, rgba: Buffer }, py: number): number {
    for (let x = 0; x < img.w; x++) {
        if (pixel_alpha(img, x, py) > 40) {
            return x;
        }
    }
    return -1;
}

function first_opaque_from_right(img: { w: number, h: number, rgba: Buffer }, py: number): number {
    for (let x = img.w - 1; x >= 0; x--) {
        if (pixel_alpha(img, x, py) > 40) {
            return x;
        }
    }
    return -1;
}

function sprite_offset(img: { w: number, h: number }, px: number, py: number): number[] {
    return [px + 0.5 - img.w / 2, py + 0.5 - img.h / 2];
}

function collide_sprite_rot(
    obj: any,
    sprite_x: number,
    sprite_y: number,
): boolean {
    const local = [sprite_y, sprite_x];
    const world = math_2d.get_vector_rotation(local, obj.rotation_angle);
    return math_2d.check_collision_bounding_circles(
        [obj.world_coords[0] + world[0], obj.world_coords[1] + world[1]],
        obj,
    );
}

function wall_extent(obj: any): number {
    let max_d = 0;
    for (let i = 0; i < obj.bounding_circles.length; i++) {
        const circle = obj.bounding_circles[i];
        const world = math_2d.calculate_relative_position(
            obj.world_coords,
            obj.rotation_angle,
            circle[0],
        );
        const dx = world[0] - obj.world_coords[0];
        const dy = world[1] - obj.world_coords[1];
        max_d = Math.max(max_d, Math.hypot(dx, dy) + circle[1]);
    }
    return max_d;
}

function world_aabb(obj: any): { w: number, h: number } {
    let minx = Infinity;
    let maxx = -Infinity;
    let miny = Infinity;
    let maxy = -Infinity;
    for (let i = 0; i < obj.bounding_circles.length; i++) {
        const circle = obj.bounding_circles[i];
        const world = math_2d.calculate_relative_position(
            obj.world_coords,
            obj.rotation_angle,
            circle[0],
        );
        minx = Math.min(minx, world[0] - circle[1]);
        maxx = Math.max(maxx, world[0] + circle[1]);
        miny = Math.min(miny, world[1] - circle[1]);
        maxy = Math.max(maxy, world[1] + circle[1]);
    }
    return { w: maxx - minx, h: maxy - miny };
}

type Feature = { sx: number, sy: number, hit: boolean, label: string };

function features_for(identity: string, img: { w: number, h: number, rgba: Buffer }): Feature[] {
    const cx = img.w / 2;
    const cy = img.h / 2;
    const top = first_opaque_from_top(img, cx);
    const bot = first_opaque_from_bottom(img, cx);
    const left = first_opaque_from_left(img, cy);
    const right = first_opaque_from_right(img, cy);
    const features: Feature[] = [];

    function add_px(px: number, py: number, hit: boolean, label: string): void {
        const [sx, sy] = sprite_offset(img, px, py);
        features.push({ sx, sy, hit, label });
    }

    if (identity === "hangar") {
        add_px(cx, top + 4, true, "north wall");
        add_px(cx, bot - 4, true, "south wall");
        add_px(left + 4, cy, true, "west wall");
        add_px(right - 4, cy, true, "east wall");
        add_px(cx, cy, false, "interior");
        return features;
    }
    if (identity === "barn" || identity === "village_house" || identity === "wooden_cottage") {
        add_px(cx, top + 4, true, "north wall");
        add_px(left + 4, cy, true, "west wall");
        add_px(right - 4, cy, true, "east wall");
        add_px(cx - 50, first_opaque_from_bottom(img, cx - 50) - 4, true, "south wall");
        add_px(cx, bot - 4, false, "south door");
        add_px(cx, cy, false, "interior");
        return features;
    }
    if (identity === "factory_hall") {
        add_px(cx, top + 4, true, "north wall");
        add_px(cx, bot - 4, true, "south wall");
        add_px(left + 4, cy, false, "west door");
        add_px(right - 4, cy, false, "east door");
        add_px(left + 4, cy - 50, true, "west wall");
        add_px(cx, cy, false, "interior");
        return features;
    }
    if (identity === "freight_depot") {
        add_px(cx, top + 4, true, "north wall");
        add_px(left + 4, cy, true, "west wall");
        add_px(right - 4, cy, true, "east wall");
        add_px(cx - 150, cy + 100, false, "south door");
        add_px(cx - 90, cy + 100, true, "south pier");
        add_px(cx, cy, false, "interior");
        return features;
    }
    if (identity === "machine_shop") {
        add_px(cx, top + 4, true, "north wall");
        add_px(left + 4, cy, true, "west wall");
        add_px(right - 4, cy, true, "east wall");
        add_px(cx - 69.5, cy + 116, false, "south bay");
        add_px(cx + 35, cy + 116, true, "south pier");
        add_px(cx, cy - 20, false, "interior");
        return features;
    }
    if (identity === "grain_mill") {
        const mill_cx = cx - 72.6;
        add_px(mill_cx, first_opaque_from_top(img, mill_cx) + 4, true, "mill north wall");
        add_px(cx - 44.5, first_opaque_from_bottom(img, cx - 44.5) - 4, false, "mill south door");
        add_px(cx + 141.9, cy - 63.3, false, "north silo interior");
        add_px(cx + 141.9 + 60, cy - 63.3, true, "north silo wall");
        add_px(mill_cx, cy, false, "mill interior");
        return features;
    }
    if (identity === "townhouse_l") {
        add_px(cx, first_opaque_from_top(img, cx) + 4, true, "north wall");
        add_px(first_opaque_from_left(img, cy - 40) + 4, cy - 40, true, "west wall");
        add_px(cx + 80, cy + 80, false, "courtyard");
        add_px(cx - 80, cy - 40, false, "interior");
        return features;
    }
    if (identity === "village_church") {
        add_px(cx + 40, first_opaque_from_top(img, cx + 40) + 4, true, "nave north wall");
        add_px(first_opaque_from_left(img, cy) + 4, cy, true, "tower west wall");
        add_px(cx - 153, first_opaque_from_bottom(img, cx - 153) - 4, false, "tower south door");
        add_px(cx + 40, cy, false, "nave interior");
        add_px(cx - 150, cy, false, "tower interior");
        return features;
    }
    if (identity === "ruined_house") {
        add_px(cx, first_opaque_from_top(img, cx) + 4, true, "north wall");
        add_px(first_opaque_from_left(img, cy) + 4, cy, true, "west wall");
        add_px(cx + 70, cy + 50, false, "south-east gap");
        add_px(cx - 40, cy, false, "interior");
        return features;
    }
    if (identity === "ruined_factory") {
        add_px(first_opaque_from_left(img, cy) + 4, cy, true, "west wall");
        add_px(cx - 40, first_opaque_from_bottom(img, cx - 40) - 4, true, "south wall");
        add_px(cx + 150, cy + 140, false, "south gap");
        add_px(cx, cy, false, "interior");
        return features;
    }
    throw new Error("missing features for " + identity);
}

function place(world: World, coords: number[], identity: string): any {
    const obj = world_builder.spawn_object(world, coords, identity, false);
    world.add_object(obj);
    return obj;
}

function fire_path(world: World, building: any, from: number[], to: number[]): boolean {
    const shot = world_builder.spawn_object(world, [from[0], from[1]], "projectile", false);
    world.add_object(shot);
    const steps = 90;
    for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        shot.world_coords = [
            from[0] + (to[0] - from[0]) * t,
            from[1] + (to[1] - from[1]) * t,
        ];
        world.grid_manager.update_wo_object_square(shot);
        const objects = world.grid_manager.get_projectile_collision_objects(shot);
        const hit = world.check_collision_return_object(shot, [shot], objects, true);
        if (hit === building) {
            return true;
        }
    }
    return false;
}

test("village and industrial wall circles follow the outside sprite", () => {
    const world = new World();
    for (let i = 0; i < BUILDINGS.length; i++) {
        const identity = BUILDINGS[i];
        const img = decode_png(path.join(ROOT, "code", "images", identity + "_outside.png"));
        const obj = world_builder.spawn_object(world, [i * 4000, 0], identity, false);
        obj.rotation_angle = 0;
        math_2d.bake_building_wall_circles(obj);
        assert.ok(obj.bounding_circles.length >= 4, identity);
        assert.ok(
            obj.collision_radius + 0.01 >= wall_extent(obj),
            identity + " collision_radius " + obj.collision_radius + " < wall extent " + wall_extent(obj),
        );
        const aabb = world_aabb(obj);
        assert.ok(
            Math.abs(aabb.w - aabb.h) > 20 || identity === "townhouse_l",
            identity + " wall ring should keep the sprite aspect",
        );
        if (identity === "hangar") {
            assert.ok(aabb.w > 700 && aabb.w < 860, "hangar world width " + aabb.w);
            assert.ok(aabb.h > 430 && aabb.h < 540, "hangar world height " + aabb.h);
        }

        const features = features_for(identity, img);
        for (let f = 0; f < features.length; f++) {
            const feature = features[f];
            if (feature.hit) {
                const px = feature.sx + img.w / 2;
                const py = feature.sy + img.h / 2;
                assert.ok(
                    pixel_alpha(img, px, py) > 40,
                    identity + " " + feature.label + " should sit on an opaque wall pixel",
                );
            }
        }
        for (const ang of [0, 90, 180, 270]) {
            obj.rotation_angle = ang;
            math_2d.bake_building_wall_circles(obj);
            for (let f = 0; f < features.length; f++) {
                const feature = features[f];
                assert.equal(
                    collide_sprite_rot(obj, feature.sx, feature.sy),
                    feature.hit,
                    identity + " " + feature.label + " rot " + ang,
                );
            }
        }
    }
});

test("projectiles pass doorways and hit long walls", () => {
    const world = new World();

    const barn = place(world, [0, 0], "barn");
    barn.rotation_angle = 0;
    math_2d.bake_building_wall_circles(barn);
    assert.equal(fire_path(world, barn, [0, 180], [0, 0]), false, "barn doorway");
    assert.equal(fire_path(world, barn, [0, -180], [0, -40]), true, "barn north wall");

    const hall = place(world, [2000, 0], "factory_hall");
    hall.rotation_angle = 0;
    math_2d.bake_building_wall_circles(hall);
    assert.equal(fire_path(world, hall, [1640, 0], [2000, 0]), false, "factory_hall west door");
    assert.equal(fire_path(world, hall, [2000, -240], [2000, -80]), true, "factory_hall north wall");

    const hangar = place(world, [5000, 0], "hangar");
    hangar.rotation_angle = 0;
    math_2d.bake_building_wall_circles(hangar);
    // Hangar walls are closed, so a shot along the short side outside the
    // south wall stays clear, while a shot into the long north wall hits.
    assert.equal(fire_path(world, hangar, [4700, 300], [5300, 300]), false, "hangar miss beside short wall");
    assert.equal(fire_path(world, hangar, [5000, -300], [5000, -180]), true, "hangar long wall");
});

test("LOS stays clear through doorways and stops at walls", () => {
    const world = new World();

    const barn = place(world, [0, 0], "barn");
    barn.rotation_angle = 0;
    math_2d.bake_building_wall_circles(barn);
    assert.equal(math_2d.segment_hits_building([0, 180], [0, 0], barn), false, "barn doorway LOS");
    assert.equal(math_2d.segment_hits_building([0, -180], [0, 0], barn), true, "barn wall LOS");

    const hall = place(world, [2000, 0], "factory_hall");
    hall.rotation_angle = 0;
    math_2d.bake_building_wall_circles(hall);
    assert.equal(math_2d.segment_hits_building([1640, 0], [2000, 0], hall), false, "factory_hall door LOS");
    assert.equal(math_2d.segment_hits_building([2000, -240], [2000, 0], hall), true, "factory_hall wall LOS");

    const hangar = place(world, [5000, 0], "hangar");
    hangar.rotation_angle = 0;
    math_2d.bake_building_wall_circles(hangar);
    assert.equal(
        math_2d.segment_hits_building([4700, 300], [5300, 300], hangar),
        false,
        "hangar LOS beside the short wall",
    );
    assert.equal(math_2d.segment_hits_building([5000, -300], [5000, 0], hangar), true, "hangar wall LOS");
});

test("image tool overlays hangar wall circles on the sprite axes", () => {
    const tool = new ImageTool([1200, 900]);
    assert.equal(tool.load_object_def("hangar"), true);
    const circles = tool.image_objects.filter((obj: any) => obj.kind === "bound_circle");
    assert.ok(circles.length >= 4);
    let max_x = 0;
    let max_y = 0;
    for (let i = 0; i < circles.length; i++) {
        max_x = Math.max(max_x, Math.abs(circles[i].world_coords[0]));
        max_y = Math.max(max_y, Math.abs(circles[i].world_coords[1]));
    }
    assert.ok(max_x > 350, "image tool hangar circles should follow sprite width, got " + max_x);
    assert.ok(max_y < 280, "image tool hangar circles should follow sprite height, got " + max_y);
});
