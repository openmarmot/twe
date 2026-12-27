/**
 * Runtime semantics for the AIHuman hot path after the py_* cleanup.
 *
 * Empty lists stay false. A stored false is still present. Coordinate math
 * stays numeric. Journal scan walks backward without reversing the list.
 * Half-to-even rounding and the float mark on blood pressure stay put.
 */

import assert from "node:assert/strict";
import { test } from "node:test";

import { AIHuman } from "../code/ai/ai_human.js";
import * as log from "../code/engine/log.js";
import * as world_builder from "../code/engine/world_builder.js";
import { py_is_float_field } from "../code/ts_compat/py_runtime.js";
import * as random from "../code/ts_compat/random.js";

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
    mechanic_fixes: number;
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
        this.mechanic_fixes = 0;
        this.player = { world_coords: [100000, 100000], is_player: true };
        this.grid_manager = this;
        this.world_menu = { active_menu: null, menu_state: "none" };
        this.grid = {
            last_gun_fired: -1000,
            terrain: 0,
            grid_size: 500,
            center: [0, 0],
            wo_objects_building: [],
            wo_objects_gun: [],
            wo_objects_vehicle: [],
            wo_objects_container: [],
            wo_objects_furniture: [],
            wo_objects_human: [],
            get_terrain_type: () => 0,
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

    get_closest_vehicle(): any {
        return null;
    }

    get_closest_object(): any {
        return null;
    }

    get_objects_within_range(): any[] {
        return [];
    }

    get_grid_squares_near_world_coords(): any[] {
        return [];
    }

    get_objects_from_grid_squares_near_world_coords(): any[] {
        return [];
    }

    get_objects_from_all_grid_squares(): any[] {
        return [];
    }
}

function make_human(): any {
    random.seed(91001);
    const world = new BenchWorld();
    const human = world_builder.spawn_object(world, [0, 0], "german_kar98k", false);
    human.grid_square = world.grid;
    human.is_player = false;
    const squad: any = {
        faction: "german",
        members: [human],
        squad_leader: human,
        max_distance_human: 400,
        faction_tactical: {
            hostile_factions: ["soviet"],
            allied_humans: [],
            spawn_location: [0, 0],
            squads: [],
        },
    };
    human.ai.squad = squad;
    return human;
}

