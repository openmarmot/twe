/**
 * Eastern Front tree species: definitions, terrain stamps, and map generation.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

import * as log from "../code/engine/log.js";
import * as map_generator from "../code/engine/map_generator.js";
import { TREE_IDENTITIES } from "../code/engine/tree_identities.js";
import { World } from "../code/engine/world.js";
import * as world_builder from "../code/engine/world_builder.js";
import { WorldGridSquare } from "../code/engine/world_grid_square.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

const TREE_SIZES: Record<string, number[]> = {
    "pinus_sylvestris": [145, 145],
    "betula_pendula": [120, 120],
    "picea_abies": [130, 130],
    "abies_alba": [130, 130],
    "quercus_robur": [210, 210],
    "populus_tremula": [136, 136],
    "quercus_robur_dead": [200, 200],
    "pinus_sylvestris_dead": [118, 118],
};

after(() => {
    fs.rmSync(log.log_folder, { recursive: true, force: true });
});

function png_size(file: string): number[] {
    const data = fs.readFileSync(file);
    assert.equal(data.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
    return [data.readUInt32BE(16), data.readUInt32BE(20)];
}

test("all Eastern Front tree definitions instantiate and stay planted on the map", () => {
    const world = new World();
    world.map_size = 1000;
    const planted = [];
    for (const identity of TREE_IDENTITIES) {
        const tree = world_builder.spawn_object(world, [40, 40], identity, false);
        assert.ok(tree, identity + " should spawn");
        assert.equal(tree.world_builder_identity, identity);
        assert.equal(tree.name, identity);
        assert.equal(tree.no_update, true);
        assert.deepEqual(tree.image_list, [identity]);

        const edge_tree = world_builder.spawn_object(world, [5000, 0], identity, false);
        world.add_object(edge_tree);
        planted.push(edge_tree);
    }
    world.check_map_bounds();
    for (const tree of planted) {
        assert.equal(world.exit_queue.includes(tree), false);
    }
});

test("tree sprites exist at the requested game-scale sizes", () => {
    for (const identity of TREE_IDENTITIES) {
        const file = path.join(ROOT, "code/images", identity + ".png");
        assert.equal(fs.existsSync(file), true, file);
        assert.deepEqual(png_size(file), TREE_SIZES[identity]);
    }
});

test("every tree identity stamps tree terrain in world_grid_square", () => {
    for (const identity of TREE_IDENTITIES) {
        const square = new WorldGridSquare(0, 0, [0, 0], [1000, 1000], 1000);
        square.add_wo_object({
            world_builder_identity: identity,
            world_coords: [200, 200],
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
        });
        square.compute_terrain_values();
        assert.equal(square.get_terrain_type([200, 200]), 2, identity);
        assert.equal(square.get_terrain_type([200, 20]), 0, identity + " far cell");
    }
});

test("abies_alba instantiates, is registered, and appears in map generation", () => {
    assert.equal(TREE_IDENTITIES.has("abies_alba"), true);
    const world = new World();
    world.map_size = 1000;
    const tree = world_builder.spawn_object(world, [40, 40], "abies_alba", false);
    assert.ok(tree, "abies_alba should spawn");
    assert.equal(tree.world_builder_identity, "abies_alba");
    assert.equal(tree.name, "abies_alba");
    assert.equal(tree.no_update, true);
    assert.deepEqual(tree.image_list, ["abies_alba"]);

    let spawned = false;
    for (let i = 0; i < 6 && !spawned; i++) {
        const vegetation = map_generator.generate_vegetation([], 1800);
        for (const obj of vegetation) {
            if (obj.world_builder_identity === "abies_alba") {
                spawned = true;
                break;
            }
        }
    }
    assert.equal(spawned, true, "abies_alba missing from generated maps");
});

test("generated maps include a mix of live and dead Eastern Front trees", () => {
    const seen = new Set();
    for (let i = 0; i < 4; i++) {
        const vegetation = map_generator.generate_vegetation([], 1800);
        for (const obj of vegetation) {
            if (TREE_IDENTITIES.has(obj.world_builder_identity)) {
                seen.add(obj.world_builder_identity);
            }
        }
    }
    for (const identity of TREE_IDENTITIES) {
        assert.equal(seen.has(identity), true, identity + " missing from generated maps");
    }
});
