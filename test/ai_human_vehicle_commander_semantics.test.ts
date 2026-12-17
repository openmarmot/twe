/**
 * Edge cases for vehicle-commander decisions: empty collections, stored
 * zeroes, inherited fields, bucket ties, and short-circuit order.
 */

import assert from "node:assert/strict";
import { test } from "node:test";

import { AIHumanVehicleCommander } from "../code/ai/ai_human_vehicle_commander.js";
import { VehicleCrewAction } from "../code/ai/ai_human_vehicle_crew_action.js";
import { FireMission } from "../code/engine/fire_mission.js";
import { VehicleOrder } from "../code/engine/vehicle_order.js";
import * as math_2d from "../code/engine/math_2d.js";
import * as random from "../code/ts_compat/random.js";

function crew_memory(extra: Record<string, any> = {}): any {
    return {
        vehicle_role: null,
        current_action: VehicleCrewAction.NONE,
        target: null,
        think_interval: 1,
        calculated_vehicle_angle: null,
        vehicle_order: null,
        fire_missions: [],
        ...extra,
    };
}

function vehicle_shell(name: string, coords: number[], armor: any = {}): any {
    return {
        name,
        world_coords: coords,
        rotation_angle: 0,
        is_vehicle: true,
        is_human: false,
        ai: {
            vehicle_disabled: false,
            current_speed: 0,
            open_top: false,
            vehicle_armor: {
                front: armor.front ?? [40, 0, 0],
                top: armor.top ?? [20, 0, 0],
            },
            passenger_compartment_armor: {
                front: armor.pfront ?? armor.front ?? [40, 0, 0],
                top: armor.ptop ?? armor.top ?? [20, 0, 0],
            },
            turrets: armor.no_turret ? [] : [{}],
            vehicle_crew: [],
            get_primary_gun_penetration(_distance: number): number {
                return armor.pen ?? 0;
            },
            check_if_vehicle_is_occupied(): boolean {
                return armor.occupied !== false;
            },
        },
    };
}

function human_shell(name: string, coords: number[], extra: any = {}): any {
    const in_vehicle = extra.in_vehicle === true;
    return {
        name,
        world_coords: coords,
        is_vehicle: false,
        is_human: true,
        ai: {
            blood_pressure: extra.blood_pressure ?? 120,
            in_vehicle(): boolean {
                return in_vehicle;
            },
            memory: extra.memory ?? { current_task: "task_think" },
        },
    };
}

function weapon(projectile_type: string | null, direct = true, indirect = false): any {
    return {
        ai: {
            direct_fire: direct,
            indirect_fire: indirect,
            damaged: false,
            action_jammed: false,
            range: 4000,
            magazine: projectile_type === null ? null : {
                ai: {
                    projectiles: [{
                        ai: {
                            projectile_type,
                            flightTime: 0,
                            maxTime: 10,
                        },
                    }],
                },
            },
        },
    };
}

interface Harness {
    commander: AIHumanVehicleCommander;
    owner: any;
    vehicle: any;
    crew: any;
    gunner_role: any;
    gunner_mem: any;
    speeches: string[];
    journal: string[];
}

function harness(opts: {
    dual?: boolean;
    coords?: number[];
    rotation?: number;
    front?: number[];
    top?: number[];
    open_top?: boolean;
    direct?: boolean;
    indirect?: boolean;
    projectile?: string | null;
    rotation_range?: number[];
    gunner_action?: any;
    humans?: any[];
    vehicles?: any[];
    morale?: number;
    morale_ok?: boolean;
    spawn?: number[] | null;
    world_seconds?: number;
} = {}): Harness {
    const vehicle = vehicle_shell("own_halftrack", opts.coords ?? [0, 0], {
        front: opts.front ?? [10, 0, 0],
        top: opts.top ?? [20, 0, 0],
        pfront: opts.front ?? [10, 0, 0],
        ptop: opts.top ?? [20, 0, 0],
    });
    vehicle.rotation_angle = opts.rotation ?? 0;
    vehicle.ai.open_top = opts.open_top === true;

    const gunner_mem = crew_memory({
        current_action: opts.gunner_action ?? VehicleCrewAction.ENGAGING,
    });
    const speeches: string[] = [];
    const journal: string[] = [];
    const owner: any = {
        world: { world_seconds: opts.world_seconds ?? 1000 },
        ai: {
            memory: { task_vehicle_crew: null },
            human_targets: opts.humans ?? [],
            vehicle_targets: opts.vehicles ?? [],
            morale: opts.morale ?? 80,
            morale_check(): boolean {
                return opts.morale_ok !== false;
            },
            speak(msg: string): void {
                speeches.push(msg);
            },
            add_journal_entry(msg: string): void {
                journal.push(msg);
            },
            calculate_engagement(): [boolean, string] {
                return [true, ""];
            },
            squad: {
                faction_tactical: {
                    spawn_location: opts.spawn === undefined ? [4000, -1000] : opts.spawn,
                },
            },
        },
    };

    const gunner_human = opts.dual ? owner : {
        ai: { memory: { task_vehicle_crew: gunner_mem } },
    };
    if (!opts.dual) {
        gunner_human.ai.memory.task_vehicle_crew = gunner_mem;
    }
    const gun = weapon(opts.projectile === undefined ? "9mm_124" : opts.projectile, opts.direct !== false, opts.indirect === true);
    const gunner_role = {
        is_gunner: true,
        is_driver: false,
        is_commander: opts.dual === true,
        role_occupied: true,
        role_name: "gunner",
        human: gunner_human,
        vehicle,
        turret: {
            ai: {
                primary_turret: true,
                primary_weapon: gun,
                rotation_range: opts.rotation_range ?? [0, 360],
            },
        },
    };
    gunner_mem.vehicle_role = gunner_role;

    const driver_mem = crew_memory();
    const driver_role = {
        is_gunner: false,
        is_driver: true,
        role_occupied: true,
        role_name: "driver",
        human: { ai: { memory: { task_vehicle_crew: driver_mem } } },
        vehicle,
        turret: null,
    };
    driver_mem.vehicle_role = driver_role;
    vehicle.ai.vehicle_crew = [driver_role, gunner_role];

    const crew = crew_memory({
        vehicle_role: {
            is_gunner: opts.dual === true,
            is_driver: false,
            is_commander: true,
            role_occupied: true,
            vehicle,
            human: owner,
            turret: opts.dual ? gunner_role.turret : null,
        },
        current_action: VehicleCrewAction.ENGAGING,
    });
    owner.ai.memory.task_vehicle_crew = crew;
    if (opts.dual) {
        // One memory object shared by the commander and the gunner.
        gunner_role.human = owner;
        owner.ai.memory.task_vehicle_crew = crew;
        crew.vehicle_role = gunner_role;
    }

    return {
        commander: new AIHumanVehicleCommander(owner),
        owner,
        vehicle,
        crew,
        gunner_role,
        gunner_mem: opts.dual ? crew : gunner_mem,
        speeches,
        journal,
    };
}

