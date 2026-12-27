/**
 * Explosion / fire / smoke visual overhaul: RGBA sprites, mixed
 * light-to-dark smoke across blast tiers, spark embers, and
 * light_smoke decorative culling.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

import { should_cull_tiny_decal } from "../code/engine/graphics_2d_pygame.js";
import * as log from "../code/engine/log.js";
import { OBJECT_REGISTRY } from "../code/engine/object_registry.js";
import { World } from "../code/engine/world.js";
import * as world_builder from "../code/engine/world_builder.js";
import * as random from "../code/ts_compat/random.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo_root = path.resolve(here, "..", "..");

after(() => {
    fs.rmSync(log.log_folder, { recursive: true, force: true });
});

function count_named(world: World, name: string): number {
    let count = 0;
    for (const obj of world.add_queue) {
        if (obj.name === name) {
            count += 1;
        }
    }
    return count;
}

function make_world(): World {
    const world = new World();
    world.world_seconds = 0;
    world.time_passed_seconds = 0.05;
    world.add_queue = [];
    return world;
}

function max_spread(objects: any[], name: string, origin: number[]): number {
    let max = 0;
    for (const obj of objects) {
        if (obj.name !== name) {
            continue;
        }
        const dx = Math.abs(obj.world_coords[0] - origin[0]);
        const dy = Math.abs(obj.world_coords[1] - origin[1]);
        const dist = Math.max(dx, dy);
        if (dist > max) {
            max = dist;
        }
    }
    return max;
}

function read_rgba_png(file_path: string): {
    width: number;
    height: number;
    color_type: number;
    pixels: Buffer;
} {
    const bytes = fs.readFileSync(file_path);
    assert.equal(bytes[0], 0x89);
    assert.equal(bytes.toString("ascii", 1, 4), "PNG");
    const width = bytes.readUInt32BE(16);
    const height = bytes.readUInt32BE(20);
    const bit_depth = bytes[24];
    const color_type = bytes[25];
    assert.equal(bit_depth, 8);
    assert.equal(color_type, 6);

    let offset = 8;
    const idat: Buffer[] = [];
    while (offset < bytes.length) {
        const length = bytes.readUInt32BE(offset);
        const type = bytes.toString("ascii", offset + 4, offset + 8);
        const data = bytes.subarray(offset + 8, offset + 8 + length);
        if (type === "IDAT") {
            idat.push(data);
        }
        offset += 12 + length;
        if (type === "IEND") {
            break;
        }
    }
    const raw = zlib.inflateSync(Buffer.concat(idat));
    const stride = width * 4 + 1;
    const pixels = Buffer.alloc(width * height * 4);
    let prev = Buffer.alloc(width * 4);
    for (let y = 0; y < height; y++) {
        const filter = raw[y * stride];
        const row = raw.subarray(y * stride + 1, (y + 1) * stride);
        const out = Buffer.alloc(width * 4);
        for (let i = 0; i < row.length; i++) {
            const left = i >= 4 ? out[i - 4] : 0;
            const up = prev[i];
            const up_left = i >= 4 ? prev[i - 4] : 0;
            let value = row[i];
            if (filter === 1) {
                value = (value + left) & 255;
            } else if (filter === 2) {
                value = (value + up) & 255;
            } else if (filter === 3) {
                value = (value + Math.floor((left + up) / 2)) & 255;
            } else if (filter === 4) {
                const p = left + up - up_left;
                const pa = Math.abs(p - left);
                const pb = Math.abs(p - up);
                const pc = Math.abs(p - up_left);
                let pr = left;
                if (pb < pa && pb <= pc) {
                    pr = up;
                } else if (pc < pa && pc <= pb) {
                    pr = up_left;
                }
                value = (value + pr) & 255;
            }
            out[i] = value;
        }
        out.copy(pixels, y * width * 4);
        prev = out;
    }
    return { width, height, color_type, pixels };
}

function average_luminance(file_path: string): number {
    const png = read_rgba_png(file_path);
    let lum = 0;
    let weight = 0;
    for (let i = 0; i < png.pixels.length; i += 4) {
        const a = png.pixels[i + 3] / 255;
        if (a <= 0.03) {
            continue;
        }
        const r = png.pixels[i];
        const g = png.pixels[i + 1];
        const b = png.pixels[i + 2];
        lum += (0.2126 * r + 0.7152 * g + 0.0722 * b) * a;
        weight += a;
    }
    assert.ok(weight > 0, file_path + " has no visible pixels");
    return lum / weight;
}

test("effect sprites are non-empty RGBA PNGs and light smoke is brighter than medium and dark", () => {
    const names = [
        "light_smoke.png",
        "small_smoke.png",
        "dark_smoke.png",
        "small_explosion.png",
        "small_fire.png",
        "explosion_flash.png",
    ];
    for (const name of names) {
        const sprite = path.join(repo_root, "code", "images", name);
        assert.equal(fs.existsSync(sprite), true, name);
        const bytes = fs.readFileSync(sprite);
        assert.ok(bytes.length > 32, name + " empty");
        const png = read_rgba_png(sprite);
        assert.ok(png.width >= 16 && png.width <= 40, name + " width " + png.width);
        assert.ok(png.height >= 16 && png.height <= 40, name + " height " + png.height);
        assert.equal(png.color_type, 6);
        let visible = 0;
        for (let i = 3; i < png.pixels.length; i += 4) {
            if (png.pixels[i] > 8) {
                visible += 1;
            }
        }
        assert.ok(visible > 20, name + " visible pixels " + visible);
    }

    const light = average_luminance(path.join(repo_root, "code", "images", "light_smoke.png"));
    const medium = average_luminance(path.join(repo_root, "code", "images", "small_smoke.png"));
    const dark = average_luminance(path.join(repo_root, "code", "images", "dark_smoke.png"));
    assert.ok(light > medium + 30, "light " + light + " medium " + medium);
    assert.ok(medium > dark + 30, "medium " + medium + " dark " + dark);
    assert.ok(light > dark + 80, "light " + light + " dark " + dark);
});

test("light_smoke object definition loads and registers", () => {
    assert.equal(typeof OBJECT_REGISTRY["light_smoke"], "function");
    const world = make_world();
    const puff = world_builder.spawn_object(world, [10, 12], "light_smoke", false);
    assert.equal(puff.name, "light_smoke");
    assert.deepEqual(puff.image_list, ["light_smoke"]);
    assert.equal(puff.is_particle_effect, true);
    assert.equal(puff.ai.self_remove, true);
});

test("spawn_explosion_and_fire mixes light smoke, scales spread, and throws sparks", () => {
    random.seed(21);
    const world = make_world();

    world_builder.spawn_explosion_and_fire(world, [0, 0], 0.5, 1, 0, 0);
    const small = world.add_queue.slice();
    const small_light = count_named(world, "light_smoke");
    const small_medium = count_named(world, "small_smoke");
    const small_dark = count_named(world, "dark_smoke");
    const small_fire = count_named(world, "small_fire");
    const small_sparks = count_named(world, "spark");
    assert.ok(small_light >= 4 && small_light <= 5, "small light " + small_light);
    assert.ok(small_medium >= 4 && small_medium <= 5, "small medium " + small_medium);
    assert.ok(small_dark >= 0 && small_dark <= 1, "small dark " + small_dark);
    assert.ok(small_fire >= 1 && small_fire <= 2, "small fire " + small_fire);
    assert.ok(small_sparks >= 1 && small_sparks <= 2, "small sparks " + small_sparks);
    assert.equal(count_named(world, "small_explosion"), 1);
    const small_spread = Math.max(
        max_spread(small, "light_smoke", [0, 0]),
        max_spread(small, "small_smoke", [0, 0]),
        max_spread(small, "dark_smoke", [0, 0]),
    );

    world.add_queue = [];
    world_builder.spawn_explosion_and_fire(world, [0, 0], 0.5, 1, 80, 50);
    const medium = world.add_queue.slice();
    const medium_light = count_named(world, "light_smoke");
    const medium_mid = count_named(world, "small_smoke");
    const medium_dark = count_named(world, "dark_smoke");
    const medium_sparks = count_named(world, "spark");
    assert.ok(medium_light >= 5 && medium_light <= 6, "medium light " + medium_light);
    assert.ok(medium_mid >= 4 && medium_mid <= 5, "medium smoke " + medium_mid);
    assert.ok(medium_dark >= 2 && medium_dark <= 3, "medium dark " + medium_dark);
    assert.equal(count_named(world, "small_fire"), 2);
    assert.ok(medium_sparks >= 3 && medium_sparks <= 4, "medium sparks " + medium_sparks);
    const medium_spread = Math.max(
        max_spread(medium, "light_smoke", [0, 0]),
        max_spread(medium, "small_smoke", [0, 0]),
        max_spread(medium, "dark_smoke", [0, 0]),
    );

    world.add_queue = [];
    world_builder.spawn_explosion_and_fire(world, [0, 0], 0.5, 1, 140, 88);
    const large = world.add_queue.slice();
    const large_light = count_named(world, "light_smoke");
    const large_mid = count_named(world, "small_smoke");
    const large_dark = count_named(world, "dark_smoke");
    const large_sparks = count_named(world, "spark");
    assert.ok(large_light >= 6 && large_light <= 8, "large light " + large_light);
    assert.ok(large_mid >= 5 && large_mid <= 6, "large smoke " + large_mid);
    assert.ok(large_dark >= 4 && large_dark <= 5, "large dark " + large_dark);
    assert.equal(count_named(world, "small_fire"), 3);
    assert.ok(large_sparks >= 5 && large_sparks <= 6, "large sparks " + large_sparks);
    const large_spread = Math.max(
        max_spread(large, "light_smoke", [0, 0]),
        max_spread(large, "small_smoke", [0, 0]),
        max_spread(large, "dark_smoke", [0, 0]),
    );

    assert.ok(medium_light > small_light || medium_dark > small_dark);
    assert.ok(large_dark > medium_dark);
    assert.ok(large_light >= medium_light);
    // object defs jitter spawn coords by +/- 7, so compare loosely
    assert.ok(medium_spread + 7 >= small_spread, "medium spread " + medium_spread + " small " + small_spread);
    assert.ok(large_spread + 7 >= medium_spread, "large spread " + large_spread + " medium " + medium_spread);
    assert.ok(small.length < 30, "small objects " + small.length);
    assert.ok(medium.length < 40, "medium objects " + medium.length);
    assert.ok(large.length < 50, "large objects " + large.length);
});

test("light_smoke is included in decorative sub-pixel culling", () => {
    const world = make_world();
    const puff = world_builder.spawn_object(world, [0, 0], "light_smoke", false);
    assert.equal(should_cull_tiny_decal(puff, 0.01, [32, 32]), true);
    assert.equal(should_cull_tiny_decal(puff, 1.0, [32, 32]), false);

    const source = fs.readFileSync(
        path.join(repo_root, "code", "engine", "graphics_2d_pygame.ts"),
        "utf8",
    );
    assert.equal(source.includes('name === "light_smoke"'), true);
});
