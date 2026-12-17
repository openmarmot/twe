/**
 * Edges in the vehicle gunner that the Python helpers used to paper over:
 * empty lists, dict get/pop of falsy values, Python modulo on turret angles,
 * and short-circuit rolls that must not draw random or read the next field.
 */

import assert from "node:assert/strict";
import { test } from "node:test";

import { AIHumanVehicleGunner } from "../code/ai/ai_human_vehicle_gunner.js";
import { VehicleCrewAction } from "../code/ai/ai_human_vehicle_crew_action.js";
import * as log from "../code/engine/log.js";
import * as penetration_calculator from "../code/engine/penetration_calculator.js";
import * as random from "../code/ts_compat/random.js";

function harness(extras: any = {}): any {
    const vehicle = {
        name: "tank",
        rotation_angle: 0,
        world_coords: [0, 0],
        heading: [0, -1],
        ai: {
            current_speed: 0,
            vehicle_crew: [],
            ammo_rack: [],
            inventory: [],
            is_towed_gun: false,
            vehicle_out_of_ammo: false,
        },
    };
    const turret = {
        world_coords: [0, 0],
        rotation_angle: 0,
        ai: {
            rotation_change: 0,
            rotation_range: [-180, 180],
            vehicle: vehicle,
            primary_turret: true,
            gun_sight: null,
            turret_jammed: false,
            primary_weapon_reload_speed: 4,
            coaxial_weapon_reload_speed: 3,
            primary_weapon: null,
            coaxial_weapon: null,
            handle_rotate_left() {},
            handle_rotate_right() {},
            handle_fire() {
                return false;
            },
            handle_fire_coax() {
                return false;
            },
        },
    };
    const crew: any = {
        vehicle_role: { vehicle: vehicle, turret: turret, role_name: "gunner" },
        current_action: VehicleCrewAction.SCANNING,
        current_action_details: "",
        target: null,
        calculated_turret_angle: null,
        engage_primary_weapon: false,
        engage_coaxial_weapon: false,
        engage_indirect_fire: false,
        fire_missions: [],
        think_interval: 0.5,
        reload_start_time: 0,
    };
    Object.assign(crew, extras.crew || {});
    const owner = {
        world_coords: [0, 0],
        world: { world_seconds: 100 },
        ai: {
            memory: { task_vehicle_crew: crew },
            blood_pressure: 120,
            human_targets: [],
            vehicle_targets: [],
            check_ammo() {
                return [4, 4, 1];
            },
            calculate_engagement() {
                return [false, ""];
            },
            get_target() {
                return null;
            },
            add_journal_entry() {},
            speak() {},
            reload_weapon() {
                return true;
            },
        },
    };
    if (extras.owner_ai) {
        Object.assign(owner.ai, extras.owner_ai);
    }
    return {
        gunner: new AIHumanVehicleGunner(owner),
        crew: crew,
        owner: owner,
        vehicle: vehicle,
        turret: turret,
    };
}

function magazine(name: string, projectile_type: string, flags: any = {}): any {
    return {
        name: name,
        is_gun_magazine: true,
        ai: {
            use_antitank: flags.use_antitank === true,
            use_antipersonnel: flags.use_antipersonnel === true,
            compatible_guns: flags.compatible_guns || ["gun"],
            projectiles: [{ ai: { projectile_type: projectile_type } }],
        },
    };
}

