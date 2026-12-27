/**
 * Eastern Front steppe ground: seamless tile, plates, cover, and map counts.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

import { Graphics_2D_Pygame } from "../code/engine/graphics_2d_pygame.js";
import {
    FOREST_DUFF_SIZE,
    FOREST_FLOOR_SIZE,
    GRASS_TUFT_SIZE,
    GROUND_COVER_IDENTITIES,
    GROUND_COVER_SIZE,
    GROUND_DECOR_IDENTITIES,
    GROUND_PLATE_IDENTITIES,
    GROUND_PLATE_SIZE,
    LOW_SCRUB_SIZE,
    MEADOW_PATCH_SIZE,
    STEPPE_GROUND_COLOR,
    STEPPE_TILE_SIZE,
    is_ground_cover_identity,
    is_ground_plate_identity,
} from "../code/engine/ground_identities.js";
import * as log from "../code/engine/log.js";
import * as map_generator from "../code/engine/map_generator.js";
import { TREE_IDENTITIES } from "../code/engine/tree_identities.js";
import { OBJECT_REGISTRY } from "../code/engine/object_registry.js";
import { World } from "../code/engine/world.js";
import * as world_builder from "../code/engine/world_builder.js";
import { WorldGridSquare } from "../code/engine/world_grid_square.js";
import * as pygame from "../code/ts_compat/pygame_shim.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

after(() => {
    fs.rmSync(log.log_folder, { recursive: true, force: true });
});

function decode_png(file: string): { w: number, h: number, color: number, rgba: Buffer } {
    const buf = fs.readFileSync(file);
    assert.equal(buf.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
    const w = buf.readUInt32BE(16);
    const h = buf.readUInt32BE(20);
    const color = buf[25];
    let offset = 8;
    const idats: Buffer[] = [];
    while (offset < buf.length) {
        const len = buf.readUInt32BE(offset);
        const type = buf.toString("ascii", offset + 4, offset + 8);
        if (type === "IDAT") {
            idats.push(buf.subarray(offset + 8, offset + 8 + len));
        }
        offset += 12 + len;
    }
    const raw = zlib.inflateSync(Buffer.concat(idats));
    const rgba = Buffer.alloc(w * h * 4);
    const stride = w * 4;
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
                const p = left + up - ul;
                const pa = Math.abs(p - left);
                const pb = Math.abs(p - up);
                const pc = Math.abs(p - ul);
                const pr = (pa <= pb && pa <= pc) ? left : (pb <= pc ? up : ul);
                v = (v + pr) & 255;
            }
            rgba[y * stride + i] = v;
        }
    }
    return { w, h, color, rgba };
}

function dummy_wo(identity: string, coords: number[]): any {
    return {
        world_builder_identity: identity,
        world_coords: coords,
        name: identity,
        no_update: true,
        is_human: false,
        is_building: false,
        is_vehicle: false,
        is_gun_magazine: false,
        is_gun: false,
        is_container: false,
        is_radio: false,
        is_furniture: false,
    };
}

test("steppe ground texture and new plate / cover sprites are valid PNGs", () => {
    const ground = decode_png(path.join(ROOT, "code/images/terrain/steppe_ground.png"));
    assert.equal(ground.w, STEPPE_TILE_SIZE);
    assert.equal(ground.h, STEPPE_TILE_SIZE);
    assert.equal(ground.color, 6);
    let sum_r = 0;
    let sum_g = 0;
    let sum_b = 0;
    let opaque = 0;
    for (let i = 0; i < ground.rgba.length; i += 4) {
        assert.equal(ground.rgba[i + 3], 255);
        sum_r += ground.rgba[i];
        sum_g += ground.rgba[i + 1];
        sum_b += ground.rgba[i + 2];
        opaque += 1;
    }
    assert.ok(opaque > 0);
    assert.ok(Math.abs(sum_r / opaque - STEPPE_GROUND_COLOR[0]) < 4);
    assert.ok(Math.abs(sum_g / opaque - STEPPE_GROUND_COLOR[1]) < 4);
    assert.ok(Math.abs(sum_b / opaque - STEPPE_GROUND_COLOR[2]) < 4);

    let seam = 0;
    let samples = 0;
    for (let y = 0; y < ground.h; y++) {
        const left = (y * ground.w) * 4;
        const right = (y * ground.w + ground.w - 1) * 4;
        seam += Math.abs(ground.rgba[left] - ground.rgba[right]);
        seam += Math.abs(ground.rgba[left + 1] - ground.rgba[right + 1]);
        seam += Math.abs(ground.rgba[left + 2] - ground.rgba[right + 2]);
        samples += 3;
    }
    for (let x = 0; x < ground.w; x++) {
        const top = x * 4;
        const bot = ((ground.h - 1) * ground.w + x) * 4;
        seam += Math.abs(ground.rgba[top] - ground.rgba[bot]);
        seam += Math.abs(ground.rgba[top + 1] - ground.rgba[bot + 1]);
        seam += Math.abs(ground.rgba[top + 2] - ground.rgba[bot + 2]);
        samples += 3;
    }
    assert.ok(seam / samples < 8, "steppe tile edges should wrap, mean delta " + (seam / samples));

    const expected: Record<string, number> = {
        "forest_floor": FOREST_FLOOR_SIZE,
        "forest_duff": FOREST_DUFF_SIZE,
        "meadow_patch": MEADOW_PATCH_SIZE,
        "grass_tuft": GRASS_TUFT_SIZE,
        "low_scrub": LOW_SCRUB_SIZE,
    };
    for (const identity of GROUND_DECOR_IDENTITIES) {
        const img = decode_png(path.join(ROOT, "code/images", identity + ".png"));
        const size = expected[identity];
        assert.equal(img.w, size, identity);
        assert.equal(img.h, size, identity);
        assert.equal(img.color, 6, identity);
        let trans = 0;
        let solid = 0;
        let feather = 0;
        for (let i = 3; i < img.rgba.length; i += 4) {
            const a = img.rgba[i];
            if (a === 0) {
                trans += 1;
            } else if (a > 220) {
                solid += 1;
            } else {
                feather += 1;
            }
        }
        assert.ok(trans > 0, identity + " needs transparent fringe");
        assert.ok(solid + feather > 0, identity + " is empty");
        assert.ok(feather > 0, identity + " needs feathered alpha");
        if (is_ground_plate_identity(identity)) {
            assert.equal(GROUND_PLATE_SIZE[identity], size);
        }
        if (is_ground_cover_identity(identity)) {
            assert.equal(GROUND_COVER_SIZE[identity], size);
        }
    }
});

test("new ground objects instantiate as non-colliding ground textures", () => {
    const world = new World();
    for (const identity of GROUND_DECOR_IDENTITIES) {
        const obj = world_builder.spawn_object(world, [12, 18], identity, false);
        assert.ok(obj, identity);
        assert.equal(obj.world_builder_identity, identity);
        assert.equal(obj.no_update, true);
        assert.equal(obj.is_ground_texture, true);
        assert.equal(obj.collision, false);
        assert.equal(obj.render_level, 0);
        assert.deepEqual(obj.image_list, [identity]);
    }
    assert.equal(Object.prototype.hasOwnProperty.call(OBJECT_REGISTRY, "terrain_green"), false);
});

test("ground plates and cover stamp vegetation terrain", () => {
    for (const identity of GROUND_DECOR_IDENTITIES) {
        const square = new WorldGridSquare(0, 0, [0, 0], [1000, 1000], 1000);
        square.add_wo_object(dummy_wo(identity, [200, 200]));
        square.compute_terrain_values();
        assert.equal(square.get_terrain_type([200, 200]), 1, identity);
    }
});

test("generated maps drop terrain_green and keep decorative ground sprites sparse", () => {
    let maps_with_forest = 0;
    let maps_with_meadow = 0;
    let maps_with_cover = 0;
    for (let n = 0; n < 6; n++) {
        const objects = map_generator.generate_map(["town", "town"]);
        let terrain_green = 0;
        let plates = 0;
        let forest = 0;
        let meadow = 0;
        let cover = 0;
        let trees = 0;
        const woods: number[][] = [];
        for (let i = 0; i < objects.length; i++) {
            const id = objects[i].world_builder_identity;
            if (id === "terrain_green") {
                terrain_green += 1;
            } else if (is_ground_plate_identity(id)) {
                plates += 1;
                if (id === "meadow_patch") {
                    meadow += 1;
                } else {
                    forest += 1;
                }
            } else if (is_ground_cover_identity(id)) {
                cover += 1;
            } else if (TREE_IDENTITIES.has(id)) {
                trees += 1;
                woods.push(objects[i].world_coords);
            }
        }
        assert.equal(terrain_green, 0, "map " + n + " still has terrain_green");
        assert.ok(trees > 20, "map " + n + " has too few trees");
        assert.ok(plates >= 80 && plates <= 180, "map " + n + " plate count " + plates);
        assert.ok(cover >= 150 && cover <= 300, "map " + n + " cover count " + cover);
        assert.ok(plates + cover < 600, "map " + n + " decorative ground " + (plates + cover));
        if (forest > 0) {
            maps_with_forest += 1;
        }
        if (meadow > 0) {
            maps_with_meadow += 1;
        }
        if (cover > 0) {
            maps_with_cover += 1;
        }

        let forest_near_tree = 0;
        for (let i = 0; i < objects.length; i++) {
            const id = objects[i].world_builder_identity;
            if (id !== "forest_floor" && id !== "forest_duff") {
                continue;
            }
            let nearest = Infinity;
            for (let t = 0; t < woods.length; t++) {
                const dx = objects[i].world_coords[0] - woods[t][0];
                const dy = objects[i].world_coords[1] - woods[t][1];
                const d = dx * dx + dy * dy;
                if (d < nearest) {
                    nearest = d;
                }
            }
            if (nearest < 260 * 260) {
                forest_near_tree += 1;
            }
        }
        assert.ok(forest_near_tree > 0, "map " + n + " has no forest plate under woods");
    }
    assert.equal(maps_with_forest, 6);
    assert.equal(maps_with_meadow, 6);
    assert.equal(maps_with_cover, 6);
});

test("tiled ground fill works headless and with mocked camera pan and zoom", () => {
    const zoom_levels = [
        0.01, 0.015, 0.02, 0.025, 0.03, 0.04, 0.05, 0.075,
        0.1, 0.125, 0.15, 0.2, 0.25, 0.3, 0.4, 0.5,
        0.6, 0.75, 0.8, 1.0, 1.25, 1.5, 1.75, 2.0, 2.25, 2.5,
    ];
    assert.equal(zoom_levels.length, 26);

    const headless = new pygame.Surface([32, 24]);
    headless.fill_world_pattern(null, 1.0, 10, 12, STEPPE_GROUND_COLOR);

    const calls: any[] = [];
    const mock_ctx: any = {
        fillStyle: null,
        save(): void {},
        restore(): void {},
        createPattern(image: any, repeat: string): any {
            calls.push(["pattern", image, repeat]);
            return {
                setTransform(matrix: any): void {
                    calls.push(["transform", matrix]);
                },
            };
        },
        fillRect(x: number, y: number, w: number, h: number): void {
            calls.push(["fill", x, y, w, h, mock_ctx.fillStyle]);
        },
    };
    const screen = new pygame.Surface([80, 60]);
    screen.canvas = { id: "screen" };
    screen._ctx = mock_ctx;
    const texture = new pygame.Surface([STEPPE_TILE_SIZE, STEPPE_TILE_SIZE]);
    texture.canvas = { id: "steppe" };

    for (let i = 0; i < zoom_levels.length; i++) {
        calls.length = 0;
        const scale = zoom_levels[i];
        const tx = 40 - Math.round(120 * scale);
        const ty = 30 - Math.round(-80 * scale);
        screen.fill_world_pattern(texture, scale, tx, ty, STEPPE_GROUND_COLOR);
        const fills = calls.filter((c) => c[0] === "fill");
        assert.equal(fills.length, 1, "one fill at scale " + scale);
        assert.equal(fills[0][3], 80);
        assert.equal(fills[0][4], 60);
        const transforms = calls.filter((c) => c[0] === "transform");
        assert.equal(transforms.length, 1);
        const matrix = transforms[0][1];
        const a = matrix.a !== undefined ? matrix.a : matrix[0];
        const d = matrix.d !== undefined ? matrix.d : matrix[3];
        const e = matrix.e !== undefined ? matrix.e : matrix[4];
        const f = matrix.f !== undefined ? matrix.f : matrix[5];
        assert.equal(a, scale);
        assert.equal(d, scale);
        assert.equal(e, tx);
        assert.equal(f, ty);
        assert.deepEqual(pygame.world_pattern_transform(scale, tx, ty), [scale, 0, 0, scale, tx, ty]);
    }

    const engine: any = Object.create(Graphics_2D_Pygame.prototype);
    engine.screen = screen;
    engine.screen_center = [40, 30];
    engine.images = { "steppe_ground": texture };
    engine.world = {
        scale: 1.25,
        player: {
            world_coords: [64, -32],
            screen_coords: [0, 0],
        },
    };
    calls.length = 0;
    engine.blit_tactical_ground();
    const fills = calls.filter((c) => c[0] === "fill");
    assert.equal(fills.length, 1);
    const translation = engine.get_translation();
    const transforms = calls.filter((c) => c[0] === "transform");
    const matrix = transforms[0][1];
    const e = matrix.e !== undefined ? matrix.e : matrix[4];
    const f = matrix.f !== undefined ? matrix.f : matrix[5];
    assert.equal(e, translation[0]);
    assert.equal(f, translation[1]);

    engine.world.player.world_coords = [96, -10];
    calls.length = 0;
    engine.blit_tactical_ground();
    const moved = engine.get_translation();
    const moved_matrix = calls.filter((c) => c[0] === "transform")[0][1];
    const moved_e = moved_matrix.e !== undefined ? moved_matrix.e : moved_matrix[4];
    const moved_f = moved_matrix.f !== undefined ? moved_matrix.f : moved_matrix[5];
    assert.equal(moved_e, moved[0]);
    assert.equal(moved_f, moved[1]);
    assert.notEqual(moved_e, translation[0]);
});