test("a dedicated commander monitors, a dual-role gunner keeps the current action", () => {
    const dedicated = harness();
    dedicated.commander.think();
    assert.equal(dedicated.crew.current_action, VehicleCrewAction.MONITORING);
    assert.ok(dedicated.crew.think_interval >= 5 && dedicated.crew.think_interval <= 15);

    const dual = harness({ dual: true, gunner_action: VehicleCrewAction.RELOADING_PRIMARY });
    dual.crew.current_action = VehicleCrewAction.RELOADING_PRIMARY;
    dual.commander.think();
    assert.equal(dual.crew.current_action, VehicleCrewAction.RELOADING_PRIMARY);
});

test("indirect fire prefers a far occupied thin-top vehicle over closer rejects and humans", () => {
    const near_disabled = vehicle_shell("disabled", [0, 1100], { top: [2, 0, 0], ptop: [2, 0, 0], disabled: true });
    near_disabled.ai.vehicle_disabled = true;
    const near_empty = vehicle_shell("empty", [0, 1200], { top: [2, 0, 0], ptop: [2, 0, 0], occupied: false });
    const near_thick = vehicle_shell("thick", [0, 1300], { top: [10, 0, 0], ptop: [10, 0, 0] });
    const on_the_line = vehicle_shell("line", [1000, 0], { top: [4, 0, 0], ptop: [4, 0, 0] });
    const far = vehicle_shell("truck", [0, 1600], { top: [4, 0, 0], ptop: [4, 0, 0] });
    const farther = vehicle_shell("wagon", [0, 2400], { top: [0, 0, 0], ptop: [0, 0, 0] });
    const missing_top = vehicle_shell("missing", [0, 3000], { top: [4, 0, 0], ptop: [4, 0, 0] });
    delete missing_top.ai.passenger_compartment_armor.top;
    const human = human_shell("close_human", [0, 1100]);
    const h = harness({
        vehicles: [near_disabled, near_empty, near_thick, on_the_line, farther, far, missing_top],
        humans: [human],
    });

    assert.deepEqual(h.commander.get_indirect_fire_targets(h.vehicle), [far]);
});

test("fewer than five indirect vehicles returns only the closest, and a distance tie keeps the first", () => {
    const first = vehicle_shell("first", [0, 1500], { top: [1, 0, 0], ptop: [1, 0, 0] });
    const tied = vehicle_shell("tied", [1500, 0], { top: [1, 0, 0], ptop: [1, 0, 0] });
    const farther = vehicle_shell("farther", [0, 2200], { top: [1, 0, 0], ptop: [1, 0, 0] });
    const h = harness({ vehicles: [first, tied, farther] });
    assert.deepEqual(h.commander.get_indirect_fire_targets(h.vehicle), [first]);
});

test("five or more indirect vehicles still return the first of a distance tie", () => {
    const vehicles = [];
    for (let i = 0; i < 6; i++) {
        vehicles.push(vehicle_shell("v" + i, [0, 1500], { top: [1, 0, 0], ptop: [1, 0, 0] }));
    }
    vehicles.push(vehicle_shell("closer", [0, 1400], { top: [1, 0, 0], ptop: [1, 0, 0] }));
    // closer is last in the list; it is the unique minimum.
    const h = harness({ vehicles });
    assert.equal(h.commander.get_indirect_fire_targets(h.vehicle)[0], vehicles[6]);

    const tied = [];
    for (let i = 0; i < 5; i++) {
        tied.push(vehicle_shell("tie" + i, [1800, 0], { top: [1, 0, 0], ptop: [1, 0, 0] }));
    }
    const tie = harness({ vehicles: tied });
    assert.equal(tie.commander.get_indirect_fire_targets(tie.vehicle)[0], tied[0]);
});