test("turret turn uses Python modulo, so a negative span still takes the short way", () => {
    const h = harness();
    let left = 0;
    let right = 0;
    h.turret.ai.handle_rotate_left = () => {
        left += 1;
    };
    h.turret.ai.handle_rotate_right = () => {
        right += 1;
    };

    // 200 -> 0 is +160 degrees, not -200. JavaScript -20 % 360 is -20.
    h.turret.rotation_angle = 200;
    assert.equal(h.gunner.rotate_turret(h.turret, 0), false);
    assert.equal(left, 1);
    assert.equal(right, 0);

    h.turret.rotation_angle = 0;
    h.turret.ai.rotation_change = 7;
    assert.equal(h.gunner.rotate_turret(h.turret, 1), true);
    assert.equal(h.turret.rotation_angle, 1);
    assert.equal(h.turret.ai.rotation_change, 0);

    // 200 -> 10 is +170, which a full turret can make. The uncorrected remainder is -190.
    h.turret.ai.vehicle.rotation_angle = 200;
    h.turret.ai.rotation_range = [-180, 180];
    assert.equal(h.gunner.check_vehicle_turret_rotation_real_angle(10, h.turret), true);

    h.turret.ai.vehicle.rotation_angle = 0;
    h.turret.ai.rotation_range = [-15, 15];
    assert.equal(h.gunner.check_vehicle_turret_rotation_real_angle(350, h.turret), true);
    assert.equal(h.gunner.check_vehicle_turret_rotation_real_angle(20, h.turret), false);
});

test("indirect fire requires a non-empty mission list and does not read it early", () => {
    const h = harness();
    let calls = 0;
    h.gunner.action_engage_indirect_fire = () => {
        calls += 1;
    };
    h.crew.target = null;
    h.crew.engage_indirect_fire = true;
    h.crew.fire_missions = [];
    h.gunner.action();
    assert.equal(calls, 0);

    let reads = 0;
    Object.defineProperty(h.crew, "fire_missions", {
        configurable: true,
        get() {
            reads += 1;
            return [];
        },
    });
    h.crew.engage_indirect_fire = false;
    h.gunner.action();
    assert.equal(reads, 0);
    assert.equal(calls, 0);

    h.crew.target = { world_coords: [10, 0], is_human: true, is_vehicle: false };
    h.crew.calculated_turret_angle = null;
    h.crew.current_action = VehicleCrewAction.SCANNING;
    h.crew.engage_indirect_fire = true;
    h.gunner.action();
    assert.equal(reads, 0);

    Object.defineProperty(h.crew, "fire_missions", {
        configurable: true,
        writable: true,
        value: [{ rounds_fired: 0, rounds_requested: 2 }],
    });
    h.crew.target = null;
    h.crew.engage_indirect_fire = true;
    h.gunner.action();
    assert.equal(calls, 1);
});

test("a driver wait with an aim point does not engage, and close-distance still trains the gun", () => {
    const h = harness();
    let engaged = 0;
    let rotated = 0;
    h.gunner.action_engage_target = () => {
        engaged += 1;
    };
    h.gunner.rotate_turret = () => {
        rotated += 1;
        return false;
    };
    h.crew.target = { world_coords: [30, 0] };
    h.crew.calculated_turret_angle = 12;
    h.turret.world_coords = [0, 0];

    h.crew.current_action = VehicleCrewAction.WAITING_FOR_ROTATE;
    h.gunner.action();
    assert.equal(engaged, 0);
    assert.equal(rotated, 0);

    h.crew.current_action = VehicleCrewAction.WAITING_FOR_CLOSE_DISTANCE;
    h.gunner.action();
    assert.equal(engaged, 0);
    assert.equal(rotated, 1);

    h.crew.current_action = VehicleCrewAction.SCANNING;
    h.gunner.action();
    assert.equal(engaged, 1);
    assert.equal(rotated, 1);
});

