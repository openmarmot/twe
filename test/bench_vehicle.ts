/**
 * Time AIVehicle.update. Warm-up is discarded. Iteration counts match
 * test/bench_vehicle.py. Run via npm run bench, which writes
 * test/fixtures/bench_vehicle_py.json first.
 *
 * world.py is not ported. The stand-in supplies the clock, the air density,
 * and the queues update() writes.
 */

import fs from "node:fs";
import * as world_builder from "../code/engine/world_builder.js";
import * as random from "../code/ts_compat/random.js";

const WARMUP = 2000;
const N = 5000;

class BenchWorld {
    time_passed_seconds: number;
    world_seconds: number;
    air_density: number;
    hit_markers: boolean;
    add_queue: any[];
    remove_queue: any[];
    fires: any[];
    explosions: any[];

    constructor() {
        this.time_passed_seconds = 0.05;
        this.world_seconds = 0.0;
        this.air_density = 1.225;
        this.hit_markers = false;
        this.add_queue = [];
        this.remove_queue = [];
        this.fires = [];
        this.explosions = [];
    }

    create_fire(): null {
        return null;
    }

    create_explosion(): null {
        return null;
    }
}

class Grid {
    visible: boolean;

    constructor() {
        this.visible = true;
    }

    get_terrain_type(): number {
        return 0;
    }
}

function make_vehicle(): any {
    // spawn draws random numbers. seed so the bench vehicle matches a fixed build.
    random.seed(1);
    const world = new BenchWorld();
    const vehicle = world_builder.spawn_object(world, [0, 0], "soviet_t34_76_model_1943", false);
    vehicle.grid_square = new Grid();
    for (const tank of vehicle.ai.fuel_tanks) {
        if (tank.ai.inventory.length > 0) {
            tank.ai.inventory[0].volume = 1.0e12;
        }
    }
    vehicle.ai.electrical_system_functioning = true;
    vehicle.ai.handle_start_engines();
    vehicle.ai.throttle = 1;
    vehicle.ai.throttle_zero = false;
    vehicle.ai.wheel_steering = 0.4;
    for (let i = 0; i < 120; i++) {
        world.world_seconds += world.time_passed_seconds;
        vehicle.ai.update();
        world.add_queue = [];
    }
    return vehicle;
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

const vehicle = make_vehicle();

function step(): void {
    vehicle.world.world_seconds += vehicle.world.time_passed_seconds;
    vehicle.ai.update();
}

const py = JSON.parse(fs.readFileSync("test/fixtures/bench_vehicle_py.json", "utf8"));
const seconds = bench(step, N);
const py_s = py.seconds["ai_vehicle.update"];
const speedup = py_s / seconds;
console.log(
    "function | iters | python_s | ts_s | speedup\n"
    + "ai_vehicle.update | " + N + " | " + py_s.toFixed(4) + " | " + seconds.toFixed(4) + " | " + speedup.toFixed(2) + "x"
);