test("human clusters use floor buckets, and the first equal cluster wins", () => {
    // Floor(-400/500) is -1 and floor(100/500) is 0. A toward-zero truncation
    // would put both x values in the same bucket and pick the globally closest human.
    const first_bucket_near = human_shell("a_near", [-400, -1100]);
    const second_bucket_near = human_shell("b_near", [100, -1100]);
    const first_bucket_far = human_shell("a_far", [-200, -1300]);
    const second_bucket_far = human_shell("b_far", [200, -1400]);
    const h = harness({
        vehicles: [],
        humans: [first_bucket_near, second_bucket_near, first_bucket_far, second_bucket_far],
    });
    assert.deepEqual(h.commander.get_indirect_fire_targets(h.vehicle), [first_bucket_near]);
});

test("the densest human cluster returns its closest member, and humans inside 1000 are ignored", () => {
    const close = human_shell("too_close", [0, 900]);
    const lone = human_shell("lone", [4000, 0]);
    const pack_near = human_shell("pack_near", [0, 2100]);
    const pack_mid = human_shell("pack_mid", [100, 2300]);
    const pack_far = human_shell("pack_far", [50, 2450]);
    const h = harness({
        vehicles: [],
        humans: [close, lone, pack_far, pack_near, pack_mid],
    });
    assert.deepEqual(h.commander.get_indirect_fire_targets(h.vehicle), [pack_near]);
});

test("no indirect candidate returns an empty list", () => {
    const h = harness({
        vehicles: [vehicle_shell("thick", [0, 2000], { top: [30, 0, 0], ptop: [30, 0, 0] })],
        humans: [human_shell("near", [100, 0])],
    });
    assert.deepEqual(h.commander.get_indirect_fire_targets(h.vehicle), []);
});

test("scatter ignores the target itself and humans who are down or 1000 away", () => {
    const target = human_shell("target", [0, 0]);
    const down = human_shell("down", [10, 0], { blood_pressure: 0 });
    const exact = human_shell("exact", [1000, 0], { blood_pressure: 1 });
    const h = harness({ humans: [target, down, exact] });
    let farthest = 0;
    for (let seed = 1; seed <= 40; seed++) {
        random.seed(seed);
        const coords = h.commander.calculate_indirect_target_coords(target, 500);
        farthest = Math.max(farthest, math_2d.get_distance(target.world_coords, coords));
    }
    // cluster_count stays 1, so the offset cap is 500 * (0.5 + 0.2) = 350.
    assert.ok(farthest <= 350 + 1e-6, "farthest " + farthest);

    const living = human_shell("living", [999, 0], { blood_pressure: 1 });
    h.owner.ai.human_targets = [target, living];
    let saw_wide = false;
    let wide_max = 0;
    for (let seed = 1; seed <= 80; seed++) {
        random.seed(seed);
        const coords = h.commander.calculate_indirect_target_coords(target, 500);
        const dist = math_2d.get_distance(target.world_coords, coords);
        wide_max = Math.max(wide_max, dist);
        if (dist > 350 + 1e-6) {
            saw_wide = true;
        }
    }
    assert.equal(saw_wide, true);
    // cluster_count 2 caps the offset at 500 * (0.5 + 0.4) = 450.
    assert.ok(wide_max <= 450 + 1e-6, "wide " + wide_max);
});

test("mission lifetime follows movement and does not ask a moving vehicle if it is mounted", () => {
    const h = harness();
    const moving = vehicle_shell("mover", [100, 100]);
    moving.ai.current_speed = 4;
    moving.is_human = true;
    moving.ai.in_vehicle = (): boolean => {
        throw new Error("in_vehicle on a moving vehicle");
    };
    const parked = vehicle_shell("parked", [100, 100]);
    parked.ai.current_speed = 0;
    const foot = human_shell("foot", [50, 50]);
    const ride = vehicle_shell("ride", [20, 20]);
    const passenger = human_shell("passenger", [20, 20], {
        in_vehicle: true,
        memory: {
            current_task: "task_vehicle_crew",
            task_vehicle_crew: { vehicle_role: { vehicle: ride } },
        },
    });
    ride.ai.current_speed = 3;
    const still_ride = vehicle_shell("still_ride", [20, 20]);
    const still_passenger = human_shell("still_passenger", [20, 20], {
        in_vehicle: true,
        memory: {
            task_vehicle_crew: { vehicle_role: { vehicle: still_ride } },
        },
    });

    assert.doesNotThrow(() => h.commander.calculate_mission_ttl(moving));

    random.seed(4);
    const moving_ttl = h.commander.calculate_mission_ttl(moving);
    random.seed(4);
    const foot_ttl = h.commander.calculate_mission_ttl(foot);
    random.seed(4);
    const parked_ttl = h.commander.calculate_mission_ttl(parked);
    assert.ok(moving_ttl < foot_ttl);
    assert.equal(parked_ttl, foot_ttl);

    random.seed(8);
    const riding_ttl = h.commander.calculate_mission_ttl(passenger);
    random.seed(8);
    const still_ttl = h.commander.calculate_mission_ttl(still_passenger);
    assert.ok(riding_ttl < still_ttl);
    assert.ok(moving_ttl >= h.owner.world.world_seconds + 15);
    assert.ok(foot_ttl <= h.owner.world.world_seconds + 180);
});