test("an unoccupied vehicle is dropped without reading vehicle_disabled", () => {
    const h = harness();
    let disabled_reads = 0;
    const target = {
        is_human: false,
        is_vehicle: true,
        world_coords: [0, 0],
        ai: {
            check_if_vehicle_is_occupied() {
                return false;
            },
            get vehicle_disabled() {
                disabled_reads += 1;
                return false;
            },
        },
    };
    h.crew.target = target;
    h.crew.calculated_turret_angle = 0;
    h.turret.rotation_angle = 0;
    h.gunner.action_engage_target();
    assert.equal(h.crew.target, null);
    assert.equal(h.crew.current_action, VehicleCrewAction.SCANNING);
    assert.equal(disabled_reads, 0);

    disabled_reads = 0;
    target.ai.check_if_vehicle_is_occupied = () => true;
    Object.defineProperty(target.ai, "vehicle_disabled", {
        configurable: true,
        get() {
            disabled_reads += 1;
            return true;
        },
    });
    h.crew.target = target;
    h.crew.current_action = VehicleCrewAction.ENGAGING;
    h.turret.rotation_angle = 0;
    h.gunner.action_engage_target();
    assert.equal(disabled_reads, 1);
    assert.equal(h.crew.target, null);

    disabled_reads = 0;
    Object.defineProperty(target.ai, "vehicle_disabled", {
        configurable: true,
        get() {
            disabled_reads += 1;
            return false;
        },
    });
    h.crew.target = target;
    h.crew.engage_primary_weapon = false;
    h.turret.rotation_angle = 0;
    h.gunner.action_engage_target();
    assert.equal(disabled_reads, 1);
    assert.equal(h.crew.target, target);
});

test("lead is skipped for a stopped vehicle and for anything that is not a vehicle", () => {
    const h = harness();
    h.turret.world_coords = [0, 0];
    const weapon = { ai: { calculated_range: 0, muzzle_velocity: 800, mechanical_accuracy_deg: 0.1 } };
    const pedestrian = {
        is_vehicle: false,
        is_human: false,
        world_coords: [100, 0],
        ai: {
            get current_speed() {
                throw new Error("speed");
            },
        },
    };
    random.seed(2);
    h.gunner.calculate_turret_aim(h.turret, pedestrian, weapon);
    assert.equal(typeof h.crew.calculated_turret_angle, "number");

    let heading_reads = 0;
    const stopped = {
        is_vehicle: true,
        is_human: false,
        world_coords: [100, 0],
        get heading() {
            heading_reads += 1;
            return [1, 0];
        },
        ai: { current_speed: 0 },
    };
    h.gunner.calculate_turret_aim(h.turret, stopped, weapon);
    assert.equal(heading_reads, 0);
});

test("crew_has_driver does not read role_occupied on a non-driver", () => {
    const h = harness();
    let reads = 0;
    h.vehicle.ai.vehicle_crew = [
        {
            is_driver: false,
            get role_occupied() {
                reads += 1;
                return true;
            },
        },
        { is_driver: true, role_occupied: true },
    ];
    assert.equal(h.gunner.crew_has_driver(h.vehicle), true);
    assert.equal(reads, 0);

    h.vehicle.ai.vehicle_crew = [{ is_driver: true, role_occupied: false }];
    assert.equal(h.gunner.crew_has_driver(h.vehicle), false);
});