test("empty lists, falsy dict values, indexing, and soldier tasks", () => {
    const human = make_human();
    const ai: AIHuman = human.ai;

    assert.equal(ai.get_target(true, true), null);
    const infantry = { is_human: true, name: "rifleman", world_coords: [20, 0] };
    const soft_vehicle = {
        is_human: false,
        name: "truck",
        world_coords: [40, 0],
        ai: { passenger_compartment_armor: { right: [1, 0] } },
    };
    ai.human_targets = [infantry];
    ai.vehicle_targets = [soft_vehicle];
    assert.equal(ai.get_target(true, false), soft_vehicle);
    assert.equal(ai.vehicle_targets.length, 0);
    assert.deepEqual(ai.human_targets, [infantry]);
    assert.equal(ai.get_target(false, true), infantry);
    assert.equal(ai.human_targets.length, 0);

    const first = { ai: { blood_pressure: 40 }, world_coords: [3, 0] };
    const last = { ai: { blood_pressure: 40 }, world_coords: [3, 0] };
    const wounded = [first, last];
    human.world.medic_heals = 0;
    ai.switch_task_medic(wounded);
    ai.update_task_medic();
    assert.equal(last.ai.blood_pressure, 55);
    assert.equal(first.ai.blood_pressure, 40);
    assert.deepEqual(ai.memory["task_medic"]["wounded_humans"], [first]);
    assert.deepEqual(wounded, [first]);

    const crate_a = { name: "crate-a" };
    const crate_b = { name: "crate-b" };
    const queue = [crate_a, crate_b];
    ai.switch_task_loot_container(crate_a, [], false);
    assert.equal(ai.memory["current_task"], "task_medic");
    ai.switch_task_loot_container(crate_a, queue, false);
    assert.notEqual(ai.memory["task_loot_container"]["containers"], queue);
    queue.pop();
    assert.deepEqual(ai.memory["task_loot_container"]["containers"], [crate_a, crate_b]);
    assert.equal(ai.memory["task_loot_container"]["container"], crate_a);

    ai.switch_task_move_to_location([500, 0], null, false);
    assert.equal(Object.prototype.hasOwnProperty.call(ai.memory["task_move_to_location"], "is_retreat"), true);
    assert.equal(ai.memory["task_move_to_location"]["is_retreat"], false);
    assert.equal(ai.is_retreating_on_foot(), false);
    ai.memory["task_move_to_location"]["is_retreat"] = true;
    assert.equal(ai.is_retreating_on_foot(), true);
    delete ai.memory["task_move_to_location"]["is_retreat"];
    assert.equal(ai.is_retreating_on_foot(), false);

    const journal = ["1.0: first", "not-a-time", "8.0: kept"];
    const journal_before = journal.slice();
    ai.journal = journal;
    human.world.world_seconds = 10;
    assert.equal(ai.get_recent_journal_entry(5), "8.0: kept");
    assert.deepEqual(journal, journal_before);
    ai.journal = [];
    assert.equal(ai.get_recent_journal_entry(5), null);

    const dup = { name: "bandages" };
    const other = { name: "bread" };
    ai.inventory = [dup, other, dup];
    ai.event_remove_inventory(dup);
    assert.deepEqual(ai.inventory, [other, dup]);
    const before_log = log.data_log.length;
    ai.event_remove_inventory({ name: "missing" });
    const removed = log.data_log.slice(before_log);
    assert.ok(removed.some((row) => String(row.data).indexOf("object is not in inventory: missing") !== -1));

    ai.handle_event("speak", ["ask to upgrade gear"]);
    ai.handle_event("speak", ["nope"]);
    const spoken = log.data_log.slice(before_log);
    assert.ok(spoken.some((row) => String(row.data).indexOf("speak inscruction: nope not handled") !== -1));

    const far = { world_coords: [100, 0] };
    const near = { world_coords: [10, 0] };
    const squares = [{ wo_objects_container: [far, near] }];
    human.world.get_grid_squares_near_world_coords = () => squares;
    const ordered = ai.containers_within([0, 0], 1000);
    assert.equal(ordered[0], near);
    assert.equal(ordered[1], far);
    assert.equal(squares[0].wo_objects_container[0], far);

    human.world.get_grid_squares_near_world_coords = () => [];
    human.grid_square.grid_size = 40;
    random.seed(3);
    const fled = ai.get_civilian_flee_destination();
    assert.equal(typeof fled[0], "number");
    assert.equal(typeof fled[1], "number");
    assert.ok(Number.isFinite(fled[0]));

    const weapon = ai.primary_weapon;
    weapon.ai.damaged = true;
    assert.deepEqual(ai.calculate_engagement(weapon, { is_vehicle: false, world_coords: [30, 0] }), [false, "weapon damaged"]);
    weapon.ai.damaged = false;
    weapon.ai.action_jammed = false;
    const saved_rounds = weapon.ai.magazine.ai.projectiles;
    weapon.ai.magazine.ai.projectiles = [];
    assert.deepEqual(ai.calculate_engagement(weapon, { is_vehicle: false, world_coords: [30, 0] }), [false, "no ammo"]);
    weapon.ai.magazine.ai.projectiles = saved_rounds;
    const range = weapon.ai.range;
    weapon.ai.range = 5;
    assert.deepEqual(ai.calculate_engagement(weapon, { is_vehicle: false, world_coords: [30, 0] }), [false, "out of range"]);
    weapon.ai.range = range;
    assert.deepEqual(ai.calculate_engagement(weapon, { is_vehicle: false, world_coords: [30, 0] }), [true, ""]);

    const gun: any = {
        world_builder_identity: "test_gun",
        ai: { magazine: { ai: { projectiles: [{}, {}, {}] } } },
    };
    const holder: any = { is_vehicle: false, ai: { inventory: [] } };
    assert.deepEqual(ai.check_ammo(gun, holder), [3, 0, 0]);
    gun.ai.multi_barrel = false;
    gun.ai.rounds_loaded = () => 9;
    assert.deepEqual(ai.check_ammo(gun, holder), [3, 0, 0]);
    gun.ai.multi_barrel = true;
    assert.deepEqual(ai.check_ammo(gun, holder), [9, 0, 0]);
    gun.ai.magazine.ai.projectiles = [];
    gun.ai.multi_barrel = false;
    assert.equal(ai.weapon_is_useful(gun), false);

    const [adjusted, calculated_range] = ai.calculate_human_accuracy([100, 40], 450, weapon);
    assert.equal(typeof adjusted[0], "number");
    assert.equal(typeof adjusted[1], "number");
    assert.equal(typeof calculated_range, "number");
    assert.ok(adjusted[0] !== adjusted[0] + "");

    human.world_coords = [0, 0];
    human.world.world_seconds = 10;
    ai.collision_log = [];
    ai.event_collision({
        is_projectile: true,
        name: "bullet",
        rotation_angle: 0,
        ai: {
            projectile_type: "9mm_124",
            starting_coords: [1.25, 0],
            shooter: { is_human: false, name: "rifle", ai: { primary_weapon: null } },
        },
    });
    assert.equal(ai.collision_log[0], "hit by 9mm_124 projectile at a distance of 1.2 from rifle");
    ai.collision_log = [];
    ai.event_collision({
        is_projectile: true,
        name: "bullet",
        rotation_angle: 0,
        ai: {
            projectile_type: "9mm_124",
            starting_coords: [1.35, 0],
            shooter: { is_human: false, name: "rifle", ai: { primary_weapon: null } },
        },
    });
    assert.equal(ai.collision_log[0], "hit by 9mm_124 projectile at a distance of 1.4 from rifle");

    ai.prone = true;
    ai.collision_log = [];
    random.seed(1);
    ai.event_collision({
        is_projectile: true,
        ai: { projectile_type: "shrapnel", starting_coords: [1.25, 0], shooter: null },
    });
    assert.deepEqual(ai.collision_log, ["shrapnel passed over"]);

    const marked = make_human();
    assert.equal(py_is_float_field(marked.ai, "blood_pressure"), false);
    marked.ai.event_explosion(10);
    assert.equal(py_is_float_field(marked.ai, "blood_pressure"), false);
    assert.equal(marked.ai.blood_pressure, 90);
    const fractional = make_human();
    fractional.ai.event_explosion(10.5);
    assert.equal(py_is_float_field(fractional.ai, "blood_pressure"), true);
    assert.equal(fractional.ai.blood_pressure, 89.5);
    const prone = make_human();
    prone.ai.prone = true;
    prone.ai.event_explosion(40);
    assert.equal(py_is_float_field(prone.ai, "blood_pressure"), true);
    assert.equal(prone.ai.blood_pressure, 80);
    assert.equal(prone.ai.prone, true);

    const walker = make_human();
    walker.ai.switch_task_move_to_location([5000, 0], null);
    walker.ai.memory["task_move_to_location"]["last_think_time"] = 1.0e9;
    const x0 = walker.world_coords[0];
    for (let i = 0; i < 30; i++) {
        walker.world.world_seconds += 0.05;
        walker.ai.update();
    }
    assert.equal(walker.ai.memory["current_task"], "task_move_to_location");
    assert.ok(walker.world_coords[0] > x0);
    assert.equal(py_is_float_field(walker.ai, "hunger"), true);
    assert.equal(py_is_float_field(walker.ai, "thirst"), true);

    const thinker = make_human();
    assert.equal(thinker.ai.memory["current_task"], "none");
    thinker.ai.update();
    assert.equal(thinker.ai.memory["current_task"] === "none", false);

    const dying = make_human();
    dying.ai.primary_weapon = null;
    dying.ai.large_pickup = null;
    const buddy = { ai: { morale: 50 } };
    dying.ai.squad.members = [dying, buddy, dying];
    dying.ai.squad.squad_leader = dying;
    dying.ai.collision_log = ["first hit", "last hit"];
    dying.ai.journal = ["1.0: alive"];
    dying.ai.blood_pressure = 0;
    const printed: string[] = [];
    const original_log = console.log;
    console.log = (...args: any[]) => {
        printed.push(args.map((arg) => String(arg)).join(" "));
    };
    try {
        dying.ai.update_health();
    } finally {
        console.log = original_log;
    }
    assert.ok(printed.some((line) => line.indexOf("Last collision: last hit") !== -1));
    assert.ok(printed.some((line) => line === "=".repeat(40) + "\n"));
    assert.deepEqual(dying.ai.journal, ["1.0: alive"]);
    assert.deepEqual(dying.ai.squad.members, [buddy, dying]);
    assert.equal(buddy.ai.morale, 40);
    assert.equal(dying.ai.squad.squad_leader, null);
    assert.equal(dying.world.remove_queue[dying.world.remove_queue.length - 1], dying);

    const fallen = make_human();
    const successor = make_human();
    successor.world = fallen.world;
    successor.grid_square = fallen.grid_square;
    const shared: any = {
        faction: "german",
        members: [fallen, successor],
        squad_leader: fallen,
        saved_leader_orders: null,
        max_distance_human: 400,
        faction_tactical: fallen.ai.squad.faction_tactical,
    };
    fallen.ai.squad = shared;
    successor.ai.squad = shared;
    const remaining = {
        order_defend_area: true,
        order_move_to_location: false,
        world_coords: [120, 40],
        world_area: { is_contested: false, name: "ridge" },
    };
    fallen.ai.switch_task_squad_leader(remaining);
    fallen.ai.primary_weapon = null;
    fallen.ai.large_pickup = null;
    fallen.ai.blood_pressure = 0;
    const quiet = console.log;
    console.log = () => {};
    try {
        fallen.ai.update_health();
    } finally {
        console.log = quiet;
    }
    assert.equal(shared.squad_leader, null);
    assert.deepEqual(shared.saved_leader_orders, [remaining]);

    successor.ai.update_task_think();
    assert.equal(shared.squad_leader, successor);
    assert.equal(successor.ai.memory["current_task"], "task_squad_leader");
    assert.deepEqual(successor.ai.memory["task_squad_leader"]["orders"], [remaining]);
    assert.equal(shared.saved_leader_orders, null);
});
