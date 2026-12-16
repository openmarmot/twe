/**
 * Time AIProjectile.update and the collision scan inside it.
 * Warm-up is discarded. Iteration counts match test/bench_projectile.py.
 * Run via npm run bench, which writes test/fixtures/bench_projectile_py.json first.
 *
 * world.py is not ported. The collision call is math_2d.checkCollisionCircleOneResult,
 * which is what world.check_collision_return_object delegates to.
 */

import fs from "node:fs";
import * as world_builder from "../code/engine/world_builder.js";
import { AIProjectile } from "../code/ai/ai_projectile.js";
import * as math_2d from "../code/engine/math_2d.js";
import { WorldObject } from "../code/engine/world_object.js";

void world_builder;

const WARMUP = 2000;
const N = 20000;

class BenchWorld {
    time_passed_seconds: number;
    add_queue: any[];
    remove_queue: any[];

    constructor() {
        this.time_passed_seconds = 0.02;
        this.add_queue = [];
        this.remove_queue = [];
    }

    check_collision_return_object(collider: any, ignore_list: any, objects: any, _consider_prone: boolean = false): any {
        return math_2d.checkCollisionCircleOneResult(collider, objects, ignore_list);
    }
}

function make_projectile(objects: any[]): any {
    const world = new BenchWorld();
    const owner = new WorldObject(world, ["projectile"], AIProjectile);
    owner.world_coords = [0.0, 0.0];
    owner.heading = [1.0, 0.0];
    owner.rotation_angle = 90.0;
    owner.collision_radius = 4;
    owner.grid_square = { wo_objects_projectile_collision: objects };
    owner.ai.speed = 500;
    owner.ai.maxTime = 1.0e9;
    owner.ai.projectile_type = "9mm_124";
    owner.ai.weapon = { is_gun: true, ai: { rounds_hit: 0 } };
    owner.ai.indirect_fire_mode = false;
    return owner;
}

function colliders(offset: number): any[] {
    const found = [];
    for (let i = 0; i < 24; i++) {
        found.push({
            world_coords: [offset + i * 3.0, (i % 5) * 2.0],
            collision_radius: 4,
            is_vehicle: false,
            is_human: false,
            is_building: false,
            bounding_circles: null,
            name: "c" + i,
            ai: { handle_event: () => { /* no-op */ }, vehicle_disabled: false },
        });
    }
    return found;
}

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

const flight = make_projectile([]);
const miss = make_projectile(colliders(1.0e9));
const hit_list = colliders(0.0);
hit_list[0].world_coords = [0.0, 0.0];
hit_list[0].collision_radius = 1.0e6;
const hit = make_projectile(hit_list);

const jobs: [string, number, () => void][] = [
    ["ai_projectile.update", N, () => { flight.ai.update(); }],
    ["ai_projectile.update_collision_miss", N, () => { miss.ai.update(); }],
    ["ai_projectile.update_collision_hit", N, () => { hit.ai.update(); }],
];

const py = JSON.parse(fs.readFileSync("test/fixtures/bench_projectile_py.json", "utf8"));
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