test("vehicle rotate requests do not draw random; infantry do", () => {
    const h = harness();
    h.turret.world_coords = [0, 0];
    h.turret.ai.rotation_range = [100, 101];
    h.turret.ai.primary_weapon = {
        name: "gun",
        world_builder_identity: "gun",
        ai: {
            magazine: { ai: { use_antitank: true, use_antipersonnel: false, projectiles: [{ ai: { projectile_type: "ap" } }] } },
            indirect_fire_mode: false,
        },
    };
    h.vehicle.ai.vehicle_crew = [{ is_driver: true, role_occupied: true }];
    h.owner.ai.calculate_engagement = () => [true, "held"];
    const armor = { front: [80, 0, 0], left: [80, 0, 0], right: [80, 0, 0], rear: [80, 0, 0], top: [80, 0, 0], bottom: [80, 0, 0] };
    const vehicle_target = {
        is_vehicle: true,
        is_human: false,
        name: "panzer",
        world_coords: [80, 40],
        rotation_angle: 0,
        ai: {
            vehicle_armor: armor,
            passenger_compartment_armor: armor,
            check_if_vehicle_is_occupied() {
                return true;
            },
            vehicle_disabled: false,
        },
    };
    h.crew.target = vehicle_target;

    random.seed(4);
    h.gunner.think_examine_target(false, true);
    const after_vehicle = random.randint(0, 100000);
    assert.equal(h.crew.current_action, VehicleCrewAction.WAITING_FOR_ROTATE);

    random.seed(4);
    random.uniform(1.5, 2);
    assert.equal(random.randint(0, 100000), after_vehicle);

    const human = {
        is_vehicle: false,
        is_human: true,
        name: "rifleman",
        world_coords: [80, 40],
        ai: { blood_pressure: 120 },
    };

    let idle_seed = 0;
    let wait_seed = 0;
    for (let seed = 1; seed < 40; seed++) {
        random.seed(seed);
        const coin = random.randint(0, 1);
        if (coin === 0 && idle_seed === 0) {
            idle_seed = seed;
        }
        if (coin === 1 && wait_seed === 0) {
            wait_seed = seed;
        }
    }
    assert.ok(idle_seed > 0 && wait_seed > 0);

    h.crew.target = human;
    h.crew.current_action = VehicleCrewAction.SCANNING;
    random.seed(idle_seed);
    h.gunner.think_examine_target(false, true);
    const after_idle = random.randint(0, 100000);
    assert.equal(h.crew.target, null);
    assert.equal(h.crew.current_action, VehicleCrewAction.SCANNING);
    random.seed(idle_seed);
    random.randint(0, 1);
    assert.equal(random.randint(0, 100000), after_idle);

    h.crew.target = human;
    h.crew.current_action = VehicleCrewAction.SCANNING;
    random.seed(wait_seed);
    h.gunner.think_examine_target(false, true);
    const after_wait = random.randint(0, 100000);
    assert.equal(h.crew.current_action, VehicleCrewAction.WAITING_FOR_ROTATE);
    assert.equal(h.crew.target, human);
    random.seed(wait_seed);
    random.randint(0, 1);
    random.uniform(1.5, 2);
    assert.equal(random.randint(0, 100000), after_wait);
});

test("reload stays useful for an empty gun, a mission list, or a spotted target", () => {
    const h = harness();
    let target_reads = 0;
    Object.defineProperty(h.owner.ai, "human_targets", {
        configurable: true,
        get() {
            target_reads += 1;
            return [{}];
        },
    });
    Object.defineProperty(h.owner.ai, "vehicle_targets", {
        configurable: true,
        get() {
            throw new Error("vehicle targets");
        },
    });
    h.owner.ai.check_ammo = () => [0, 3, 1];
    assert.equal(h.gunner.reload_is_still_useful({}, h.vehicle), true);
    assert.equal(target_reads, 0);

    h.owner.ai.check_ammo = () => [2, 3, 1];
    h.crew.fire_missions = [{ rounds_requested: 1 }];
    assert.equal(h.gunner.reload_is_still_useful({}, h.vehicle), true);
    assert.equal(target_reads, 0);

    h.crew.fire_missions = [];
    assert.equal(h.gunner.reload_is_still_useful({}, h.vehicle), true);
    assert.equal(target_reads, 1);

    delete h.crew.fire_missions;
    target_reads = 0;
    assert.equal(h.gunner.reload_is_still_useful({}, h.vehicle), true);
    assert.equal(target_reads, 1);

    h.crew.fire_missions = {};
    Object.defineProperty(h.owner.ai, "human_targets", {
        configurable: true,
        get() {
            return [];
        },
    });
    Object.defineProperty(h.owner.ai, "vehicle_targets", {
        configurable: true,
        get() {
            return [];
        },
    });
    assert.equal(h.gunner.reload_is_still_useful({}, h.vehicle), false);

    let vehicle_reads = 0;
    Object.defineProperty(h.owner.ai, "human_targets", {
        configurable: true,
        get() {
            return [{}];
        },
    });
    Object.defineProperty(h.owner.ai, "vehicle_targets", {
        configurable: true,
        get() {
            vehicle_reads += 1;
            return [];
        },
    });
    h.crew.fire_missions = [];
    assert.equal(h.gunner.reload_is_still_useful({}, h.vehicle), true);
    assert.equal(vehicle_reads, 0);
});

