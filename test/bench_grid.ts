/**
 * Time the TypeScript world-grid calls that sit on the per-frame path.
 * Warm-up is discarded. Iteration counts match test/bench_grid.py.
 * Run via npm run bench, which writes test/fixtures/bench_grid_py.json first.
 */

import fs from "node:fs";
import { WorldGridManager } from "../code/engine/world_grid_manager.js";

const WARMUP = 2000;
const N_LOOKUP = 200000;
const N_UPDATE = 20000;

function bench(fn: () => void, n: number): number {
    for (let i = 0; i < WARMUP; i++) {
        fn();
    }
    const start = process.hrtime.bigint();
    for (let i = 0; i < n; i++) {
        fn();
    }
    return Number(process.hrtime.bigint() - start) / 1e9;
}

const manager = new WorldGridManager(1000);
manager.get_grid_square_for_world_coords([-50.5, 2500.25]);
const mover: any = {
    world_coords: [-50.5, 2500.25],
    name: "mover",
    world_builder_identity: "mover",
    no_update: false,
    is_human: true,
    is_building: false,
    is_vehicle: false,
    is_gun_magazine: false,
    is_gun: false,
    is_container: false,
    is_radio: false,
    is_furniture: false,
    grid_square: null,
};
manager.update_wo_object_square(mover);
for (let i = 0; i < 30; i++) {
    const other: any = {
        world_coords: [(i % 5) * 1000 + 10, Math.floor(i / 5) * 1000 + 10],
        name: "o" + i,
        world_builder_identity: "o",
        no_update: false,
        is_human: false,
        is_building: false,
        is_vehicle: true,
        is_gun_magazine: false,
        is_gun: false,
        is_container: false,
        is_radio: false,
        is_furniture: false,
        grid_square: null,
        ai: { current_speed: 1 },
    };
    manager.update_wo_object_square(other);
}
const square = mover.grid_square;
square.compute_terrain_values();

const jobs: [string, number, () => void][] = [
    ["get_grid_square_for_world_coords", N_LOOKUP, () => { manager.get_grid_square_for_world_coords([-50.5, 2500.25]); }],
    ["get_terrain_type", N_LOOKUP, () => { square.get_terrain_type([-10.0, 2520.0]); }],
    ["update_wo_object_square", N_UPDATE, () => { manager.update_wo_object_square(mover); }],
    ["get_all_wo_update", N_UPDATE, () => { manager.get_all_wo_update(); }],
];

const py = JSON.parse(fs.readFileSync("test/fixtures/bench_grid_py.json", "utf8"));
const lines = ["function | iters | python_s | ts_s | speedup"];
for (const job of jobs) {
    const name = job[0];
    const n = job[1];
    const seconds = bench(job[2], n);
    const py_s = py.seconds[name];
    const speedup = py_s / seconds;
    lines.push(
        name + " | " + n + " | " + py_s.toFixed(4) + " | " + seconds.toFixed(4) + " | " + speedup.toFixed(2) + "x"
    );
}
console.log(lines.join("\n"));