test("an empty fire-mission list is the same list a new mission is pushed onto", () => {
    const h = harness({
        indirect: true,
        direct: false,
        vehicles: [vehicle_shell("truck", [0, 1800], { top: [2, 0, 0], ptop: [2, 0, 0], no_turret: true })],
    });
    const missions = h.gunner_mem.fire_missions;
    assert.equal(missions.length, 0);
    h.commander.think_indirect_gunner_role(h.vehicle, h.gunner_role);
    assert.equal(h.gunner_mem.fire_missions, missions);
    assert.equal(missions.length, 1);
    assert.equal(missions[0].target_obj.name, "truck");
    assert.equal(missions[0].rounds_requested, 10);
});

test("a fire_missions key that lives only on the prototype is not treated as the gunner's list", () => {
    const h = harness({
        indirect: true,
        direct: false,
        vehicles: [vehicle_shell("truck", [0, 1800], { top: [2, 0, 0], ptop: [2, 0, 0], no_turret: true })],
    });
    const proto_list = ["not-a-mission"];
    const mem = Object.create({ fire_missions: proto_list });
    h.gunner_role.human.ai.memory.task_vehicle_crew = mem;
    h.commander.think_indirect_gunner_role(h.vehicle, h.gunner_role);
    assert.deepEqual(proto_list, ["not-a-mission"]);
    assert.equal(Object.prototype.hasOwnProperty.call(mem, "fire_missions"), true);
    assert.notEqual(mem.fire_missions, proto_list);
    assert.equal(mem.fire_missions.length, 1);
    assert.equal(mem.fire_missions[0].target_obj.name, "truck");
});

test("completing, expiring, or losing the first fire mission drops that mission only", () => {
    const h = harness({ world_seconds: 500 });
    const kept = new FireMission([0, 0], 9999, human_shell("kept", [10, 10]));
    const done = new FireMission([0, 0], 9999, human_shell("done", [10, 10]));
    done.rounds_fired = done.rounds_requested;
    h.gunner_mem.fire_missions = [done, kept];
    h.commander.think_indirect_gunner_role(h.vehicle, h.gunner_role);
    assert.deepEqual(h.gunner_mem.fire_missions, [kept]);

    const expired = new FireMission([0, 0], 500, human_shell("expired", [10, 10]));
    const later = new FireMission([0, 0], 800, human_shell("later", [10, 10]));
    h.owner.world.world_seconds = 501;
    h.gunner_mem.fire_missions = [expired, later];
    h.commander.think_indirect_gunner_role(h.vehicle, h.gunner_role);
    assert.deepEqual(h.gunner_mem.fire_missions, [later]);

    const fresh = new FireMission([0, 0], 500, human_shell("fresh", [10, 10]));
    h.owner.world.world_seconds = 500;
    h.gunner_mem.fire_missions = [fresh];
    h.commander.think_indirect_gunner_role(h.vehicle, h.gunner_role);
    assert.equal(h.gunner_mem.fire_missions.length, 1);
    assert.equal(h.gunner_mem.fire_missions[0], fresh);
});

test("a fire mission ends when its human is down, its vehicle is empty, or it moved past 1500", () => {
    const h = harness({ world_seconds: 100 });
    const down = human_shell("down", [0, 0], { blood_pressure: 0 });
    const alive = human_shell("alive", [0, 0], { blood_pressure: 1 });
    const second = new FireMission([0, 0], 999, alive);
    h.gunner_mem.fire_missions = [new FireMission([0, 0], 999, down), second];
    h.commander.think_indirect_gunner_role(h.vehicle, h.gunner_role);
    assert.deepEqual(h.gunner_mem.fire_missions, [second]);

    const empty = vehicle_shell("empty", [0, 0], { occupied: false });
    const occupied = vehicle_shell("occupied", [0, 0]);
    const kept = new FireMission([0, 0], 999, occupied);
    h.gunner_mem.fire_missions = [new FireMission([0, 0], 999, empty), kept];
    h.commander.think_indirect_gunner_role(h.vehicle, h.gunner_role);
    assert.deepEqual(h.gunner_mem.fire_missions, [kept]);

    const moved = human_shell("moved", [0, 1600]);
    const stayed = human_shell("stayed", [1500, 0]);
    const stay_mission = new FireMission([0, 0], 999, stayed);
    h.gunner_mem.fire_missions = [new FireMission([0, 0], 999, moved), stay_mission];
    h.commander.think_indirect_gunner_role(h.vehicle, h.gunner_role);
    assert.deepEqual(h.gunner_mem.fire_missions, [stay_mission]);

    h.gunner_mem.fire_missions = [stay_mission];
    h.commander.think_indirect_gunner_role(h.vehicle, h.gunner_role);
    assert.equal(h.gunner_mem.fire_missions[0], stay_mission);

    const untracked = new FireMission([5, 5], 999, null);
    h.gunner_mem.fire_missions = [untracked];
    h.commander.think_indirect_gunner_role(h.vehicle, h.gunner_role);
    assert.equal(h.gunner_mem.fire_missions[0], untracked);
});