test("cancel_reload and the wait watchdog pop falsy dict values", () => {
    const h = harness();
    for (const value of [0, false, "", null]) {
        h.crew.reload_judge = value;
        h.crew.current_action = VehicleCrewAction.RELOADING_PRIMARY;
        h.crew.target = { name: "stale" };
        h.gunner.cancel_reload();
        assert.equal(Object.prototype.hasOwnProperty.call(h.crew, "reload_judge"), false);
        assert.equal(h.crew.current_action, VehicleCrewAction.SCANNING);
        assert.equal(h.crew.target, null);
    }
    h.gunner.cancel_reload();

    h.turret.ai.primary_weapon = null;
    h.turret.ai.coaxial_weapon = null;
    h.owner.ai.check_ammo = () => [0, 0, 0];
    for (const value of [0, false, "", null]) {
        h.crew.current_action = VehicleCrewAction.SCANNING;
        h.crew.wait_start_time = value;
        h.gunner.think();
        assert.equal(Object.prototype.hasOwnProperty.call(h.crew, "wait_start_time"), false);
        assert.equal(h.crew.current_action, VehicleCrewAction.OUT_OF_AMMO);
    }

    h.crew.current_action = VehicleCrewAction.WAITING_FOR_ROTATE;
    h.crew.wait_start_time = 0;
    h.crew.target = { name: "keep" };
    h.gunner.think();
    assert.equal(h.crew.wait_start_time, 100);
    assert.equal(h.crew.current_action, VehicleCrewAction.OUT_OF_AMMO);

    h.owner.ai.check_ammo = () => {
        throw new Error("ammo");
    };
    h.crew.current_action = VehicleCrewAction.WAITING_FOR_CLOSE_DISTANCE;
    h.crew.wait_start_time = 91;
    assert.throws(() => h.gunner.think(), /ammo/);
    assert.equal(h.crew.current_action, VehicleCrewAction.WAITING_FOR_CLOSE_DISTANCE);
    assert.equal(h.crew.wait_start_time, 91);

    h.owner.ai.check_ammo = () => [4, 4, 1];
    h.crew.current_action = VehicleCrewAction.WAITING_FOR_ROTATE;
    h.crew.wait_start_time = 90;
    h.crew.target = { name: "late" };
    h.gunner.think();
    assert.equal(h.crew.current_action, VehicleCrewAction.SCANNING);
    assert.equal(h.crew.target, null);
    assert.equal(h.crew.rotate_cooldown_until, 104);
    assert.equal(Object.prototype.hasOwnProperty.call(h.crew, "wait_start_time"), false);
});

test("a missing turret prints Python booleans and keeps going far enough to reset the guns", () => {
    const h = harness();
    h.crew.vehicle_role.turret = null;
    h.vehicle.ai.vehicle_crew = [
        { role_name: "driver", is_driver: true, is_gunner: false, is_commander: false },
        { role_name: "gunner", is_driver: false, is_gunner: true, is_commander: true },
    ];
    h.crew.engage_primary_weapon = true;
    const lines: string[] = [];
    const original = console.log;
    console.log = (msg?: any) => {
        lines.push(String(msg));
    };
    try {
        assert.throws(() => h.gunner.think());
    } finally {
        console.log = original;
    }
    assert.deepEqual(lines, [
        "turret none in tank, role gunner",
        " role: driver is_driver: True is_gunner: False is_commander False",
        " role: gunner is_driver: False is_gunner: True is_commander True",
    ]);
    assert.equal(h.crew.engage_primary_weapon, false);
    assert.equal(h.crew.engage_coaxial_weapon, false);
    assert.equal(h.crew.engage_indirect_fire, false);
});

test("think_idle clears only the real driver-wait actions", () => {
    const h = harness();
    h.crew.current_action = VehicleCrewAction.WAITING_FOR_BETTER_ANGLE;
    h.gunner.think_idle();
    assert.equal(h.crew.current_action, VehicleCrewAction.SCANNING);

    h.crew.current_action = VehicleCrewAction.ENGAGING;
    h.gunner.think_idle();
    assert.equal(h.crew.current_action, VehicleCrewAction.ENGAGING);

    const lookalike = new VehicleCrewAction("WAITING_FOR_ROTATE", "Waiting for driver to rotate the vehicle");
    h.crew.current_action = lookalike;
    h.gunner.think_idle();
    assert.equal(h.crew.current_action, lookalike);
});

