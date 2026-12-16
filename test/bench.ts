/**
 * Time the TypeScript side of the same calls as test/bench.py.
 * Warm-up is discarded. Iteration counts match the Python script.
 * Run via npm run bench, which writes test/fixtures/bench_py.json first.
 */

import fs from "node:fs";
import * as math_2d from "../code/engine/math_2d.js";
import * as penetration from "../code/engine/penetration_calculator.js";
import * as random from "../code/ts_compat/random.js";

const WARMUP = 2000;
const N_MATH = 200000;
const N_HIT = 50000;

const colliders: any[] = [];
for (let i = 0; i < 24; i++) {
    colliders.push({
        world_coords: [i * 3.0, (i % 5) * 2.0],
        collision_radius: 4,
        is_vehicle: false,
        bounding_circles: null,
        name: "c" + i,
    });
}
const seeker = { world_coords: [10.0, 4.0], collision_radius: 6, name: "seeker" };
const proj = { ai: { projectile_type: "9mm_124", flightTime: 0.4, maxTime: 2.0 } };

function bench(fn: () => void, n: number): number {
    for (let i = 0; i < WARMUP; i++) {
        fn();
    }
    const start = process.hrtime.bigint();
    for (let i = 0; i < n; i++) {
        fn();
    }
    const elapsed = process.hrtime.bigint() - start;
    return Number(elapsed) / 1e9;
}

random.seed(1);
const jobs: [string, number, () => void][] = [
    ["get_distance", N_MATH, () => { math_2d.get_distance([3.5, -8.0], [120.0, 40.5]); }],
    ["get_rotation", N_MATH, () => { math_2d.get_rotation([10.0, 20.0], [80.0, -15.0]); }],
    ["get_normalized_angle", N_MATH, () => { math_2d.get_normalized_angle(-721.25); }],
    ["get_vector_rotation", N_MATH, () => { math_2d.get_vector_rotation([4.0, -2.5], 37.0); }],
    ["get_heading_from_rotation", N_MATH, () => { math_2d.get_heading_from_rotation(123.0); }],
    ["get_heading_vector", N_MATH, () => { math_2d.get_heading_vector([0.0, 0.0], [30.0, 40.0]); }],
    ["moveAlongVector", N_MATH, () => { math_2d.moveAlongVector(12.0, [100.0, 50.0], [-0.6, -0.8], 0.016); }],
    ["moveTowardsTarget", N_MATH, () => { math_2d.moveTowardsTarget(8.0, [0.0, 0.0], [40.0, 9.0], 0.016); }],
    ["segment_intersects_circle", N_MATH, () => { math_2d.segment_intersects_circle([0.0, 0.0], [50.0, 10.0], [20.0, 4.0], 3.0); }],
    ["calculate_hit_side", N_MATH, () => { math_2d.calculate_hit_side(15.0, 200.0, [0.0, 0.0], [6.0, 1.0], 8.0, 3.0); }],
    ["checkCollisionCircleOneResult", N_HIT, () => { math_2d.checkCollisionCircleOneResult(seeker, colliders, []); }],
    ["plate_throws_fragments", N_MATH, () => { penetration.plate_throws_fragments(40, 75); }],
    ["overmatch_ratio", N_MATH, () => { penetration.overmatch_ratio(90, 80); }],
    ["calculate_penetration", N_HIT, () => { penetration.calculate_penetration(proj, 800, "steel", [30, 20, 5], "front", 170); }],
];

const py = JSON.parse(fs.readFileSync("test/fixtures/bench_py.json", "utf8"));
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