test("loaded-round penetration reads the first projectile and rejects a null weapon before the magazine", () => {
    const h = harness();
    const enemy = vehicle_shell("enemy", [100, 0], { pfront: [50, 0, 0], front: [50, 0, 0] });
    const low_then_high = weapon("7.65_Browning");
    low_then_high.ai.magazine.ai.projectiles.push({
        ai: { projectile_type: "PzGr39_88_L71", flightTime: 0, maxTime: 10 },
    });
    assert.equal(h.commander.can_pen_target_front(low_then_high, h.vehicle, enemy), false);

    const high = weapon("PzGr39_88_L71");
    assert.equal(h.commander.can_pen_target_front(high, h.vehicle, enemy), true);
    assert.equal(h.commander.can_pen_target_front(high, h.vehicle, human_shell("man", [10, 0])), true);

    const empty = weapon("9mm_124");
    empty.ai.magazine.ai.projectiles = [];
    assert.equal(h.commander.can_pen_target_front(empty, h.vehicle, enemy), false);

    const bare = weapon(null);
    let touched = false;
    Object.defineProperty(bare.ai, "magazine", {
        get(): any {
            touched = true;
            return null;
        },
    });
    assert.equal(h.commander.can_pen_target_front(null, h.vehicle, enemy), false);
    assert.equal(touched, false);
    assert.equal(h.commander.can_pen_target_front(bare, h.vehicle, enemy), false);
    assert.equal(touched, true);
});

test("soft guns that cannot hurt us are ignored, and the first equal threat score stays", () => {
    const h = harness({ front: [100, 0, 0] });
    const soft = vehicle_shell("soft", [500, 0], { front: [29, 0, 0], pen: 40 });
    const heavy = vehicle_shell("heavy", [800, 0], { front: [35, 0, 0], pen: 5 });
    const tied_first = vehicle_shell("tied_first", [900, 0], { front: [50, 0, 0], pen: 0, no_turret: true });
    const tied_second = vehicle_shell("tied_second", [900, 0], { front: [50, 0, 0], pen: 0, no_turret: true });
    tied_first.ai.get_primary_gun_penetration = (): number => {
        throw new Error("no turret means no penetration call");
    };
    h.owner.ai.vehicle_targets = [soft, tied_first, heavy, tied_second];
    h.gunner_mem.target = null;
    let engagements = 0;
    h.owner.ai.calculate_engagement = (): [boolean, string] => {
        engagements += 1;
        return [true, ""];
    };
    h.commander.think_primary_gunner_role(h.vehicle, h.gunner_role);
    // soft would score 29 + 80, but its gun cannot beat our armor and its plate is under 30.
    // heavy scores 35 + 10. The tied armor-50 vehicles score 50, so the first of those wins.
    assert.equal(h.gunner_mem.target, tied_first);
    assert.equal(engagements, 1);
    assert.deepEqual(h.speeches, ["Gunner, prioritize the tied_first "]);

    engagements = 0;
    h.speeches.length = 0;
    h.commander.think_primary_gunner_role(h.vehicle, h.gunner_role);
    assert.equal(engagements, 0);
    assert.equal(h.gunner_mem.target, tied_first);

    h.gunner_mem.target = soft;
    h.owner.ai.calculate_engagement = (): [boolean, string] => [false, "no"];
    h.commander.think_primary_gunner_role(h.vehicle, h.gunner_role);
    assert.equal(h.gunner_mem.target, soft);
});