test("completed fire missions drop the first order, not the last", () => {
    const h = harness();
    const first = { rounds_fired: 3, rounds_requested: 3, world_coords: [1, 1] };
    const second = { rounds_fired: 0, rounds_requested: 4, world_coords: [2, 2] };
    h.crew.fire_missions = [first, second];
    h.gunner.think_fire_mission();
    assert.deepEqual(h.crew.fire_missions, [second]);
});

test("magazine type, null weapon, and subcaliber ignore inherited projectile rows", () => {
    const h = harness();
    assert.equal(h.gunner.magazine_projectile_type(null), null);
    assert.equal(h.gunner.magazine_projectile_type({ ai: { projectiles: [] } }), null);
    const loaded = {
        ai: {
            projectiles: [
                { ai: { projectile_type: "first" } },
                { ai: { projectile_type: "last" } },
            ],
        },
    };
    assert.equal(h.gunner.magazine_projectile_type(loaded), "first");

    assert.equal(h.gunner.swap_at_round(null, h.vehicle, {}), false);
    let magazine_reads = 0;
    const bare = {};
    Object.defineProperty(bare, "ai", {
        get() {
            magazine_reads += 1;
            return { magazine: null };
        },
    });
    assert.equal(h.gunner.swap_at_round(null, h.vehicle, {}), false);
    assert.equal(magazine_reads, 0);

    const table = penetration_calculator.projectile_data;
    const original_proto = Object.getPrototypeOf(table);
    table.own_tungsten = { projectile_material: "tungsten" };
    table.own_steel = { projectile_material: "steel" };
    table.empty = {};
    Object.setPrototypeOf(table, { inherited: { projectile_material: "tungsten" } });
    try {
        assert.equal(h.gunner.is_subcaliber(null), false);
        assert.equal(h.gunner.is_subcaliber("missing"), false);
        assert.equal(h.gunner.is_subcaliber("inherited"), false);
        assert.equal(h.gunner.is_subcaliber("own_tungsten"), true);
        assert.equal(h.gunner.is_subcaliber("own_steel"), false);
        assert.equal(h.gunner.is_subcaliber("empty"), false);
    } finally {
        Object.setPrototypeOf(table, original_proto);
        delete table.own_tungsten;
        delete table.own_steel;
        delete table.empty;
    }
});

test("AT magazine choice keeps the first full-caliber round when nothing is asked to penetrate", () => {
    const h = harness();
    const table = penetration_calculator.projectile_data;
    table.full = { projectile_material: "steel" };
    table.core = { projectile_material: "tungsten" };
    try {
        const full = magazine("full", "full");
        const core = magazine("core", "core");
        const heat = magazine("heat", "full");
        assert.equal(h.gunner.choose_at_magazine([full, core], null, [heat]), full);
        assert.equal(h.gunner.choose_at_magazine([core], { is_vehicle: false }, [heat]), core);
        assert.equal(h.gunner.choose_at_magazine([], null, [heat]), heat);
        assert.equal(h.gunner.choose_at_magazine([], null, []), null);
        assert.equal(h.gunner.choose_at_magazine([full], null, [heat]), full);
    } finally {
        delete table.full;
        delete table.core;
    }
});

