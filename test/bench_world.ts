/**
 * Time World.update with about 200 active objects.
 * Warm-up is discarded. Iteration count matches test/bench_world.py.
 * Run via npm run bench, which writes test/fixtures/bench_world_py.json first.
 *
 * Soldiers walk and projectiles fly. Target checks stay off so the timed
 * section is the world loop.
 */

import fs from "node:fs";

import { AISquad } from "../code/ai/ai_squad.js";
import { World } from "../code/engine/world.js";
import * as world_builder from "../code/engine/world_builder.js";
import * as random from "../code/ts_compat/random.js";

const WARMUP = 5;
const N_UPDATE = 40;
const N_HUMANS = 180;
const N_SHOTS = 20;

function build(): any {
    random.seed(92001);
    const world = new World();
    const humans = [];
    for (let i = 0; i < N_HUMANS; i++) {
        const coords = [(i % 45) * 4, Math.floor(i / 45) * 4];
        const human = world_builder.spawn_object(world, coords, "german_soldier", false);
        human.wo_start();
        humans.push(human);
    }
    for (let i = 0; i < N_SHOTS; i++) {
        const shot = world_builder.spawn_object(world, [8000, i * 15], "projectile", false);
        shot.ai.projectile_type = "9mm_124";
        shot.ai.speed = 120;
        shot.ai.maxTime = 100;
        shot.heading = [1, 0];
        shot.rotation_angle = 90;
        shot.wo_start();
    }
    world.process_add_remove_queue();

    const squad = new AISquad(world);
    squad.faction = "german";
    squad.faction_tactical = world.tactical_ai["german"];
    for (const human of humans) {
        squad.add_to_squad(human);
        human.ai.switch_task_move_to_location(
            [human.world_coords[0] + 400, human.world_coords[1]], null
        );
        human.ai.memory["task_move_to_location"]["last_think_time"] = 1.0e9;
        human.ai.memory["task_move_to_location"]["think_interval"] = 1.0e9;
        human.ai.last_target_eval_time = 1.0e9;
        human.ai.target_eval_rate = 1.0e9;
        human.ai.last_building_check_time = 1.0e9;
        human.ai.building_check_rate = 1.0e9;
        human.ai.last_terrain_check_time = 1.0e9;
        human.ai.terrain_check_rate = 1.0e9;
    }
    squad.squad_leader = humans[0];
    world.tactical_ai["german"].squads.push(squad);
    world.player_spawn_faction = "german";
    world.spawn_player();
    return world;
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

const world = build();
const active = world.grid_manager.get_all_wo_update().length;
const seconds = bench(() => {
    world.update(0.05, 60);
}, N_UPDATE);

const py = JSON.parse(fs.readFileSync("test/fixtures/bench_world_py.json", "utf8"));
const py_s = py.seconds["world.update"];
const speedup = py_s / seconds;
const lines = [
    "function | iters | python_s | ts_s | speedup",
    "world.update | " + N_UPDATE + " | " + py_s.toFixed(4) + " | " + seconds.toFixed(4) + " | " + speedup.toFixed(2) + "x",
    "active objects: " + active,
];
console.log(lines.join("\n"));