test("a hull already within five degrees across 0 does not rotate, and a wide offset does", () => {
    const enemy = vehicle_shell("panzer", [-20, -2000], {
        front: [40, 0, 0],
        pfront: [10, 0, 0],
        pen: 20,
    });
    const facing = harness({
        rotation: 359,
        front: [80, 0, 0],
        projectile: "PzGr39_88_L71",
        vehicles: [enemy],
        gunner_action: VehicleCrewAction.ENGAGING,
    });
    facing.crew.think_interval = 999;
    facing.commander.think_primary_gunner_role(facing.vehicle, facing.gunner_role);
    assert.equal(facing.crew.current_action, VehicleCrewAction.ENGAGING);
    assert.equal(facing.crew.calculated_vehicle_angle, null);
    assert.ok(facing.crew.think_interval >= 15 && facing.crew.think_interval <= 25);

    const offset = harness({
        rotation: 90,
        front: [80, 0, 0],
        projectile: "PzGr39_88_L71",
        vehicles: [enemy],
        gunner_action: VehicleCrewAction.ENGAGING,
    });
    offset.commander.think_primary_gunner_role(offset.vehicle, offset.gunner_role);
    assert.equal(offset.crew.current_action, VehicleCrewAction.WAITING_FOR_ROTATE);
    assert.equal(
        offset.crew.calculated_vehicle_angle,
        math_2d.get_rotation(offset.vehicle.world_coords, enemy.world_coords),
    );

    const waiting = harness({
        rotation: 90,
        front: [80, 0, 0],
        projectile: "PzGr39_88_L71",
        vehicles: [enemy],
        gunner_action: VehicleCrewAction.WAITING_FOR_CLOSE_DISTANCE,
    });
    waiting.commander.think_primary_gunner_role(waiting.vehicle, waiting.gunner_role);
    assert.equal(waiting.crew.current_action, VehicleCrewAction.ENGAGING);
    assert.equal(waiting.crew.calculated_vehicle_angle, null);

    const dual = harness({
        dual: true,
        rotation: 90,
        front: [80, 0, 0],
        projectile: "PzGr39_88_L71",
        vehicles: [enemy],
    });
    dual.crew.current_action = VehicleCrewAction.ENGAGING;
    dual.crew.think_interval = 0.2;
    dual.commander.think_primary_gunner_role(dual.vehicle, dual.gunner_role);
    assert.equal(dual.crew.current_action, VehicleCrewAction.ENGAGING);
    assert.equal(dual.crew.think_interval, 0.2);
    assert.equal(dual.speeches.length, 0);
    assert.equal(dual.gunner_mem.target, enemy);
});

test("an existing retreat is returned before targets are read", () => {
    const h = harness();
    const order = new VehicleOrder();
    order.is_retreat = true;
    h.crew.vehicle_order = order;
    Object.defineProperty(h.owner.ai, "human_targets", {
        get(): any {
            throw new Error("targets read during an existing retreat");
        },
    });
    assert.equal(h.commander.think_vehicle_position(h.vehicle), true);

    const driver = harness();
    driver.crew.vehicle_order = null;
    const driver_order = new VehicleOrder();
    driver_order.is_retreat = true;
    driver.vehicle.ai.vehicle_crew[0].human.ai.memory.task_vehicle_crew.vehicle_order = driver_order;
    Object.defineProperty(driver.owner.ai, "vehicle_targets", {
        get(): any {
            throw new Error("targets read during a driver retreat");
        },
    });
    assert.equal(driver.commander.think_vehicle_position(driver.vehicle), true);

    const parked = harness();
    const stay = new VehicleOrder();
    stay.is_retreat = false;
    parked.crew.vehicle_order = stay;
    assert.equal(parked.commander.think_vehicle_position(parked.vehicle), false);
});

test("empty target lists do not retreat, and a threat on only one list still can", () => {
    const empty = harness({ humans: [], vehicles: [], front: [8, 0, 0] });
    assert.equal(empty.commander.think_vehicle_position(empty.vehicle), false);
    assert.equal(empty.crew.vehicle_order, null);

    const infantry = human_shell("near", [0, 500]);
    const only_humans = harness({
        humans: [infantry],
        vehicles: [],
        front: [8, 0, 0],
        top: [20, 0, 0],
        morale_ok: false,
    });
    assert.equal(only_humans.commander.think_vehicle_position(only_humans.vehicle), true);

    const gun = vehicle_shell("gun", [0, 500], { pen: 80, front: [20, 0, 0] });
    const gun_b = vehicle_shell("gun_b", [500, 0], { pen: 80, front: [20, 0, 0] });
    const only_vehicles = harness({
        humans: [],
        vehicles: [gun, gun_b],
        front: [8, 0, 0],
        top: [20, 0, 0],
        morale_ok: true,
        morale: 90,
    });
    assert.equal(only_vehicles.commander.think_vehicle_position(only_vehicles.vehicle), true);
});

test("only the first three humans and the first four vehicles are scored", () => {
    const far = [human_shell("h1", [0, 1500]), human_shell("h2", [0, 1500]), human_shell("h3", [0, 1500])];
    const close = human_shell("h4", [0, 100]);
    const ignored = harness({
        humans: far.concat([close]),
        vehicles: [],
        front: [8, 0, 0],
        top: [20, 0, 0],
        morale_ok: false,
    });
    // Three humans at 1500 score 24, which is below the threat gate. The fourth is not scored.
    assert.equal(ignored.commander.think_vehicle_position(ignored.vehicle), false);

    const counted = harness({
        humans: [human_shell("near", [0, 500]), human_shell("mid", [0, 1500])],
        vehicles: [],
        front: [8, 0, 0],
        top: [20, 0, 0],
        morale_ok: false,
    });
    assert.equal(counted.commander.think_vehicle_position(counted.vehicle), true);

    const distant_guns = [];
    for (let i = 0; i < 4; i++) {
        distant_guns.push(vehicle_shell("far" + i, [0, 3000], { pen: 200, front: [80, 0, 0] }));
    }
    distant_guns.push(vehicle_shell("close_gun", [100, 0], { pen: 200, front: [80, 0, 0] }));
    const vehicles = harness({
        humans: [],
        vehicles: distant_guns,
        front: [8, 0, 0],
        top: [20, 0, 0],
        morale_ok: false,
    });
    assert.equal(vehicles.commander.think_vehicle_position(vehicles.vehicle), false);
});

