/**
 * Eastern Front airfield objects: spawn, sprites, and collision.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

import * as log from "../code/engine/log.js";
import * as math_2d from "../code/engine/math_2d.js";
import { OBJECT_REGISTRY } from "../code/engine/object_registry.js";
import * as world_builder from "../code/engine/world_builder.js";
import { World } from "../code/engine/world.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const M_TO_PX = 8.0608 * 3.280839895;

const ENTERABLE = [
    "field_hangar_wooden",
    "tent_hangar",
    "hangar_camo",
    "wooden_barracks_hut",
    "flight_control_hut",
    "control_building_brick",
    "turf_dugout",
    "soviet_log_shelter",
];

const STATIC_WITH_IMAGE = [
    "revetment_fighter",
    "revetment_twin",
    "camo_net",
    "landing_t",
    "windsock",
    "flak_pit_light",
    "flak_pit_heavy",
    "slit_trench",
    "barbed_wire_fence",
    "airfield_grass",
    "airfield_grass_b",
    "airfield_grass_c",
    "airfield_worn_track",
    "airfield_worn_track_b",
    "airfield_worn_track_c",
    "airfield_gravel",
    "airfield_gravel_b",
    "airfield_gravel_c",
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
    return img.rgba[(Math.round(py) * img.w + Math.round(px)) * 4 + 3];
}

function pixel_rgb(img: { w: number, rgba: Buffer }, x: number, y: number): number[] {
    const i = (y * img.w + x) * 4;
    return [img.rgba[i], img.rgba[i + 1], img.rgba[i + 2]];
}

function rgb_delta(a: number[], b: number[]): number {
    return Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
}

function assert_tile_seamless(file_path: string): void {
    const img = decode_png(file_path);
    let seam = 0;
    let interior = 0;
    for (let y = 0; y < img.h; y++) {
        seam += rgb_delta(pixel_rgb(img, 0, y), pixel_rgb(img, img.w - 1, y));
        interior += rgb_delta(pixel_rgb(img, 1, y), pixel_rgb(img, 0, y));
    }
    for (let x = 0; x < img.w; x++) {
        seam += rgb_delta(pixel_rgb(img, x, 0), pixel_rgb(img, x, img.h - 1));
        interior += rgb_delta(pixel_rgb(img, x, 1), pixel_rgb(img, x, 0));
    }
    const samples = img.w + img.h;
    assert.ok(seam / samples < 18, file_path + " wrap seam is too sharp");
    assert.ok(seam / samples <= interior / samples + 8, file_path + " wrap seam exceeds interior contrast");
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

function sprite_world(img: { w: number, h: number }, px: number, py: number): number[] {
    return [px + 0.5 - img.w / 2, py + 0.5 - img.h / 2];
}

function collide_sprite(obj: any, img: { w: number, h: number }, px: number, py: number): boolean {
    const [sx, sy] = sprite_world(img, px, py);
    return math_2d.check_collision_bounding_circles(
        [obj.world_coords[0] + sx, obj.world_coords[1] + sy],
        obj,
    );
}

function collide_local_feature(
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

function door_clear_px(obj: any, img: { w: number, h: number }, py: number): number {
    let best = 0;
    let run = 0;
    for (let x = 0; x < img.w; x++) {
        if (!collide_sprite(obj, img, x, py)) {
            run += 1;
            if (run > best) {
                best = run;
            }
        } else {
            run = 0;
        }
    }
    return best;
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
        assert.ok(building.collision_radius + 0.01 >= wall_extent(building));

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
        if (obj.collision && obj.bounding_circles.length > 0) {
            assert.ok(obj.collision_radius + 0.01 >= wall_extent(obj));
        }
    }
});

test("revetment collision matches sprite walls, interior, and opening", () => {
    const world = new World();
    const cases = [
        {
            identity: "revetment_fighter",
            png: "revetment_fighter.png",
            inner_w: 17,
            inner_h: 14,
            wall: 3.2,
        },
        {
            identity: "revetment_twin",
            png: "revetment_twin.png",
            inner_w: 30,
            inner_h: 27,
            wall: 3.6,
        },
    ];
    for (let i = 0; i < cases.length; i++) {
        const spec = cases[i];
        const img = png_info(path.join(ROOT, "code", "images", spec.png));
        const obj = world_builder.spawn_object(world, [i * 4000, 0], spec.identity, false);
        obj.rotation_angle = 0;
        math_2d.bake_building_wall_circles(obj);
        assert.equal(obj.is_building, false);
        assert.ok(obj.bounding_circles.length >= 8);
        assert.ok(obj.collision_radius + 0.01 >= wall_extent(obj));

        const cx = img.w / 2;
        const cy = img.h / 2;
        const inner_w = spec.inner_w * M_TO_PX;
        const inner_h = spec.inner_h * M_TO_PX;
        const wall = spec.wall * M_TO_PX;
        const half_w = inner_w / 2 + wall;
        const half_h = (inner_h + wall) / 2;
        const back_y = cy - half_h + wall * 0.45;
        const left_x = cx - half_w + wall * 0.45;
        const open_y = cy + half_h - 8;

        assert.equal(collide_sprite(obj, img, cx, cy), false, spec.identity + " interior");
        assert.equal(collide_sprite(obj, img, cx, open_y), false, spec.identity + " opening");
        assert.equal(collide_sprite(obj, img, cx, back_y), true, spec.identity + " back wall");
        assert.equal(collide_sprite(obj, img, left_x, cy), true, spec.identity + " left wall");

        const features: Array<[number, number, boolean]> = [
            [0, 0, false],
            [0, back_y - cy, true],
            [left_x - cx, 0, true],
            [0, open_y - cy, false],
        ];
        for (const ang of [0, 90, 180, 270]) {
            obj.rotation_angle = ang;
            math_2d.bake_building_wall_circles(obj);
            for (let f = 0; f < features.length; f++) {
                const hit = collide_local_feature(obj, features[f][0], features[f][1]);
                assert.equal(hit, features[f][2], spec.identity + " rot " + ang);
            }
        }
    }
});

test("windsock, hangar, and barracks collision match sprite coordinates", () => {
    const world = new World();

    const sock_img = png_info(path.join(ROOT, "code", "images", "windsock.png"));
    const sock = world_builder.spawn_object(world, [0, 0], "windsock", false);
    sock.rotation_angle = 0;
    assert.equal(sock.collision, true);
    assert.ok(sock.collision_radius + 0.01 >= wall_extent(sock));
    const mast_px = sock_img.w / 2 - 37;
    const mast_py = sock_img.h / 2;
    assert.equal(collide_sprite(sock, sock_img, mast_px, mast_py), true);
    assert.equal(collide_sprite(sock, sock_img, sock_img.w / 2 + 28, mast_py), false);
    for (const ang of [0, 90, 180, 270]) {
        sock.rotation_angle = ang;
        math_2d.bake_building_wall_circles(sock);
        assert.equal(collide_local_feature(sock, -37, 0), true);
        assert.equal(collide_local_feature(sock, 28, 0), false);
    }

    const hangar_img = png_info(path.join(ROOT, "code", "images", "field_hangar_wooden_outside.png"));
    const hangar = world_builder.spawn_object(world, [2000, 0], "field_hangar_wooden", false);
    hangar.rotation_angle = 0;
    math_2d.bake_building_wall_circles(hangar);
    const hangar_half_w = 22.5 * M_TO_PX;
    const hangar_half_h = 15 * M_TO_PX;
    assert.equal(collide_sprite(hangar, hangar_img, hangar_img.w / 2, hangar_img.h / 2), false);
    assert.equal(
        collide_sprite(hangar, hangar_img, hangar_img.w / 2, hangar_img.h / 2 - hangar_half_h + 3),
        true,
    );
    assert.equal(
        collide_sprite(hangar, hangar_img, hangar_img.w / 2, hangar_img.h / 2 + hangar_half_h - 3),
        false,
    );
    assert.ok(hangar.collision_radius + 0.01 >= wall_extent(hangar));

    const barracks_img = png_info(path.join(ROOT, "code", "images", "wooden_barracks_hut_outside.png"));
    const barracks = world_builder.spawn_object(world, [4000, 0], "wooden_barracks_hut", false);
    barracks.rotation_angle = 0;
    math_2d.bake_building_wall_circles(barracks);
    const barracks_half_h = 4.05 * M_TO_PX;
    assert.equal(collide_sprite(barracks, barracks_img, barracks_img.w / 2, barracks_img.h / 2), false);
    assert.equal(
        collide_sprite(
            barracks,
            barracks_img,
            barracks_img.w / 2,
            barracks_img.h / 2 - barracks_half_h + 3,
        ),
        true,
    );
    const barracks_door = door_clear_px(
        barracks,
        barracks_img,
        Math.round(barracks_img.h / 2 + barracks_half_h - 4),
    );
    assert.ok(barracks_door / M_TO_PX >= 1.0, "barracks door clear " + barracks_door);

    const hut_img = png_info(path.join(ROOT, "code", "images", "flight_control_hut_outside.png"));
    const hut = world_builder.spawn_object(world, [6000, 0], "flight_control_hut", false);
    hut.rotation_angle = 0;
    const hut_half_h = 4.5 * M_TO_PX;
    assert.equal(collide_sprite(hut, hut_img, hut_img.w / 2, hut_img.h / 2), false);
    assert.equal(
        collide_sprite(hut, hut_img, hut_img.w / 2, hut_img.h / 2 - hut_half_h + 3),
        true,
    );
    const hut_door = door_clear_px(
        hut,
        hut_img,
        Math.round(hut_img.h / 2 + hut_half_h - 4),
    );
    assert.ok(hut_door / M_TO_PX >= 1.0, "flight control door clear " + hut_door);

    const brick_img = png_info(path.join(ROOT, "code", "images", "control_building_brick_outside.png"));
    const brick = world_builder.spawn_object(world, [7000, 0], "control_building_brick", false);
    brick.rotation_angle = 0;
    const brick_half_h = 6 * M_TO_PX;
    const brick_door = door_clear_px(
        brick,
        brick_img,
        Math.round(brick_img.h / 2 + brick_half_h - 4),
    );
    assert.ok(brick_door / M_TO_PX >= 1.4, "brick control door clear " + brick_door);

    const dugout_img = png_info(path.join(ROOT, "code", "images", "turf_dugout_outside.png"));
    const dugout = world_builder.spawn_object(world, [9000, 0], "turf_dugout", false);
    dugout.rotation_angle = 0;
    assert.equal(collide_sprite(dugout, dugout_img, dugout_img.w / 2, dugout_img.h / 2), false);
    assert.equal(
        collide_sprite(dugout, dugout_img, dugout_img.w / 2 + 4 * M_TO_PX - 6, dugout_img.h / 2),
        true,
        "dugout oval rim collides",
    );
    assert.equal(
        collide_sprite(
            dugout,
            dugout_img,
            dugout_img.w / 2 + 4 * M_TO_PX - 4,
            dugout_img.h / 2 + 2.5 * M_TO_PX - 4,
        ),
        false,
        "dugout corner outside the oval stays clear",
    );

    const tent = world_builder.spawn_object(world, [8000, 0], "tent_hangar", false);
    tent.rotation_angle = 0;
    let tent_clear = 0;
    let run = 0;
    const tent_y = 9 * M_TO_PX;
    for (let x = -200; x <= 200; x++) {
        if (!math_2d.check_collision_bounding_circles([8000 + x, tent_y], tent)) {
            run += 1;
            tent_clear = Math.max(tent_clear, run);
        } else {
            run = 0;
        }
    }
    assert.ok(tent_clear / M_TO_PX >= 11.0, "tent hangar door clear " + tent_clear);
});

test("sprite pixels line up with collision for revetments, windsock, hangar, and barracks", () => {
    const world = new World();
    const cases = [
        {
            identity: "revetment_fighter",
            png: "revetment_fighter.png",
            wall_inset: 14,
        },
        {
            identity: "revetment_twin",
            png: "revetment_twin.png",
            wall_inset: 16,
        },
    ];
    for (let i = 0; i < cases.length; i++) {
        const spec = cases[i];
        const img = decode_png(path.join(ROOT, "code", "images", spec.png));
        const obj = world_builder.spawn_object(world, [i * 5000, 2000], spec.identity, false);
        obj.rotation_angle = 0;
        const cx = Math.floor(img.w / 2);
        const top = first_opaque_from_top(img, cx);
        const bot = first_opaque_from_bottom(img, cx);
        assert.ok(top >= 0 && bot > top, spec.identity + " opaque span");
        assert.ok(pixel_alpha(img, cx, Math.floor(img.h / 2)) > 40, spec.identity + " interior pixel");
        assert.equal(collide_sprite(obj, img, cx, Math.floor(img.h / 2)), false, spec.identity + " interior clear");
        assert.equal(collide_sprite(obj, img, cx, bot - 6), false, spec.identity + " opening clear");
        assert.ok(pixel_alpha(img, cx, top + spec.wall_inset) > 40, spec.identity + " back wall pixel");
        assert.equal(collide_sprite(obj, img, cx, top + spec.wall_inset), true, spec.identity + " back wall collides");
    }

    const sock = decode_png(path.join(ROOT, "code", "images", "windsock.png"));
    const sock_obj = world_builder.spawn_object(world, [0, 3000], "windsock", false);
    sock_obj.rotation_angle = 0;
    const mast_px = Math.round(sock.w / 2 - 37);
    const mast_py = Math.round(sock.h / 2);
    assert.ok(pixel_alpha(sock, mast_px, mast_py) > 40, "windsock mast pixel");
    assert.equal(collide_sprite(sock_obj, sock, mast_px, mast_py), true, "windsock mast collides");
    assert.equal(collide_sprite(sock_obj, sock, Math.round(sock.w / 2 + 28), mast_py), false, "windsock cloth clear");

    const hangar = decode_png(path.join(ROOT, "code", "images", "field_hangar_wooden_outside.png"));
    const hangar_obj = world_builder.spawn_object(world, [2000, 3000], "field_hangar_wooden", false);
    hangar_obj.rotation_angle = 0;
    const hcx = Math.floor(hangar.w / 2);
    const hangar_top = first_opaque_from_top(hangar, hcx);
    assert.ok(pixel_alpha(hangar, hcx, hangar_top + 4) > 40, "hangar wall pixel");
    assert.equal(collide_sprite(hangar_obj, hangar, hcx, hangar_top + 4), true, "hangar wall collides");
    assert.equal(collide_sprite(hangar_obj, hangar, hcx, Math.floor(hangar.h / 2)), false, "hangar interior clear");

    const barracks = decode_png(path.join(ROOT, "code", "images", "wooden_barracks_hut_outside.png"));
    const barracks_obj = world_builder.spawn_object(world, [4000, 3000], "wooden_barracks_hut", false);
    barracks_obj.rotation_angle = 0;
    const bcx = Math.floor(barracks.w / 2);
    const barracks_top = first_opaque_from_top(barracks, bcx);
    assert.ok(pixel_alpha(barracks, bcx, barracks_top + 4) > 40, "barracks wall pixel");
    assert.equal(collide_sprite(barracks_obj, barracks, bcx, barracks_top + 4), true, "barracks wall collides");
    assert.equal(
        collide_sprite(barracks_obj, barracks, bcx, Math.floor(barracks.h / 2)),
        false,
        "barracks interior clear",
    );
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

    const ground_ids = [
        "airfield_grass",
        "airfield_grass_b",
        "airfield_grass_c",
        "airfield_worn_track",
        "airfield_worn_track_b",
        "airfield_worn_track_c",
        "airfield_gravel",
        "airfield_gravel_b",
        "airfield_gravel_c",
    ];
    for (const identity of ground_ids) {
        const info = png_info(path.join(ROOT, "code", "images", identity + ".png"));
        assert.equal(info.w, 256);
        assert.equal(info.h, 256);
        const tile = world_builder.spawn_object(world, [0, 0], identity, false);
        assert.equal(tile.collision, false);
        assert.equal(tile.is_ground_texture, true);
        assert_tile_seamless(path.join(ROOT, "code", "images", identity + ".png"));
        const pixels = decode_png(path.join(ROOT, "code", "images", identity + ".png"));
        let sum = 0;
        let sum_sq = 0;
        const count = pixels.w * pixels.h;
        for (let i = 0; i < pixels.rgba.length; i += 4) {
            const lum = (pixels.rgba[i] + pixels.rgba[i + 1] + pixels.rgba[i + 2]) / 3;
            sum += lum;
            sum_sq += lum * lum;
        }
        const mean = sum / count;
        const std = Math.sqrt(Math.max(0, sum_sq / count - mean * mean));
        assert.ok(std >= 4.5, identity + " ground detail is too flat: " + std);
    }
});

test("hangar_camo keeps hangar sprite size and uses sprite-aligned walls", () => {
    const world = new World();
    const hangar = world_builder.spawn_object(world, [0, 0], "hangar", false);
    const camo = world_builder.spawn_object(world, [0, 0], "hangar_camo", false);
    camo.rotation_angle = 0;
    const hangar_png = png_info(path.join(ROOT, "code", "images", "hangar_outside.png"));
    const camo_png = png_info(path.join(ROOT, "code", "images", "hangar_camo_outside.png"));
    assert.equal(camo_png.w, hangar_png.w);
    assert.equal(camo_png.h, hangar_png.h);
    assert.ok(camo.collision_radius + 0.01 >= wall_extent(camo));
    assert.equal(collide_sprite(camo, camo_png, camo_png.w / 2, camo_png.h / 2), false);
    assert.equal(collide_sprite(camo, camo_png, camo_png.w / 2, camo_png.h / 2 - 230), true);
    assert.equal(collide_sprite(camo, camo_png, camo_png.w / 2 - 385, camo_png.h / 2), true);
    hangar.rotation_angle = 0;
    assert.equal(collide_sprite(hangar, hangar_png, hangar_png.w / 2, hangar_png.h / 2), false);
    assert.equal(collide_sprite(hangar, hangar_png, hangar_png.w / 2, hangar_png.h / 2 - 230), true);
    assert.equal(collide_sprite(hangar, hangar_png, hangar_png.w / 2 - 385, hangar_png.h / 2), true);
    assert.equal(camo.bounding_circles[0][0][0], hangar.bounding_circles[0][0][0]);
    assert.equal(camo.bounding_circles[0][0][1], hangar.bounding_circles[0][0][1]);

    const hangar_inside = decode_png(path.join(ROOT, "code", "images", "hangar_inside.png"));
    const camo_inside = decode_png(path.join(ROOT, "code", "images", "hangar_camo_inside.png"));
    assert.equal(camo_inside.w, hangar_inside.w);
    assert.equal(camo_inside.h, hangar_inside.h);
    assert.equal(Buffer.compare(camo_inside.rgba, hangar_inside.rgba), 0);
});

test("flak pits have wall collision with an open interior", () => {
    const world = new World();
    const light = world_builder.spawn_object(world, [0, 0], "flak_pit_light", false);
    light.rotation_angle = 0;
    assert.ok(light.bounding_circles.length >= 8);
    assert.equal(math_2d.check_collision_bounding_circles([0, 0], light), false);
    assert.ok(light.collision_radius + 0.01 >= wall_extent(light));

    const heavy = world_builder.spawn_object(world, [0, 0], "flak_pit_heavy", false);
    heavy.rotation_angle = 0;
    assert.ok(heavy.bounding_circles.length >= 8);
    assert.equal(math_2d.check_collision_bounding_circles([0, 0], heavy), false);

    const wire = world_builder.spawn_object(world, [0, 0], "barbed_wire_fence", false);
    wire.rotation_angle = 0;
    assert.equal(wire.collision, true);
    assert.ok(wire.bounding_circles.length >= 3);
    assert.equal(math_2d.check_collision_bounding_circles([-42, 0], wire), true);
    assert.equal(math_2d.check_collision_bounding_circles([0, 42], wire), false);
});