test("missing armor is unarmored, and a stored face is not replaced by the default", () => {
    const h = harness();
    const table = penetration_calculator.projectile_data;
    table.core = { projectile_material: "tungsten", diameter: 75, "0": 1, "500": 1 };
    table.full = { projectile_material: "steel", diameter: 75, "0": 1, "500": 1 };
    try {
        const weapon = {
            world_builder_identity: "gun",
            ai: {
                magazine: magazine("loaded", "core", { use_antitank: true }),
            },
        };
        const spare = magazine("spare", "full", { use_antitank: true });
        h.vehicle.ai.ammo_rack = [spare];
        h.vehicle.world_coords = [0, 0];
        h.owner.world_coords = [0, 0];
        const target: any = {
            is_vehicle: true,
            world_coords: [0, 0],
            rotation_angle: 0,
            ai: {
                vehicle_armor: {},
                passenger_compartment_armor: {},
            },
        };
        h.crew.current_action = VehicleCrewAction.SCANNING;
        assert.equal(h.gunner.swap_at_round(weapon, h.vehicle, target), false);
        assert.equal(h.crew.current_action, VehicleCrewAction.SCANNING);

        const face = [80, 0, 0];
        target.ai.vehicle_armor = { front: face, left: face, right: face, rear: face, top: face, bottom: face };
        target.ai.passenger_compartment_armor = { front: face, left: face, right: face, rear: face, top: face, bottom: face };
        assert.equal(h.gunner.swap_at_round(weapon, h.vehicle, target), true);
        assert.equal(h.crew.current_action, VehicleCrewAction.RELOADING_PRIMARY);
    } finally {
        delete table.core;
        delete table.full;
    }
});

test("think_reload pops a falsy judge, prefers by the real front plate, and logs an unknown belt", () => {
    const h = harness();
    const primary = {
        name: "gun",
        world_builder_identity: "gun",
        ai: {},
    };
    h.turret.ai.primary_weapon = primary;
    const ap = magazine("ap", "ap", { use_antipersonnel: true });
    const at = magazine("at", "at", { use_antitank: true });
    const heat = magazine("heat", "heat", { use_antitank: true, use_antipersonnel: true });
    const mystery = magazine("blank", "blank");
    const other_gun = magazine("nope", "ap", { use_antipersonnel: true, compatible_guns: ["other"] });
    h.vehicle.ai.ammo_rack = [mystery, other_gun, ap, at, heat];
    h.vehicle.ai.inventory = [];
    h.crew.target = null;
    h.crew.fire_missions = [];
    h.owner.ai.human_targets = [{}];
    h.crew.reload_judge = 0;
    let chosen: any = "unset";
    h.owner.ai.reload_weapon = (_weapon: any, _vehicle: any, mag: any) => {
        chosen = mag;
        return false;
    };
    const before = log.data_log.length;
    h.gunner.think_reload(primary);
    assert.equal(chosen, ap);
    assert.equal(Object.prototype.hasOwnProperty.call(h.crew, "reload_judge"), false);
    const logged = log.data_log.slice(before).map((row) => row.data);
    assert.ok(logged.indexOf("ai_human.think_reload magazine blank unknown use") !== -1);
    assert.ok(logged.indexOf("ai_human_vehicle_gunner reload failed") !== -1);

    h.crew.reload_judge = 0;
    const coax = { name: "mg", world_builder_identity: "gun", ai: {} };
    h.owner.ai.reload_weapon = () => true;
    h.gunner.think_reload(coax);
    assert.equal(h.crew.reload_judge, 0);

    h.crew.target = {
        is_vehicle: true,
        ai: { vehicle_armor: {} },
    };
    let reloaded = false;
    h.owner.ai.reload_weapon = () => {
        reloaded = true;
        return true;
    };
    assert.throws(() => h.gunner.think_reload(primary));
    assert.equal(reloaded, false);

    // A real front plate of 40 prefers AT. The only belt is AP, so nothing is loaded.
    // A plate of 2 prefers that AP belt. Missing "front" is a KeyError, not 0.
    h.vehicle.ai.ammo_rack = [ap];
    h.vehicle.ai.inventory = [];
    h.crew.target = {
        is_vehicle: true,
        is_human: false,
        ai: { vehicle_armor: { front: [40, 0, 0] } },
    };
    chosen = "unset";
    h.owner.ai.reload_weapon = (_weapon: any, _vehicle: any, mag: any) => {
        chosen = mag;
        return true;
    };
    h.gunner.think_reload(primary);
    assert.equal(chosen, null);

    h.crew.target.ai.vehicle_armor.front = [2, 0, 0];
    h.gunner.think_reload(primary);
    assert.equal(chosen, ap);
});