test("distance gates and a failed morale check decide the retreat", () => {
    const at_599 = harness({
        humans: [human_shell("close", [0, 599])],
        vehicles: [],
        front: [8, 0, 0],
        top: [20, 0, 0],
        morale_ok: false,
        morale: 90,
    });
    assert.equal(at_599.commander.think_vehicle_position(at_599.vehicle), true);

    const at_600 = harness({
        humans: [human_shell("edge", [0, 600])],
        vehicles: [],
        front: [8, 0, 0],
        top: [20, 0, 0],
        morale_ok: false,
        morale: 90,
    });
    assert.equal(at_600.commander.think_vehicle_position(at_600.vehicle), false);

    const steady = harness({
        humans: [human_shell("close", [0, 599])],
        vehicles: [],
        front: [8, 0, 0],
        top: [20, 0, 0],
        morale_ok: true,
        morale: 90,
    });
    assert.equal(steady.commander.think_vehicle_position(steady.vehicle), false);

    const shaky = harness({
        humans: [human_shell("close", [0, 599])],
        vehicles: [],
        front: [8, 0, 0],
        top: [20, 0, 0],
        morale_ok: true,
        morale: 59,
    });
    assert.equal(shaky.commander.think_vehicle_position(shaky.vehicle), true);

    const two_close = harness({
        humans: [human_shell("a", [0, 1199]), human_shell("b", [0, 1199])],
        vehicles: [],
        front: [8, 0, 0],
        top: [20, 0, 0],
        morale_ok: true,
        morale: 90,
    });
    assert.equal(two_close.commander.think_vehicle_position(two_close.vehicle), true);

    const two_far = harness({
        humans: [human_shell("a", [0, 1200]), human_shell("b", [0, 1200])],
        vehicles: [],
        front: [8, 0, 0],
        top: [20, 0, 0],
        morale_ok: true,
        morale: 90,
    });
    assert.equal(two_far.commander.think_vehicle_position(two_far.vehicle), false);
});

test("a stored armor thickness of 0, a missing plate, and a non-dict compartment are read as thin", () => {
    function retreats(setup: (vehicle: any) => void): boolean {
        const h = harness({
            humans: [human_shell("near", [0, 400])],
            vehicles: [],
            front: [80, 0, 0],
            top: [40, 0, 0],
            morale_ok: false,
            morale: 90,
        });
        setup(h.vehicle);
        return h.commander.think_vehicle_position(h.vehicle) === true;
    }

    assert.equal(retreats((vehicle) => {
        vehicle.ai.vehicle_armor.front = [0, 15, 0];
    }), true);
    assert.equal(retreats((vehicle) => {
        delete vehicle.ai.vehicle_armor.front;
    }), true);
    assert.equal(retreats((vehicle) => {
        delete vehicle.ai.vehicle_armor;
    }), true);
    assert.equal(retreats((vehicle) => {
        vehicle.ai.passenger_compartment_armor.top = [0, 0, 0];
    }), true);

    class ArmorBox {
        top: number[];
        constructor() {
            this.top = [80, 0, 0];
        }
    }
    assert.equal(retreats((vehicle) => {
        vehicle.ai.passenger_compartment_armor = new ArmorBox();
    }), true);

    assert.equal(retreats((vehicle) => {
        vehicle.ai.vehicle_armor.front = [80, 0, 0];
        vehicle.ai.passenger_compartment_armor.top = [40, 0, 0];
        vehicle.ai.open_top = false;
    }), false);
});

test("inherited open_top and vehicle_armor are visible, and a null turret is not entered", () => {
    const inherited_open = harness({
        humans: [human_shell("near", [0, 400])],
        vehicles: [],
        front: [80, 0, 0],
        top: [40, 0, 0],
        direct: true,
        morale_ok: false,
    });
    delete inherited_open.vehicle.ai.open_top;
    Object.setPrototypeOf(inherited_open.vehicle.ai, { open_top: true });
    assert.equal(inherited_open.vehicle.ai.hasOwnProperty("open_top"), false);
    assert.equal(inherited_open.commander.think_vehicle_position(inherited_open.vehicle), true);

    const inherited_armor = harness({
        humans: [human_shell("near", [0, 400])],
        vehicles: [],
        top: [40, 0, 0],
        direct: true,
    });
    const ai = inherited_armor.vehicle.ai;
    const rebuilt = Object.create({ vehicle_armor: { front: [80, 0, 0] } });
    rebuilt.passenger_compartment_armor = { top: [40, 0, 0], front: [80, 0, 0] };
    rebuilt.open_top = false;
    rebuilt.vehicle_crew = ai.vehicle_crew;
    rebuilt.turrets = [{}];
    inherited_armor.vehicle.ai = rebuilt;
    assert.equal(inherited_armor.commander.think_vehicle_position(inherited_armor.vehicle), false);

    const mortar = harness({
        humans: [human_shell("near", [0, 400])],
        vehicles: [],
        front: [80, 0, 0],
        top: [40, 0, 0],
        direct: false,
        morale_ok: false,
    });
    mortar.gunner_role.turret = null;
    mortar.vehicle.ai.vehicle_crew.push({
        is_gunner: true,
        role_occupied: true,
        turret: null,
        human: { ai: { memory: { task_vehicle_crew: {} } } },
    });
    assert.equal(mortar.commander.think_vehicle_position(mortar.vehicle), true);
});

