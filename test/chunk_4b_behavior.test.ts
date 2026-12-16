/**
 * Behavior parity for AIHuman.
 *
 * Fixtures come from test/generate_chunk_4b_behavior.py. Each scenario uses
 * the same seed and the same fake world. Compared fields are task, memory
 * keys, position, health, inventory, journal, and the objects spawned into
 * the fake world's queues.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

import { AISquad } from "../code/ai/ai_squad.js";
import * as math_2d from "../code/engine/math_2d.js";
import * as name_gen from "../code/engine/name_gen.js";
import { TacticalOrder } from "../code/engine/tactical_order.js";
import { VehicleOrder } from "../code/engine/vehicle_order.js";
import * as world_builder from "../code/engine/world_builder.js";
import * as random from "../code/ts_compat/random.js";

const fixture = JSON.parse(fs.readFileSync("test/fixtures/chunk_4b_behavior.json", "utf8"));

function near(actual: number, expected: number): boolean {
    if (Object.is(actual, expected)) {
        return true;
    }
    if (Number.isNaN(actual) && Number.isNaN(expected)) {
        return true;
    }
    const diff = Math.abs(actual - expected);
    const scale = Math.max(Math.abs(actual), Math.abs(expected), 1);
    return diff <= 1e-6 || diff <= 1e-9 * scale;
}

function deepEqual(actual: any, expected: any, path: string): void {
    if (typeof expected === "number" || typeof actual === "number") {
        assert.equal(typeof actual, "number", path);
        assert.ok(near(Number(actual), Number(expected)), path + " " + actual + " vs " + expected);
        return;
    }
    if (expected === null || expected === undefined) {
        assert.equal(actual ?? null, null, path);
        return;
    }
    if (Array.isArray(expected)) {
        assert.ok(Array.isArray(actual), path + " expected array");
        assert.equal(actual.length, expected.length, path + " length");
        for (let i = 0; i < expected.length; i++) {
            deepEqual(actual[i], expected[i], path + "[" + i + "]");
        }
        return;
    }
    if (typeof expected === "object") {
        const actualKeys = Object.keys(actual).sort();
        const expectedKeys = Object.keys(expected).sort();
        assert.deepEqual(actualKeys, expectedKeys, path + " keys");
        for (const key of expectedKeys) {
            deepEqual(actual[key], expected[key], path + "." + key);
        }
        return;
    }
    assert.deepEqual(actual, expected, path);
}

class FakeGridManager {
    near_squares: any[];
    near_humans: any[];
    near_vehicles: any[];

    constructor() {
        this.near_squares = [];
        this.near_humans = [];
        this.near_vehicles = [];
    }

    get_grid_squares_near_world_coords(_coords: any, _distance: any): any[] {
        return this.near_squares;
    }

    get_objects_from_grid_squares_near_world_coords(_coords: any, _distance: any, humans: any, vehicles: any): any[] {
        if (humans) {
            return this.near_humans.slice();
        }
        if (vehicles) {
            return this.near_vehicles.slice();
        }
        return [];
    }

    get_objects_from_all_grid_squares(_humans: any, _vehicles: any): any[] {
        return [];
    }
}

class FakeGrid {
    last_gun_fired: number;
    terrain: number;
    wo_objects_building: any[];
    wo_objects_gun: any[];
    wo_objects_vehicle: any[];
    wo_objects_container: any[];
    wo_objects_furniture: any[];
    wo_objects_human: any[];
    grid_size: number;
    center: number[];

    constructor() {
        this.last_gun_fired = -1000;
        this.terrain = 0;
        this.wo_objects_building = [];
        this.wo_objects_gun = [];
        this.wo_objects_vehicle = [];
        this.wo_objects_container = [];
        this.wo_objects_furniture = [];
        this.wo_objects_human = [];
        this.grid_size = 500;
        this.center = [0, 0];
    }

    get_terrain_type(_coords: any): number {
        return this.terrain;
    }
}

class FakeWorld {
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
    medic_heals: number;
    mechanic_fixes: number;
    player: any;
    grid_manager: FakeGridManager;
    world_menu: any;
    grid: FakeGrid;

    constructor() {
        this.world_seconds = 10;
        this.time_passed_seconds = 1;
        this.add_queue = [];
        this.remove_queue = [];
        this.text_queue = [];
        this.world_areas = [];
        this.scale = 1;
        this.helmet_bounces = 0;
        this.body_armor_bounces = 0;
        this.friendly_fire = false;
        this.weapon_use = {};
        this.medic_heals = 0;
        this.mechanic_fixes = 0;
        this.player = { world_coords: [100000, 100000], is_player: true };
        this.grid_manager = new FakeGridManager();
        this.world_menu = { active_menu: null, menu_state: "none" };
        this.grid = new FakeGrid();
    }

    generate_ignore_list(obj: any): any[] {
        if (obj === null) {
            return [];
        }
        return [obj];
    }

    check_object_exists(obj: any): boolean {
        return obj !== null && obj !== undefined && !obj.removed;
    }

    get_closest_vehicle(_human: any, _max_distance: any): any {
        return null;
    }

    get_closest_object(coords: any, candidates: any, max_distance: any): any {
        let best: any = null;
        let best_d = max_distance;
        for (const obj of candidates) {
            const distance = math_2d.get_distance(coords, obj.world_coords);
            if (distance < best_d) {
                best = obj;
                best_d = distance;
            }
        }
        return best;
    }

    get_objects_within_range(coords: any, objects: any, max_distance: any): any[] {
        const found = [];
        for (const obj of objects) {
            if (math_2d.get_distance(coords, obj.world_coords) <= max_distance) {
                found.push(obj);
            }
        }
        return found;
    }
}

function reset_names(): void {
    random.seed(77001);
    name_gen.german_draw.length = 0;
    name_gen.soviet_draw.length = 0;
    name_gen.polish_draw.length = 0;
    name_gen.refill(name_gen.german_draw, name_gen.german_names);
    name_gen.refill(name_gen.soviet_draw, name_gen.soviet_names);
    name_gen.refill(name_gen.polish_draw, name_gen.polish_names);
}

function attach(human: any, world: FakeWorld, faction: string): any {
    human.world = world;
    human.world_coords = [0, 0];
    human.grid_square = world.grid;
    const squad = new AISquad(world);
    squad.faction = faction;
    squad.faction_tactical = {
        hostile_factions: faction === "german" ? ["soviet"] : ["german"],
        allied_humans: [],
        spawn_location: [0, 0],
        squads: [],
    };
    squad.members.push(human);
    human.ai.squad = squad;
    squad.squad_leader = human;
    return squad;
}

function spawn(world: FakeWorld, kind: string, coords: number[]): any {
    const obj = world_builder.spawn_object(world, coords, kind, false);
    obj.grid_square = world.grid;
    return obj;
}

function view(human: any): any {
    const ai = human.ai;
    const weapon = ai.primary_weapon;
    let mag_rounds: any = null;
    let rounds_fired: any = null;
    if (weapon !== null && weapon.ai.magazine !== null) {
        mag_rounds = weapon.ai.magazine.ai.projectiles.length;
        rounds_fired = weapon.ai.rounds_fired;
    }
    return {
        name: human.name,
        coords: [human.world_coords[0], human.world_coords[1]],
        rotation: human.rotation_angle,
        task: Object.prototype.hasOwnProperty.call(ai.memory, "current_task") ? ai.memory["current_task"] : null,
        memory_keys: Object.keys(ai.memory).sort(),
        blood: ai.blood_pressure,
        bleeding: ai.bleeding,
        morale: ai.morale,
        fatigue: ai.fatigue,
        hunger: ai.hunger,
        thirst: ai.thirst,
        prone: ai.prone,
        terrain: ai.terrain,
        in_building: ai.in_building,
        primary: weapon === null ? null : weapon.world_builder_identity,
        throwable: ai.throwable === null ? null : ai.throwable.world_builder_identity,
        antitank: ai.antitank === null ? null : ai.antitank.world_builder_identity,
        inventory: ai.inventory.map((item: any) => item.world_builder_identity),
        journal: ai.journal.slice(),
        burst: ai.current_burst,
        last_shot: ai.last_shot_time,
        speed: ai.get_calculated_speed(),
        mag_rounds: mag_rounds,
        rounds_fired: rounds_fired,
        queue: human.world.add_queue.map((item: any) => item.world_builder_identity),
        remove: human.world.remove_queue.map((item: any) => item.world_builder_identity),
        text: human.world.text_queue.slice(),
    };
}

function tick(human: any, n: number, step = 1): any[] {
    const frames = [];
    for (let i = 0; i < n; i++) {
        human.world.world_seconds += step;
        human.ai.update();
        frames.push(view(human));
    }
    return frames;
}

function scenario_think(): any {
    random.seed(81001);
    const world = new FakeWorld();
    const human = spawn(world, "german_kar98k", [0, 0]);
    attach(human, world, "german");
    const building = {
        world_coords: [40, 0],
        collision_radius: 30,
        name: "shed",
        is_building: true,
    };
    world.grid.wo_objects_building.push(building);
    return { start_task: "none", frames: tick(human, 12, 1) };
}

function scenario_move(): any {
    random.seed(81002);
    const world = new FakeWorld();
    const human = spawn(world, "german_soldier", [0, 0]);
    attach(human, world, "german");
    human.ai.switch_task_move_to_location([80, 0], null);
    return { frames: tick(human, 8, 1) };
}

function scenario_pickup_and_equip(): any {
    random.seed(81003);
    const world = new FakeWorld();
    const human = spawn(world, "german_soldier", [0, 0]);
    attach(human, world, "german");
    const gun = spawn(world, "kar98k", [3, 0]);
    const mag = spawn(world, "kar98k_magazine", [3, 1]);
    human.ai.switch_task_pickup_objects([gun, mag]);
    const frames = [];
    for (let i = 0; i < 4; i++) {
        human.world.world_seconds += 1;
        human.ai.update();
        frames.push(view(human));
    }
    return { frames: frames };
}

function scenario_fire(): any {
    random.seed(81004);
    const world = new FakeWorld();
    const human = spawn(world, "german_kar98k", [0, 0]);
    attach(human, world, "german");
    const enemy = spawn(world, "soviet_soldier", [200, 0]);
    attach(enemy, world, "soviet");
    const weapon = human.ai.primary_weapon;
    world_builder.load_magazine(world, weapon.ai.magazine, null, false);
    const before = weapon.ai.magazine.ai.projectiles.length;
    human.ai.fire(weapon, enemy);
    const fired = view(human);
    fired["before_rounds"] = before;
    return fired;
}

function scenario_reload(): any {
    random.seed(81005);
    const world = new FakeWorld();
    const human = spawn(world, "german_kar98k", [0, 0]);
    attach(human, world, "german");
    const weapon = human.ai.primary_weapon;
    weapon.ai.magazine.ai.projectiles = [];
    human.ai.switch_task_reload(weapon);
    human.world.world_seconds += weapon.ai.reload_speed + 1;
    human.ai.update_task_reload();
    return view(human);
}

function scenario_hit_and_medical(): any {
    random.seed(81006);
    const world = new FakeWorld();
    const human = spawn(world, "german_kar98k", [0, 0]);
    attach(human, world, "german");
    const projectile = {
        rotation_angle: 90,
        ai: { projectile_type: "9mm_124" },
    };
    human.ai.calculate_projectile_damage(projectile, 40);
    const hit = view(human);
    let medical: any = null;
    for (const item of human.ai.inventory.slice()) {
        if (item.is_medical) {
            medical = item;
            break;
        }
    }
    human.ai.use_medical_object(medical);
    const healed = view(human);
    return { hit: hit, healed: healed };
}

function scenario_grenade(): any {
    random.seed(81007);
    const world = new FakeWorld();
    const human = spawn(world, "german_kar98k", [0, 0]);
    attach(human, world, "german");
    human.ai.throw([120, 40]);
    let thrown: any = null;
    if (human.ai.throwable === null) {
        for (const item of human.world.add_queue) {
            if (item.is_grenade || item.is_throwable) {
                thrown = {
                    id: item.world_builder_identity,
                    coords: [item.world_coords[0], item.world_coords[1]],
                    rotation: item.rotation_angle,
                    heading: [item.heading[0], item.heading[1]],
                    flight: item.ai.max_flight_time === undefined ? null : item.ai.max_flight_time,
                };
                break;
            }
        }
    }
    return { human: view(human), thrown: thrown };
}

function scenario_vehicle(): any {
    random.seed(81008);
    const world = new FakeWorld();
    const human = spawn(world, "german_kar98k", [0, 0]);
    attach(human, world, "german");
    const vehicle: any = {
        world_coords: [4, 0],
        name: "kubel",
        is_vehicle: true,
        removed: false,
        grid_square: world.grid,
    };
    const roles = [];
    const specs = [
        ["driver", true, false, false],
        ["passenger", false, false, true],
    ];
    for (const spec of specs) {
        roles.push({
            role_name: spec[0],
            role_occupied: false,
            human: null,
            is_driver: spec[1],
            is_gunner: spec[2],
            is_passenger: spec[3],
            is_commander: false,
            seat_visible: true,
            vehicle: vehicle,
            turret: null,
        });
    }
    vehicle.ai = {
        vehicle_crew: roles,
        vehicle_disabled: false,
        is_transport: true,
        requires_afv_training: false,
        brake_power: 0,
        inventory: [],
        ammo_rack: [],
        current_speed: 0,
        check_if_vehicle_is_full: () => {
            for (const role of roles) {
                if (!role.role_occupied) {
                    return false;
                }
            }
            return true;
        },
        update_child_position_rotation: () => {
            return null;
        },
    };
    vehicle.add_inventory = (item: any) => {
        vehicle.ai.inventory.push(item);
    };
    const order = new VehicleOrder();
    order.order_drive_to_coords = true;
    order.world_coords = [300, 0];
    human.ai.switch_task_enter_vehicle(vehicle, order);
    human.world.world_seconds += 1;
    human.ai.update();
    const entered = view(human);
    entered["role"] = null;
    if (Object.prototype.hasOwnProperty.call(human.ai.memory, "task_vehicle_crew")) {
        const role = human.ai.memory["task_vehicle_crew"]["vehicle_role"];
        entered["role"] = role === null ? null : role.role_name;
        entered["occupied"] = role === null ? null : role.role_occupied;
    }
    human.ai.switch_task_exit_vehicle();
    human.world.world_seconds += 1;
    human.ai.update();
    const left = view(human);
    return { entered: entered, left: left };
}

function scenario_squad_order(): any {
    random.seed(81009);
    const world = new FakeWorld();
    const human = spawn(world, "german_kar98k", [0, 0]);
    const squad = attach(human, world, "german");
    const other = spawn(world, "german_soldier", [20, 0]);
    other.ai.squad = squad;
    squad.members.push(other);
    const order = new TacticalOrder();
    order.order_move_to_location = true;
    order.world_coords = [500, 0];
    order.is_retreat = false;
    human.ai.give_squad_order(order);
    const ordered = view(human);
    ordered["order_count"] = human.ai.memory["task_squad_leader"]["orders"].length;
    ordered["order_coords"] = human.ai.memory["task_squad_leader"]["orders"][0].world_coords.slice();
    human.world.world_seconds += 1;
    human.ai.update();
    const after = view(human);
    return { ordered: ordered, after: after };
}

function scenario_extra(): any {
    random.seed(81010);
    const world = new FakeWorld();
    const human = spawn(world, "german_mp40_panzerfaust", [0, 0]);
    attach(human, world, "german");
    const apple = spawn(world, "green_apple", [0, 0]);
    human.ai.event_add_inventory(apple);
    human.ai.eat(apple);
    human.ai.prone_state_change();
    human.ai.prone_state_change();
    human.ai.handle_hit_with_flame();
    human.ai.handle_event("explosion", 25);
    human.ai.recently_fired();
    human.ai.wearing_camo_still();
    human.ai.morale_check();
    human.ai.in_vehicle();
    human.ai.is_retreating_on_foot();
    const enemy = spawn(world, "soviet_soldier", [300, 10]);
    attach(enemy, world, "soviet");
    human.ai.human_targets = [enemy];
    human.ai.calculate_engagement(human.ai.primary_weapon, enemy);
    human.ai.check_visibility(enemy, 300);
    human.ai.get_target(true, false);
    human.ai.containers_within([0, 0], 100);
    human.ai.find_weapon_in_grid_square();
    human.ai.weapon_is_useful(human.ai.primary_weapon);
    const ammo = human.ai.check_ammo(human.ai.primary_weapon, human);
    human.ai.check_ammo_bool(human.ai.primary_weapon, human);
    human.ai.add_journal_entry("note");
    human.ai.get_recent_journal_entry(300);
    human.ai.speak("status");
    if (human.ai.antitank !== null) {
        human.ai.launch_antitank([400, 0]);
    }
    human.ai.fire_player(human.ai.primary_weapon, [10, 0]);
    human.ai.switch_task_wait(3);
    human.ai.update_task_wait();
    human.world.world_seconds += 4;
    human.ai.update_task_wait();
    human.ai.switch_task_player_control();
    human.ai.update_task_player_control();
    human.ai.switch_task_think_idle();
    human.ai.update_task_think_idle();
    return {
        view: view(human),
        ammo: ammo.slice(),
        flame_blood: human.ai.blood_pressure,
    };
}

function scenario_engage(): any {
    random.seed(81011);
    const world = new FakeWorld();
    const human = spawn(world, "german_kar98k", [0, 0]);
    attach(human, world, "german");
    const enemy = spawn(world, "soviet_soldier", [100, 0]);
    attach(enemy, world, "soviet");
    enemy.ai.terrain = 2;
    enemy.ai.last_shot_time = -1000;
    enemy.ai.recent_noise_or_move = false;
    enemy.ai.in_building = false;
    const wall = { world_coords: [50, 0], collision_radius: 20, name: "wall", is_building: true };
    world_builder.load_magazine(world, human.ai.primary_weapon.ai.magazine, null, false);
    const checks: Record<string, any> = {
        hides_tree: human.ai.terrain_hides_human(enemy, true),
        hides_open: human.ai.terrain_hides_human({
            is_human: true,
            ai: {
                recently_fired: () => false,
                terrain: 0,
                wearing_camo_still: () => false,
            },
        }, true),
        visible_900: human.ai.check_visibility(enemy, 900),
        los_blocked: human.ai.has_line_of_sight(enemy, [wall]),
        los_clear: human.ai.has_line_of_sight(enemy, []),
    };
    const square = new FakeGrid();
    square.wo_objects_building.push(wall);
    world.grid_manager.near_squares = [square];
    world.grid_manager.near_humans = [enemy];
    human.ai.evaluate_targets(3000);
    checks["targets_behind_wall"] = human.ai.human_targets.length;
    human.ai.switch_task_engage_enemy(enemy);
    human.ai.memory["task_engage_enemy"]["last_think_time"] = 0;
    human.ai.memory["task_engage_enemy"]["think_interval"] = 0;
    human.world.world_seconds = 30;
    human.ai.update_task_engage_enemy();
    checks["after_think"] = view(human);
    if (human.ai.memory["current_task"] === "task_engage_enemy") {
        human.ai.memory["task_engage_enemy"]["last_think_time"] = human.world.world_seconds;
        human.ai.memory["task_engage_enemy"]["think_interval"] = 10;
        human.ai.update_task_engage_enemy();
    }
    checks["after_fire"] = view(human);

    random.seed(81012);
    const atWorld = new FakeWorld();
    const at = spawn(atWorld, "german_kar98k_panzerfaust", [0, 0]);
    attach(at, atWorld, "german");
    let kubel = spawn(atWorld, "german_kubelwagen", [400, 0]);
    kubel.ai.vehicle_disabled = false;
    kubel.ai.current_speed = 0;
    at.ai.switch_task_engage_enemy(kubel);
    at.ai.memory["task_engage_enemy"]["last_think_time"] = 0;
    at.ai.memory["task_engage_enemy"]["think_interval"] = 0;
    at.world.world_seconds = 40;
    at.ai.update_task_engage_enemy();
    checks["at_vehicle"] = view(at);
    checks["at_vehicle"]["disabled"] = kubel.ai.vehicle_disabled;

    random.seed(81013);
    const rifleWorld = new FakeWorld();
    const rifle = spawn(rifleWorld, "german_kar98k", [0, 0]);
    attach(rifle, rifleWorld, "german");
    rifle.ai.throwable = null;
    rifle.ai.antitank = null;
    kubel = spawn(rifleWorld, "german_kubelwagen", [500, 0]);
    kubel.ai.vehicle_disabled = false;
    kubel.ai.current_speed = 40;
    kubel.heading = [1, 0];
    world_builder.load_magazine(rifleWorld, rifle.ai.primary_weapon.ai.magazine, null, false);
    rifle.ai.switch_task_engage_enemy(kubel);
    rifle.ai.memory["task_engage_enemy"]["last_think_time"] = 0;
    rifle.ai.memory["task_engage_enemy"]["think_interval"] = 0;
    rifle.world.world_seconds = 40;
    rifle.ai.update_task_engage_enemy();
    checks["rifle_vehicle"] = view(rifle);
    return checks;
}

function scenario_out_of_ammo(): any {
    random.seed(81014);
    const world = new FakeWorld();
    const human = spawn(world, "german_kar98k", [0, 0]);
    const squad = attach(human, world, "german");
    human.ai.primary_weapon.ai.magazine.ai.projectiles = [];
    for (const item of human.ai.inventory) {
        if (item.is_gun_magazine) {
            item.ai.projectiles = [];
        }
    }
    const mate = spawn(world, "german_soldier", [40, 0]);
    mate.ai.squad = squad;
    squad.members.push(mate);
    const magazine = spawn(world, "kar98k_magazine", [40, 0]);
    world_builder.load_magazine(world, magazine, null, false);
    mate.ai.event_add_inventory(magazine);
    human.ai.switch_task_out_of_ammo();
    human.ai.update_task_out_of_ammo();
    const found = Object.prototype.hasOwnProperty.call(human.ai.memory, "task_get_object_from_human")
        ? human.ai.memory["task_get_object_from_human"]
        : null;
    const after_search = view(human);
    after_search["fetch_from"] = found === null ? null : found["human"].name;
    after_search["fetch_item"] = found === null ? null : found["object"].world_builder_identity;
    if (found !== null) {
        human.ai.update_task_get_object_from_human();
    }
    return { search: after_search, after_fetch: view(human) };
}

function scenario_medic(): any {
    random.seed(81015);
    const world = new FakeWorld();
    const medic = spawn(world, "german_medic", [0, 0]);
    attach(medic, world, "german");
    const patient = spawn(world, "german_soldier", [3, 0]);
    attach(patient, world, "german");
    patient.ai.blood_pressure = 40;
    patient.ai.bleeding = true;
    const wounded = medic.ai.get_nearby_wounded_humans([patient], 1000);
    medic.ai.switch_task_medic(wounded);
    medic.ai.update_task_medic();
    return {
        wounded: wounded.length,
        medic: view(medic),
        patient_blood: patient.ai.blood_pressure,
        patient_bleeding: patient.ai.bleeding,
        heals: world.medic_heals,
    };
}

function scenario_mechanic(): any {
    random.seed(81016);
    const world = new FakeWorld();
    const mech = spawn(world, "german_mechanic", [0, 0]);
    attach(mech, world, "german");
    const kubel = spawn(world, "german_kubelwagen", [4, 0]);
    kubel.grid_square = world.grid;
    world.grid.wo_objects_vehicle.push(kubel);
    kubel.ai.vehicle_disabled = true;
    kubel.ai.engines[0].ai.damaged = true;
    if (kubel.ai.turrets.length > 0) {
        kubel.ai.turrets[0].ai.turret_jammed = true;
    }
    const damaged = mech.ai.get_nearby_damaged_vehicles(1000);
    mech.ai.switch_task_mechanic(damaged);
    mech.ai.update_task_mechanic();
    return {
        found: damaged.length,
        mechanic: view(mech),
        disabled: kubel.ai.vehicle_disabled,
        engine_damaged: kubel.ai.engines[0].ai.damaged,
        fixes: world.mechanic_fixes,
    };
}

function scenario_loot(): any {
    random.seed(81017);
    const world = new FakeWorld();
    const human = spawn(world, "german_soldier", [0, 0]);
    attach(human, world, "german");
    const crate = spawn(world, "small_crate", [3, 0]);
    const apple = spawn(world, "green_apple", [3, 0]);
    crate.add_inventory(apple);
    const second = spawn(world, "small_crate", [3, 1]);
    human.ai.switch_task_loot_container(crate, [crate, second], false);
    human.ai.update_task_loot_container();
    return view(human);
}

function scenario_collision(): any {
    random.seed(81018);
    const world = new FakeWorld();
    const human = spawn(world, "german_soldier", [0, 0]);
    attach(human, world, "german");
    const shooter = spawn(world, "soviet_mosin_nagant", [300, 0]);
    attach(shooter, world, "soviet");
    const projectile = {
        is_projectile: true,
        is_grenade: false,
        is_throwable: false,
        name: "9mm",
        rotation_angle: 15,
        ai: {
            projectile_type: "9mm_124",
            starting_coords: [80.4, 0],
            shooter: shooter,
            weapon: { name: "mosin_nagant" },
        },
    };
    human.ai.event_collision(projectile);
    const result = view(human);
    result["collision_log"] = human.ai.collision_log.slice();
    result["shooter_kills"] = shooter.ai.confirmed_kills;
    result["shooter_probable"] = shooter.ai.probable_kills;
    return result;
}

function scenario_flee(): any {
    random.seed(81019);
    const world = new FakeWorld();
    const human = spawn(world, "civilian_man", [0, 0]);
    attach(human, world, "civilian");
    human.ai.prone = true;
    const neighbor = new FakeGrid();
    neighbor.center = [500, 0];
    neighbor.wo_objects_building.push({
        world_coords: [520, 10], collision_radius: 20, name: "barn", is_building: true,
    });
    world.grid_manager.near_squares = [world.grid, neighbor];
    human.ai.civilian_flee_gunfire();
    return view(human);
}

test("ai_human behavior parity", () => {
    reset_names();
    const ran: Record<string, any> = {
        think: scenario_think(),
        move: scenario_move(),
        pickup: scenario_pickup_and_equip(),
        fire: scenario_fire(),
        reload: scenario_reload(),
        medical: scenario_hit_and_medical(),
        grenade: scenario_grenade(),
        vehicle: scenario_vehicle(),
        squad_order: scenario_squad_order(),
        extra: scenario_extra(),
        engage: scenario_engage(),
        out_of_ammo: scenario_out_of_ammo(),
        medic: scenario_medic(),
        mechanic: scenario_mechanic(),
        loot: scenario_loot(),
        collision: scenario_collision(),
        flee: scenario_flee(),
    };
    for (const key of Object.keys(fixture.scenarios)) {
        deepEqual(ran[key], fixture.scenarios[key], key);
    }
});

test("ai_human behavior coverage was recorded", () => {
    assert.ok(fixture.methods.length >= 90);
    assert.ok(fixture.touched.length >= 85);
    const fraction = fixture.touched.length / fixture.methods.length;
    assert.ok(fraction >= 0.85, "touched " + fixture.touched.length + "/" + fixture.methods.length);
});
