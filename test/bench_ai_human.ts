/**
 * Time AIHuman.update for a walking soldier and for the think loop.
 * Warm-up is discarded. Iteration counts match test/bench_ai_human.py.
 * Run via npm run bench, which writes test/fixtures/bench_ai_human_py.json first.
 *
 * world.py is not ported. The fake world is the same stand-in the Python
 * bench uses.
 */

import fs from "node:fs";

import { AISquad } from "../code/ai/ai_squad.js";
import * as world_builder from "../code/engine/world_builder.js";
import * as random from "../code/ts_compat/random.js";

const WARMUP = 200;
const N_WALK = 20000;
const N_THINK = 8000;

class BenchWorld {
    world_seconds: number;
    time_passed_seconds: number;
    add_queue: any[];
    remove_queue: any[];
    text_queue: any[];
    world_areas: any[];
    scale: number;
    helmet_bounces: number;
    body_armor_bounces: number;
    friendly_fire: boolean;
    weapon_use: Record<string, number>;
    player: any;
    grid_manager: BenchWorld;
    world_menu: any;
    grid: any;

    constructor() {
        this.world_seconds = 10;
        this.time_passed_seconds = 0.05;
        this.add_queue = [];
        this.remove_queue = [];
        this.text_queue = [];
        this.world_areas = [];
        this.scale = 1;
        this.helmet_bounces = 0;
        this.body_armor_bounces = 0;
        this.friendly_fire = false;
        this.weapon_use = {};
        this.player = { world_coords: [100000, 100000] };
        this.grid_manager = this;
        this.world_menu = { active_menu: null, menu_state: "none" };
        this.grid = {
            last_gun_fired: -1000,
            terrain: 0,
            wo_objects_building: [],
            wo_objects_gun: [],
            wo_objects_vehicle: [],
            wo_objects_container: [],
            wo_objects_furniture: [],
            wo_objects_human: [],
            get_terrain_type: (_coords: any) => 0,
        };
    }

    generate_ignore_list(obj: any): any[] {
        if (obj === null) {
            return [];
        }
        return [obj];
    }

    check_object_exists(obj: any): boolean {
        return obj !== null && obj !== undefined;
    }

    get_closest_vehicle(_human: any, _max_distance: any): any {
        return null;
    }

    get_closest_object(_coords: any, _candidates: any, _max_distance: any): any {
        return null;
    }

    get_objects_within_range(_coords: any, _objects: any, _max_distance: any): any[] {
        return [];
    }

    get_grid_squares_near_world_coords(_coords: any, _distance: any): any[] {
        return [];
    }

    get_objects_from_grid_squares_near_world_coords(_coords: any, _distance: any, _humans: any, _vehicles: any): any[] {
        return [];
    }

    get_objects_from_all_grid_squares(_humans: any, _vehicles: any): any[] {
        return [];
    }
}

function make_human(seed: number, kind: string): any {
    random.seed(seed);
    const world = new BenchWorld();
    const human = world_builder.spawn_object(world, [0, 0], kind, false);
    human.grid_square = world.grid;
    const squad = new AISquad(world);
    squad.faction = "german";
    squad.faction_tactical = {
        hostile_factions: ["soviet"],
        allied_humans: [],
        spawn_location: [0, 0],
        squads: [],
    };
    squad.members.push(human);
    human.ai.squad = squad;
    squad.squad_leader = human;
    return human;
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

const walker = make_human(91001, "german_kar98k");
walker.ai.switch_task_move_to_location([5000, 0], null);
walker.ai.memory["task_move_to_location"]["last_think_time"] = 1.0e9;
const thinker = make_human(91002, "german_kar98k");

const jobs: [string, number, () => void][] = [
    ["ai_human.update_walk", N_WALK, () => {
        walker.world.world_seconds += 0.05;
        walker.ai.update();
    }],
    ["ai_human.update_think", N_THINK, () => {
        thinker.world.world_seconds += 0.05;
        thinker.ai.update();
    }],
];

const py = JSON.parse(fs.readFileSync("test/fixtures/bench_ai_human_py.json", "utf8"));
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