test("a gun lookup TypeError or KeyError scores as no penetration, and other errors propagate", () => {
    function enemy(thrower: () => never): any {
        const target = vehicle_shell("bad", [0, 1500], { front: [10, 0, 0], pen: 0 });
        target.ai.get_primary_gun_penetration = thrower;
        return target;
    }
    let calls = 0;
    const type_error = harness({
        humans: [],
        vehicles: [enemy(() => {
            calls += 1;
            throw new TypeError("no gun");
        })],
        front: [80, 0, 0],
        top: [4, 0, 0],
        morale_ok: true,
        morale: 90,
    });
    // At 1500 a zero-penetration gun adds nothing, so a swallowed lookup error does not retreat.
    assert.equal(type_error.commander.think_vehicle_position(type_error.vehicle), false);
    assert.equal(calls, 1);

    const key_error = harness({
        humans: [],
        vehicles: [enemy(() => {
            const err = new Error("missing");
            (err as { kind?: string }).kind = "KeyError";
            throw err;
        })],
        front: [80, 0, 0],
        top: [4, 0, 0],
    });
    assert.equal(key_error.commander.think_vehicle_position(key_error.vehicle), false);

    const index_error = harness({
        humans: [],
        vehicles: [enemy(() => {
            const err = new Error("index");
            (err as { kind?: string }).kind = "IndexError";
            throw err;
        })],
        front: [8, 0, 0],
        top: [4, 0, 0],
    });
    assert.throws(
        () => index_error.commander.think_vehicle_position(index_error.vehicle),
        (err: unknown) => err instanceof Error && (err as { kind?: string }).kind === "IndexError",
    );
});

test("retreat orders record a truncated score, clear owned fire missions, and stop before the gunner", () => {
    random.seed(3);
    const truck = vehicle_shell("truck", [0, 1800], { top: [2, 0, 0], ptop: [2, 0, 0], no_turret: true });
    const h = harness({
        humans: [human_shell("near", [0, 400])],
        vehicles: [],
        front: [8, 0, 0],
        top: [20, 0, 0],
        indirect: true,
        direct: false,
        spawn: [5000, 1000],
        morale_ok: false,
    });
    const owned = [new FireMission([1, 1], 10, truck)];
    const driver_missions = [new FireMission([2, 2], 10, truck)];
    h.gunner_mem.fire_missions = owned;
    h.vehicle.ai.vehicle_crew[0].human.ai.memory.task_vehicle_crew.fire_missions = driver_missions;
    const bystander = {
        is_gunner: false,
        is_driver: false,
        role_occupied: false,
        human: { ai: { memory: { task_vehicle_crew: { fire_missions: [new FireMission([3, 3], 10, truck)] } } } },
        turret: null,
        vehicle: h.vehicle,
    };
    h.vehicle.ai.vehicle_crew.push(bystander);
    const no_key = {
        is_gunner: false,
        is_driver: false,
        role_occupied: true,
        human: { ai: { memory: { task_vehicle_crew: { current_action: VehicleCrewAction.NONE } } } },
        turret: null,
        vehicle: h.vehicle,
    };
    h.vehicle.ai.vehicle_crew.push(no_key);

    h.gunner_mem.target = null;
    h.commander.think();

    assert.equal(h.crew.vehicle_order.is_retreat, true);
    assert.equal(h.crew.vehicle_order.order_drive_to_coords, true);
    assert.equal(h.crew.vehicle_order.exit_vehicle_when_finished, false);
    const offset = math_2d.get_distance([5000, 1000], h.crew.vehicle_order.world_coords);
    assert.ok(offset <= Math.sqrt(400 * 400 + 400 * 400));
    assert.deepEqual(h.speeches, ["Driver, fall back!"]);
    assert.deepEqual(h.journal, ["Retreating own_halftrack due to threat (score 60)"]);
    assert.equal(h.gunner_mem.fire_missions.length, 0);
    assert.equal(driver_missions.length, 1);
    assert.notEqual(h.vehicle.ai.vehicle_crew[0].human.ai.memory.task_vehicle_crew.fire_missions, driver_missions);
    assert.equal(bystander.human.ai.memory.task_vehicle_crew.fire_missions.length, 1);
    assert.equal(Object.prototype.hasOwnProperty.call(no_key.human.ai.memory.task_vehicle_crew, "fire_missions"), false);
    assert.equal(h.gunner_mem.target, null);
    assert.ok(h.crew.think_interval >= 6 && h.crew.think_interval <= 12);

    const nowhere = harness({
        humans: [human_shell("near", [0, 400])],
        front: [8, 0, 0],
        top: [20, 0, 0],
        spawn: null,
        morale_ok: false,
    });
    assert.equal(nowhere.commander.think_vehicle_position(nowhere.vehicle), false);
    assert.equal(nowhere.crew.vehicle_order, null);
});
