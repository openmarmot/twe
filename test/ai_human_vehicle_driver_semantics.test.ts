/**
 * Behavior locks for the driver after the py_* cleanup.
 *
 * These cover cases where JavaScript operators disagree with the old
 * helpers: empty lists, stored 0/false, negative angle wrap, dict
 * membership, and object identity.
 */

import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { AIHumanVehicleDriver } from "../code/ai/ai_human_vehicle_driver.js";
import { VehicleCrewAction } from "../code/ai/ai_human_vehicle_crew_action.js";
import { VehicleOrder } from "../code/engine/vehicle_order.js";
import * as math_2d from "../code/engine/math_2d.js";
import * as log from "../code/engine/log.js";
import * as random from "../code/ts_compat/random.js";
import { py_id } from "../code/ts_compat/py_runtime.js";

function make_driver(options: any = {}) {
    const vehicle: any = {
        name: options.vehicle_name ?? "PzIV",
        rotation_angle: options.rotation_angle ?? 0,
        world_coords: options.world_coords ?? [0, 0],
        ai: {
            throttle: 0,
            brake_power: 0,
            current_speed: options.current_speed ?? 0,
            is_transport: options.is_transport ?? false,
            is_towed_gun: options.is_towed_gun ?? false,
            vehicle_out_of_ammo: options.vehicle_out_of_ammo ?? false,
            vehicle_disabled: false,
            engines: options.engines ?? [{ ai: { engine_on: true } }],
            vehicle_crew: options.vehicle_crew ?? [],
            steer: null,
            heading_updates: 0,
            fuel_reads: 0,
            started: false,
            handle_steer_neutral() { vehicle.ai.steer = "neutral"; },
            handle_steer_left() { vehicle.ai.steer = "left"; },
            handle_steer_right() { vehicle.ai.steer = "right"; },
            update_heading() { vehicle.ai.heading_updates += 1; },
            read_fuel_gauge() {
                vehicle.ai.fuel_reads += 1;
                return options.fuel ?? [50, 100];
            },
            handle_start_engines() { vehicle.ai.started = true; },
            check_if_vehicle_is_full() { return options.full ?? false; },
        },
    };
    const mem: any = Object.assign({
        vehicle_role: null,
        current_action: options.action ?? VehicleCrewAction.WAITING,
        calculated_distance_to_target: options.distance ?? 0,
        calculated_vehicle_angle: options.desired_angle ?? 0,
        vehicle_order: options.vehicle_order === undefined ? null : options.vehicle_order,
    }, options.mem ?? {});
    const calls = { speak: [] as string[], exit: 0, crew: 0, journal: [] as string[] };
    const owner: any = {
        name: options.owner_name ?? "Hans",
        world_coords: options.owner_coords ?? vehicle.world_coords,
        world: { world_seconds: options.world_seconds ?? 0 },
        ai: {
            memory: { task_vehicle_crew: mem },
            human_targets: options.human_targets ?? [],
            vehicle_targets: options.vehicle_targets ?? [],
            morale_check() { return options.morale ?? true; },
            speak(msg: string) { calls.speak.push(msg); },
            switch_task_exit_vehicle() { calls.exit += 1; },
            switch_task_vehicle_crew() { calls.crew += 1; },
            add_journal_entry(msg: string) { calls.journal.push(msg); },
            squad: options.squad ?? {
                squad_leader: options.squad_leader ?? null,
                max_distance_vehicle: options.max_distance_vehicle ?? 500,
                faction_tactical: {
                    spawn_location: options.spawn === undefined ? [0, 0] : options.spawn,
                    allied_humans: options.allied_humans ?? [],
                },
            },
        },
    };
    const role = {
        vehicle,
        role_occupied: true,
        is_driver: true,
        is_gunner: false,
        is_commander: false,
        turret: null,
        human: owner,
    };
    mem.vehicle_role = role;
    const driver = new AIHumanVehicleDriver(owner);
    return { driver, vehicle, mem, owner, role, calls };
}

function human_with_memory(action: any, extra: any = {}) {
    const memory: any = {
        task_vehicle_crew: Object.assign({
            current_action: action,
            target: null,
            vehicle_order: null,
            fire_missions: [],
            calculated_vehicle_angle: null,
        }, extra),
    };
    return {
        ai: {
            memory,
            squad: { squad_leader: null },
            switch_task_exit_vehicle() { this.exited = (this.exited ?? 0) + 1; },
            exited: 0,
        },
    };
}

describe("ai human vehicle driver semantics", { concurrency: false }, () => {

test("driving throttle bands and the short angle snap", () => {
    const far = make_driver({
        action: VehicleCrewAction.DRIVING,
        distance: 400,
        rotation_angle: 0,
        desired_angle: 4,
    });
    far.driver.action();
    assert.equal(far.vehicle.ai.throttle, 1);
    assert.equal(far.vehicle.ai.brake_power, 0);
    assert.equal(far.vehicle.ai.steer, "neutral");
    assert.equal(far.vehicle.rotation_angle, 4);
    assert.equal(far.vehicle.ai.heading_updates, 1);

    const mid = make_driver({
        action: VehicleCrewAction.DRIVING,
        distance: 150,
        rotation_angle: 0,
        desired_angle: 0,
    });
    mid.driver.action();
    assert.equal(mid.vehicle.ai.throttle, 0.5);
    assert.equal(mid.vehicle.ai.brake_power, 0);

    const near = make_driver({
        action: VehicleCrewAction.DRIVING,
        distance: 149,
        rotation_angle: 0,
        desired_angle: 20,
    });
    near.driver.action();
    assert.equal(near.vehicle.ai.throttle, 0);
    assert.equal(near.vehicle.ai.brake_power, 1);
    assert.equal(near.vehicle.ai.steer, "left");

    const wide = make_driver({
        action: VehicleCrewAction.DRIVING,
        distance: 300,
        rotation_angle: 0,
        desired_angle: 5,
    });
    wide.driver.action();
    assert.equal(wide.vehicle.ai.throttle, 0.5);
    assert.equal(wide.vehicle.ai.steer, "left");
});

test("angle wrap across 0 uses a positive remainder", () => {
    const left = make_driver({
        action: VehicleCrewAction.DRIVING,
        distance: 400,
        rotation_angle: 350,
        desired_angle: 10,
    });
    left.driver.action();
    assert.equal(left.vehicle.ai.steer, "left");
    assert.equal(left.vehicle.ai.throttle, 0.5);

    const right = make_driver({
        action: VehicleCrewAction.DRIVING,
        distance: 400,
        rotation_angle: 10,
        desired_angle: 350,
    });
    right.driver.action();
    assert.equal(right.vehicle.ai.steer, "right");
});

test("rotating speed bands, a stored 0 start time, and the stuck escape", () => {
    const stopped = make_driver({
        action: VehicleCrewAction.ROTATING,
        rotation_angle: 0,
        desired_angle: 40,
        current_speed: 0,
        world_seconds: 1,
        mem: { rotate_start_time: 0 },
    });
    stopped.driver.action();
    assert.equal(stopped.vehicle.ai.throttle, 0.6);
    assert.equal(stopped.vehicle.ai.brake_power, 0.8);
    assert.equal(stopped.mem.rotate_start_time, 0);
    assert.equal(stopped.vehicle.ai.steer, "left");

    const fast = make_driver({
        action: VehicleCrewAction.ROTATING,
        rotation_angle: 0,
        desired_angle: 40,
        current_speed: 12,
        world_seconds: 1,
        mem: { rotate_start_time: 1 },
    });
    fast.driver.action();
    assert.equal(fast.vehicle.ai.throttle, 0.35);
    assert.equal(fast.vehicle.ai.brake_power, 0.5);

    const too_fast = make_driver({
        action: VehicleCrewAction.ROTATING,
        rotation_angle: 0,
        desired_angle: 40,
        current_speed: 12.01,
        world_seconds: 1,
        mem: { rotate_start_time: 1 },
    });
    too_fast.driver.action();
    assert.equal(too_fast.vehicle.ai.throttle, 0);
    assert.equal(too_fast.vehicle.ai.brake_power, 0.9);

    const missing = make_driver({
        action: VehicleCrewAction.ROTATING,
        rotation_angle: 0,
        desired_angle: 40,
        current_speed: 4,
        world_seconds: 9,
    });
    missing.driver.action();
    assert.equal(missing.mem.rotate_start_time, 9);

    const boosted = make_driver({
        action: VehicleCrewAction.ROTATING,
        rotation_angle: 0,
        desired_angle: 7,
        current_speed: 4,
        world_seconds: 11,
        mem: { rotate_start_time: 0 },
    });
    boosted.driver.action();
    assert.equal(boosted.mem.current_action, VehicleCrewAction.ROTATING);
    assert.equal(boosted.vehicle.ai.throttle, 0.65);
    assert.equal(boosted.vehicle.ai.brake_power, 0.3);
    assert.equal(boosted.vehicle.ai.steer, "left");

    const escaped = make_driver({
        action: VehicleCrewAction.ROTATING,
        rotation_angle: 0,
        desired_angle: 20,
        current_speed: 4,
        world_seconds: 11,
        mem: { rotate_start_time: 0 },
    });
    escaped.driver.action();
    assert.equal(escaped.mem.current_action, VehicleCrewAction.IDLE);
    assert.equal(escaped.vehicle.ai.steer, "neutral");
    assert.equal(escaped.vehicle.ai.throttle, 0);
    assert.equal(escaped.vehicle.ai.brake_power, 1);
    assert.equal(Object.prototype.hasOwnProperty.call(escaped.mem, "rotate_start_time"), false);

    const snapped = make_driver({
        action: VehicleCrewAction.ROTATING,
        rotation_angle: 0,
        desired_angle: 6,
        current_speed: 4,
        world_seconds: 3,
        mem: { rotate_start_time: 0 },
    });
    snapped.driver.action();
    assert.equal(snapped.mem.current_action, VehicleCrewAction.IDLE);
    assert.equal(snapped.vehicle.rotation_angle, 6);
    assert.equal(Object.prototype.hasOwnProperty.call(snapped.mem, "rotate_start_time"), false);
});

test("arrival needs both a short distance and a low speed", () => {
    const order = new VehicleOrder();
    order.order_drive_to_coords = true;
    order.world_coords = [500, 0];
    let speed_reads = 0;
    const rolling = make_driver({
        action: VehicleCrewAction.WAITING,
        world_coords: [0, 0],
        current_speed: 10,
        vehicle_order: order,
    });
    Object.defineProperty(rolling.vehicle.ai, "current_speed", {
        configurable: true,
        get() {
            speed_reads += 1;
            return 10;
        },
    });
    rolling.driver.think_vehicle_order();
    assert.equal(speed_reads, 0);
    assert.equal(rolling.mem.vehicle_order, order);
    assert.equal(rolling.mem.current_action, VehicleCrewAction.DRIVING);

    const stopped = make_driver({
        world_coords: [0, 0],
        current_speed: 9,
        is_transport: true,
        vehicle_order: null,
    });
    const close = new VehicleOrder();
    close.order_close_with_enemy = true;
    close.order_drive_to_coords = false;
    close.world_coords = [100, 0];
    close.exit_vehicle_when_finished = true;
    let close_reads = 0;
    Object.defineProperty(close, "order_drive_to_coords", {
        configurable: true,
        get() {
            close_reads += 1;
            return false;
        },
    });
    stopped.mem.vehicle_order = close;
    stopped.mem.flank_attempt = 0;
    const passenger = human_with_memory(VehicleCrewAction.WAITING);
    stopped.vehicle.ai.vehicle_crew = [{ role_occupied: true, human: passenger }];
    stopped.driver.think_vehicle_order();
    assert.equal(close_reads, 1);
    assert.equal(stopped.mem.current_action, VehicleCrewAction.WAITING);
    assert.equal(stopped.mem.vehicle_order, null);
    assert.equal(stopped.mem.flank_attempt, 1);
    assert.equal(passenger.ai.exited, 1);
    assert.equal(stopped.vehicle.ai.brake_power, 1);
    assert.equal(stopped.vehicle.ai.throttle, 0);

    const neither = make_driver({});
    const tow = new VehicleOrder();
    tow.order_tow_object = true;
    neither.mem.vehicle_order = tow;
    neither.driver.think_vehicle_order();
    assert.equal(neither.mem.current_action, VehicleCrewAction.WAITING);
    assert.equal(neither.vehicle.ai.started, false);
});

test("rotation keeps a running timer and refuses to turn on an empty tank only when the tank exists", () => {
    const fresh = make_driver({
        action: VehicleCrewAction.WAITING,
        rotation_angle: 0,
        world_seconds: 15,
        fuel: [20, 40],
    });
    fresh.driver.check_rotation_required(90);
    assert.equal(fresh.mem.current_action, VehicleCrewAction.ROTATING);
    assert.equal(fresh.mem.rotate_start_time, 15);
    assert.equal(fresh.mem.calculated_vehicle_angle, 90);

    fresh.owner.world.world_seconds = 40;
    fresh.driver.check_rotation_required(90);
    assert.equal(fresh.mem.rotate_start_time, 15);

    const aligned = make_driver({ rotation_angle: 0, fuel: [20, 40] });
    random.seed(3);
    aligned.driver.check_rotation_required(2);
    assert.equal(aligned.mem.current_action, VehicleCrewAction.WAITING);
    assert.ok(aligned.mem.think_interval >= 0.5 && aligned.mem.think_interval <= 2);

    const dry = make_driver({ fuel: [0, 10], rotation_angle: 0 });
    const log_at = log.data_log.length;
    dry.driver.check_rotation_required(90);
    assert.equal(dry.vehicle.ai.vehicle_disabled, true);
    assert.notEqual(dry.mem.current_action, VehicleCrewAction.ROTATING);
    assert.ok(log.data_log.slice(log_at).some((row) => row.data.includes("out of fuel")));

    const no_tank = make_driver({ fuel: [0, 0], rotation_angle: 0, action: VehicleCrewAction.WAITING });
    no_tank.driver.check_rotation_required(90);
    assert.equal(no_tank.vehicle.ai.vehicle_disabled, false);
    assert.equal(no_tank.mem.current_action, VehicleCrewAction.ROTATING);
});

test("starting a drive reads fuel only when an engine is off", () => {
    const running = make_driver({ engines: [{ ai: { engine_on: true } }] });
    running.driver.think_drive_to_destination([500, 0], 500);
    assert.equal(running.vehicle.ai.fuel_reads, 0);
    assert.equal(running.mem.current_action, VehicleCrewAction.DRIVING);
    assert.equal(running.mem.calculated_distance_to_target, 500);
    assert.equal(running.vehicle.ai.started, false);

    const empty = make_driver({
        engines: [{ ai: { engine_on: false } }],
        fuel: [0, 0],
        vehicle_name: "Empty",
    });
    const log_at = log.data_log.length;
    empty.driver.think_drive_to_destination([500, 0], 500);
    assert.equal(empty.vehicle.ai.vehicle_disabled, true);
    assert.equal(empty.vehicle.ai.started, false);
    const lines = log.data_log.slice(log_at).map((row) => row.data);
    assert.ok(lines.some((line) => line === "ai_human_vehicle think_drive_to_destination max_fuel==0 for vehicle Empty"));

    const dry = make_driver({
        engines: [{ ai: { engine_on: false } }],
        fuel: [0, 30],
    });
    const dry_at = log.data_log.length;
    dry.driver.think_drive_to_destination([500, 0], 500);
    assert.equal(dry.vehicle.ai.vehicle_disabled, true);
    assert.ok(!log.data_log.slice(dry_at).some((row) => String(row.data).includes("max_fuel==0")));

    const fueled = make_driver({
        engines: [{ ai: { engine_on: false } }, { ai: { engine_on: true } }],
        fuel: [8, 30],
    });
    fueled.driver.think_drive_to_destination([10, 0], 10);
    assert.equal(fueled.vehicle.ai.started, true);
    assert.equal(fueled.vehicle.ai.vehicle_disabled, false);
});

test("flank sign truncates toward zero and stays on py_id", () => {
    // Burn ids until the next one is even, so a private counter starting at 1
    // cannot accidentally share this vehicle's parity.
    if (((py_id({}) + 1) % 2) !== 0) {
        py_id({});
    }
    const { driver, vehicle } = make_driver({});
    const sign = driver.flank_sign_for_pair(vehicle, [0, 0]);
    const key = py_id(vehicle);
    assert.equal(sign, key % 2 === 0 ? 1 : -1);
    assert.equal(driver.flank_sign_for_pair(vehicle, [0, 0]), sign);

    const toward_zero = driver.flank_sign_for_pair(vehicle, [1.9, -1.9]);
    const same_ints = driver.flank_sign_for_pair(vehicle, [1, -1]);
    const next_int = driver.flank_sign_for_pair(vehicle, [1.9, -2]);
    assert.equal(toward_zero, same_ints);
    assert.notEqual(toward_zero, next_int);
});

test("engagement positions copy coordinates and keep a zero offset on the radial line", () => {
    const { driver } = make_driver({});
    const target = [5, 5];
    let copied = false;
    const proxied = new Proxy(target, {
        get(obj, prop, receiver) {
            if (prop === "slice" || prop === Symbol.iterator) {
                copied = true;
            }
            return Reflect.get(obj, prop, receiver);
        },
    });
    const dest = driver.calculate_engagement_position([5.2, 5.2], proxied, 80, 0);
    assert.equal(copied, true);
    assert.notEqual(dest, target);
    assert.deepEqual(target, [5, 5]);

    random.seed(7);
    const radial = driver.calculate_engagement_position([0, 0], [0, 1000], 400, 0);
    random.seed(7);
    const dx = Number(random.randint(-50, 50));
    const dy = Number(random.randint(-50, 50));
    assert.deepEqual(radial, [dx, 600 + dy]);

    random.seed(7);
    const turned = driver.calculate_engagement_position([0, 0], [0, 1000], 400, 90);
    assert.notDeepEqual(turned, radial);
});

test("close-with orders treat a coordinate pair as coordinates and will not replace a retreat", () => {
    const blocked = make_driver({ world_coords: [0, 0] });
    const retreat = new VehicleOrder();
    retreat.is_retreat = true;
    retreat.world_coords = [50, 0];
    blocked.mem.vehicle_order = retreat;
    assert.equal(blocked.driver.create_vehicle_order_for_target([0, 4000]), false);
    assert.equal(blocked.mem.vehicle_order, retreat);

    const fresh = make_driver({ world_coords: [0, 0], is_transport: true });
    random.seed(2);
    const coords = [0, 10000];
    assert.equal(fresh.driver.create_vehicle_order_for_target(coords, null), true);
    const created = fresh.mem.vehicle_order;
    assert.equal(created.order_close_with_enemy, true);
    assert.equal(created.target_object, null);
    assert.equal(created.exit_vehicle_when_finished, true);
    const from_target = math_2d.get_distance(created.world_coords, coords);
    assert.ok(from_target > 1900 && from_target < 2100, "distance " + from_target);

    const target = { world_coords: [0, 10000], name: "truck" };
    const aimed = make_driver({ world_coords: [0, 0] });
    random.seed(2);
    assert.equal(aimed.driver.create_vehicle_order_for_target(target, 2000), true);
    assert.equal(aimed.mem.vehicle_order.target_object, target);

    const underway = make_driver({ world_coords: [0, 0] });
    const same = new VehicleOrder();
    same.order_close_with_enemy = true;
    same.target_object = target;
    same.world_coords = [0, 400];
    underway.mem.vehicle_order = same;
    assert.equal(underway.driver.create_vehicle_order_for_target(target, 2000), true);
    assert.equal(underway.mem.vehicle_order, same);

    const arrived = make_driver({ world_coords: [0, 0] });
    const done = new VehicleOrder();
    done.order_close_with_enemy = true;
    done.target_object = target;
    done.world_coords = [0, 100];
    arrived.mem.vehicle_order = done;
    random.seed(2);
    assert.equal(arrived.driver.create_vehicle_order_for_target(target, 2000), true);
    assert.notEqual(arrived.mem.vehicle_order, done);
});

test("a hit reaction ignores a lookalike action and a stored order", () => {
    const idle = make_driver({ action: VehicleCrewAction.IDLE });
    delete idle.mem.vehicle_order;
    random.seed(4);
    idle.driver.react_to_hit();
    assert.equal(idle.mem.vehicle_order.order_drive_to_coords, true);
    assert.equal(idle.mem.vehicle_order.world_coords.length, 2);

    const lookalike = make_driver({ action: VehicleCrewAction.WAITING });
    lookalike.mem.current_action = new VehicleCrewAction("IDLE", "idle");
    lookalike.driver.react_to_hit();
    assert.equal(lookalike.mem.vehicle_order, null);

    const busy = make_driver({ action: VehicleCrewAction.DRIVING });
    busy.driver.react_to_hit();
    assert.equal(busy.mem.vehicle_order, null);

    const held = make_driver({ action: VehicleCrewAction.IDLE });
    const existing = new VehicleOrder();
    held.mem.vehicle_order = existing;
    held.driver.react_to_hit();
    assert.equal(held.mem.vehicle_order, existing);

    const gunner = human_with_memory(VehicleCrewAction.ENGAGING);
    const engaging = make_driver({
        action: VehicleCrewAction.WAITING,
        vehicle_crew: [{
            role_occupied: true,
            is_gunner: true,
            human: gunner,
        }],
    });
    engaging.driver.react_to_hit();
    assert.equal(engaging.mem.vehicle_order, null);

    const absent = human_with_memory(VehicleCrewAction.WAITING);
    delete absent.ai.memory.task_vehicle_crew;
    const waiting = make_driver({
        action: VehicleCrewAction.WAITING,
        vehicle_crew: [{
            role_occupied: true,
            is_gunner: true,
            human: absent,
        }],
    });
    random.seed(5);
    waiting.driver.react_to_hit();
    assert.equal(waiting.mem.vehicle_order.order_drive_to_coords, true);
});

test("crew role selection keeps the last primary gunner and ignores an empty turret", () => {
    const { driver, vehicle } = make_driver({});
    const commander = { role_occupied: true, is_commander: true, is_gunner: false, turret: null };
    const decoy = {
        role_occupied: true,
        is_commander: false,
        is_gunner: true,
        turret: { ai: { primary_turret: false } },
    };
    const bare = {
        role_occupied: true,
        is_commander: false,
        is_gunner: true,
        turret: { ai: null },
    };
    const first = {
        role_occupied: true,
        is_commander: false,
        is_gunner: true,
        turret: { ai: { primary_turret: true } },
    };
    const second = {
        role_occupied: true,
        is_commander: true,
        is_gunner: true,
        turret: { ai: { primary_turret: true } },
    };
    const empty_seat = {
        role_occupied: false,
        is_commander: true,
        is_gunner: true,
        turret: { ai: { primary_turret: true } },
    };
    vehicle.ai.vehicle_crew = [commander, decoy, bare, first, second, empty_seat];
    const found = driver.identify_crew_roles(vehicle);
    assert.equal(found[0], second);
    assert.equal(found[1], second);
});

test("commander hull facing treats angle 0 as a real order and yields to a gunner wait", () => {
    const commander = human_with_memory(VehicleCrewAction.WAITING_FOR_ROTATE, {
        calculated_vehicle_angle: 0,
    });
    const facing = make_driver({ rotation_angle: 90, world_seconds: 6, action: VehicleCrewAction.WAITING });
    const commander_role = { human: commander };
    assert.equal(facing.driver.handle_commander_actions(facing.vehicle, commander_role, null), true);
    assert.equal(facing.mem.current_action, VehicleCrewAction.ROTATING);
    assert.equal(facing.mem.calculated_vehicle_angle, 0);
    assert.equal(facing.mem.rotate_start_time, 6);

    const missing = make_driver({ rotation_angle: 90 });
    const no_angle = human_with_memory(VehicleCrewAction.WAITING_FOR_ROTATE);
    delete no_angle.ai.memory.task_vehicle_crew.calculated_vehicle_angle;
    assert.equal(missing.driver.handle_commander_actions(missing.vehicle, { human: no_angle }, null), false);
    assert.equal(missing.mem.current_action, VehicleCrewAction.WAITING);

    const yielded = make_driver({ rotation_angle: 90 });
    const gunner = human_with_memory(VehicleCrewAction.WAITING_FOR_BETTER_ANGLE);
    assert.equal(
        yielded.driver.handle_commander_actions(yielded.vehicle, { human: commander }, { human: gunner }),
        false
    );
    assert.notEqual(yielded.mem.current_action, VehicleCrewAction.ROTATING);
});

test("empty fire mission lists are ignored and a zero indirect range falls through", () => {
    const gunner = human_with_memory(VehicleCrewAction.WAITING_FOR_ROTATE_FIRE_MISSION);
    gunner.ai.memory.task_vehicle_crew.fire_missions = [];
    const empty = make_driver({ rotation_angle: 0, action: VehicleCrewAction.WAITING });
    const role = {
        human: gunner,
        turret: { name: "gun", ai: { primary_weapon: { ai: { indirect_range: 1000, range: 1000, minimum_range: 0 } } } },
    };
    assert.equal(empty.driver.handle_gunner_actions(empty.vehicle, role), false);
    assert.equal(empty.mem.current_action, VehicleCrewAction.WAITING);

    const mission = { world_coords: [0, 1000] };
    gunner.ai.memory.task_vehicle_crew.fire_missions = [mission];
    gunner.ai.memory.task_vehicle_crew.current_action = VehicleCrewAction.WAITING_FOR_ROTATE_FIRE_MISSION;
    const armed = make_driver({
        rotation_angle: 90,
        world_coords: [0, 0],
        fuel: [10, 10],
        action: VehicleCrewAction.WAITING,
    });
    assert.equal(armed.driver.handle_gunner_actions(armed.vehicle, role), true);
    assert.equal(armed.mem.current_action, VehicleCrewAction.ROTATING);

    const indirect = human_with_memory(VehicleCrewAction.WAITING_FOR_POSITION_FIRE_MISSION);
    indirect.ai.memory.task_vehicle_crew.fire_missions = [{ world_coords: [0, 20000] }];
    const positioning = make_driver({ world_coords: [0, 0], action: VehicleCrewAction.WAITING });
    const zero_indirect = {
        human: indirect,
        turret: {
            name: "mortar",
            ai: {
                primary_weapon: {
                    ai: { indirect_range: 0, range: 1000, minimum_range: 0 },
                },
            },
        },
    };
    random.seed(8);
    assert.equal(positioning.driver.handle_gunner_actions(positioning.vehicle, zero_indirect), true);
    const gap = math_2d.get_distance(positioning.mem.vehicle_order.world_coords, [0, 20000]);
    assert.ok(gap > 600 && gap < 800, "standoff " + gap);

    const cleared = make_driver({ action: VehicleCrewAction.WAITING, mem: { flank_attempt: 0 } });
    const waiting_gunner = human_with_memory(VehicleCrewAction.WAITING);
    const waiting_role = {
        human: waiting_gunner,
        turret: { name: "gun", ai: { primary_weapon: { ai: {} } } },
    };
    cleared.driver.handle_gunner_actions(cleared.vehicle, waiting_role);
    assert.equal(Object.prototype.hasOwnProperty.call(cleared.mem, "flank_attempt"), false);

    const towed = make_driver({
        is_towed_gun: true,
        action: VehicleCrewAction.DRIVING,
        mem: { flank_attempt: 0 },
    });
    const angled = human_with_memory(VehicleCrewAction.WAITING_FOR_BETTER_ANGLE);
    const towed_role = {
        human: angled,
        turret: { name: "pak", ai: { primary_weapon: { ai: {} } } },
    };
    assert.equal(towed.driver.handle_gunner_actions(towed.vehicle, towed_role), true);
    assert.equal(towed.mem.current_action, VehicleCrewAction.WAITING);
    assert.equal(towed.mem.flank_attempt, 0);
    assert.equal(towed.vehicle.ai.brake_power, 1);
});

test("a driver without a crew treats an empty target list as no targets", () => {
    const close_vehicle = { world_coords: [100, 0] };
    const bailed = make_driver({
        world_coords: [0, 0],
        human_targets: [],
        vehicle_targets: [close_vehicle],
        is_transport: false,
        vehicle_out_of_ammo: false,
    });
    assert.equal(bailed.driver.handle_driver_decisions(bailed.vehicle, null, null), true);
    assert.deepEqual(bailed.calls.speak, ["Too close! Jumping out!"]);
    assert.equal(bailed.calls.exit, 1);
    assert.equal(bailed.mem.vehicle_order, null);

    const quiet = make_driver({
        human_targets: [],
        vehicle_targets: [],
    });
    assert.equal(quiet.driver.handle_driver_decisions(quiet.vehicle, null, null), false);
    assert.equal(quiet.calls.exit, 0);

    const far_human = { world_coords: [0, 5000] };
    const nearer_vehicle = { world_coords: [50, 0] };
    const prefers_human = make_driver({
        world_coords: [0, 0],
        human_targets: [far_human],
        vehicle_targets: [nearer_vehicle],
        spawn: [20, 0],
    });
    random.seed(1);
    assert.equal(prefers_human.driver.handle_driver_decisions(prefers_human.vehicle, null, null), true);
    assert.deepEqual(prefers_human.calls.speak, []);
    assert.equal(prefers_human.mem.vehicle_order.order_drive_to_coords, true);
    assert.equal(prefers_human.calls.exit, 0);

    const open_seat = make_driver({
        human_targets: [],
        vehicle_targets: [close_vehicle],
        vehicle_crew: [{
            role_occupied: false,
            is_gunner: true,
            turret: { ai: {} },
        }],
    });
    assert.equal(open_seat.driver.handle_driver_decisions(open_seat.vehicle, null, null), true);
    assert.equal(open_seat.calls.crew, 1);
    assert.equal(open_seat.calls.exit, 0);

    const thrown = make_driver({
        human_targets: [{ world_coords: [0, 5000] }],
        vehicle_targets: [],
        spawn: [30, 0],
        vehicle_crew: [{
            role_occupied: false,
            is_gunner: false,
            get turret() { throw new Error("turret should not be read"); },
        }],
    });
    random.seed(1);
    assert.equal(thrown.driver.handle_driver_decisions(thrown.vehicle, null, null), true);
    assert.equal(thrown.calls.exit, 0);
    assert.equal(thrown.mem.vehicle_order.order_drive_to_coords, true);
});

test("flee looks at only the first three threats and will not pass a null order", () => {
    const far = (d: number) => ({ world_coords: [d, 0] });
    const ignored = make_driver({
        world_coords: [0, 0],
        human_targets: [far(800), far(900), far(1000), far(100)],
        vehicle_targets: [],
        spawn: [0, 3000],
        morale: true,
    });
    assert.equal(ignored.driver.handle_flee_combat(ignored.vehicle, null, null), false);
    assert.equal(ignored.mem.vehicle_order, null);

    const human_edge = make_driver({
        world_coords: [0, 0],
        human_targets: [far(700)],
        spawn: [0, 3000],
    });
    assert.equal(human_edge.driver.handle_flee_combat(human_edge.vehicle, null, null), false);

    const human_close = make_driver({
        world_coords: [0, 0],
        human_targets: [far(699)],
        spawn: [0, 3000],
        vehicle_name: "Hanomag",
    });
    random.seed(9);
    assert.equal(human_close.driver.handle_flee_combat(human_close.vehicle, null, null), true);
    assert.equal(human_close.mem.vehicle_order.is_retreat, true);
    assert.equal(human_close.mem.vehicle_order.order_drive_to_coords, true);
    assert.equal(human_close.mem.vehicle_order.exit_vehicle_when_finished, false);
    const pulled = math_2d.get_distance(human_close.vehicle.world_coords, human_close.mem.vehicle_order.world_coords);
    assert.ok(pulled > 900 && pulled < 1600, "pulled " + pulled);
    assert.deepEqual(human_close.calls.journal, ["Fleeing Hanomag due to threat"]);

    const vehicle_far = make_driver({
        world_coords: [0, 0],
        vehicle_targets: [far(1200), far(4000), far(5000), far(100)],
        spawn: [0, 4000],
    });
    assert.equal(vehicle_far.driver.handle_flee_combat(vehicle_far.vehicle, null, null), false);

    const vehicle_close = make_driver({
        world_coords: [0, 0],
        vehicle_targets: [far(1199)],
        spawn: [0, 4000],
    });
    random.seed(9);
    assert.equal(vehicle_close.driver.handle_flee_combat(vehicle_close.vehicle, null, null), true);

    const open_gun = make_driver({
        human_targets: [far(100)],
        vehicle_crew: [{ role_occupied: false, is_gunner: true }],
        spawn: [0, 3000],
    });
    assert.equal(open_gun.driver.handle_flee_combat(open_gun.vehicle, null, null), false);

    const engaging = human_with_memory(VehicleCrewAction.ENGAGING);
    const fighting = make_driver({
        human_targets: [far(100)],
        spawn: [0, 3000],
    });
    assert.equal(fighting.driver.handle_flee_combat(fighting.vehicle, null, { human: engaging }), false);

    const commanded = make_driver({ human_targets: [far(100)] });
    assert.equal(commanded.driver.handle_flee_combat(commanded.vehicle, { human: engaging }, null), false);

    const already = make_driver({
        human_targets: [far(100)],
        spawn: [0, 3000],
        vehicle_order: new VehicleOrder(),
    });
    assert.equal(already.driver.handle_flee_combat(already.vehicle, null, null), false);

    const scared = make_driver({
        human_targets: [{
            get world_coords() { throw new Error("target should not be read"); },
        }],
        morale: false,
        spawn: [0, 3000],
    });
    random.seed(1);
    assert.equal(scared.driver.handle_flee_combat(scared.vehicle, null, null), true);
});

test("passenger loading is key membership, and retreat adoption does not read a null order", () => {
    const other = { name: "other" };
    const walker = {
        ai: { memory: { task_enter_vehicle: { vehicle: null } } },
    };
    const loading = make_driver({
        allied_humans: [
            { ai: { memory: { task_move: true } } },
            walker,
        ],
    });
    walker.ai.memory.task_enter_vehicle.vehicle = loading.vehicle;
    random.seed(1);
    assert.equal(loading.driver.handle_passenger_loading(loading.vehicle), true);
    assert.equal(loading.mem.current_action, VehicleCrewAction.WAITING_FOR_PASSENGERS);
    assert.equal(loading.vehicle.ai.brake_power, 1);
    assert.equal(loading.vehicle.ai.throttle, 0);
    assert.ok(loading.mem.think_interval >= 0.8 && loading.mem.think_interval <= 1);

    const full = make_driver({ full: true, allied_humans: [walker] });
    assert.equal(full.driver.handle_passenger_loading(full.vehicle), false);

    const none = make_driver({
        action: VehicleCrewAction.WAITING,
    });
    delete none.mem.vehicle_order;
    assert.equal(none.driver.adopt_retreat_order(none.vehicle), false);
    assert.equal(none.mem.current_action, VehicleCrewAction.WAITING);

    const crew_human = human_with_memory(VehicleCrewAction.WAITING);
    const retreat = new VehicleOrder();
    retreat.is_retreat = true;
    retreat.order_drive_to_coords = true;
    retreat.world_coords = [800, 0];
    crew_human.ai.memory.task_vehicle_crew.vehicle_order = retreat;
    const adopting = make_driver({
        world_coords: [0, 0],
        vehicle_crew: [{ role_occupied: true, human: crew_human }],
    });
    assert.equal(adopting.driver.adopt_retreat_order(adopting.vehicle), true);
    assert.equal(adopting.mem.vehicle_order, retreat);
    assert.equal(crew_human.ai.memory.task_vehicle_crew.vehicle_order, null);
    assert.equal(adopting.mem.current_action, VehicleCrewAction.DRIVING);
});

test("ammo, squad distance, and the idle transport exit use identity and falsy flags", () => {
    const transport = make_driver({
        vehicle_out_of_ammo: true,
        is_transport: true,
        spawn: [0, 1000],
    });
    assert.equal(transport.driver.handle_out_of_ammo(transport.vehicle), false);

    const loaded = make_driver({
        vehicle_out_of_ammo: false,
        is_transport: false,
    });
    assert.equal(loaded.driver.handle_out_of_ammo(loaded.vehicle), false);

    const home = human_with_memory(VehicleCrewAction.WAITING);
    const near = make_driver({
        vehicle_out_of_ammo: true,
        is_transport: false,
        world_coords: [0, 0],
        spawn: [100, 0],
        vehicle_crew: [{ role_occupied: true, human: home }, { role_occupied: false, human: home }],
    });
    assert.equal(near.driver.handle_out_of_ammo(near.vehicle), true);
    assert.equal(home.ai.exited, 1);
    assert.equal(near.mem.vehicle_order, null);

    const far = make_driver({
        vehicle_out_of_ammo: true,
        is_transport: false,
        world_coords: [0, 0],
        spawn: [0, 1000],
    });
    random.seed(2);
    assert.equal(far.driver.handle_out_of_ammo(far.vehicle), true);
    assert.equal(far.mem.vehicle_order.order_drive_to_coords, true);
    assert.equal(far.mem.vehicle_order.exit_vehicle_when_finished, true);

    const leaderless = make_driver({});
    assert.equal(leaderless.driver.handle_squad_leader_distance(leaderless.vehicle), false);

    const leader = { world_coords: [0, 100] };
    const close_leader = make_driver({
        owner_coords: [0, 0],
        squad_leader: leader,
        max_distance_vehicle: 500,
    });
    assert.equal(close_leader.driver.handle_squad_leader_distance(close_leader.vehicle), false);

    const distant = make_driver({
        owner_coords: [0, 0],
        squad_leader: { world_coords: [0, 800] },
        max_distance_vehicle: 500,
        is_transport: true,
    });
    assert.equal(distant.driver.handle_squad_leader_distance(distant.vehicle), true);
    distant.mem.vehicle_order.world_coords[0] = 999;
    assert.equal(distant.owner.ai.squad.squad_leader.world_coords[0], 0);
    assert.equal(distant.mem.vehicle_order.exit_vehicle_when_finished, true);

    const parked = make_driver({ is_transport: false, action: VehicleCrewAction.DRIVING });
    const occupant = human_with_memory(VehicleCrewAction.WAITING);
    parked.vehicle.ai.vehicle_crew = [{ role_occupied: true, human: occupant }];
    parked.driver.handle_default_behavior(parked.vehicle);
    assert.equal(parked.mem.current_action, VehicleCrewAction.WAITING_AT_DESTINATION);
    assert.equal(parked.vehicle.ai.brake_power, 1);
    assert.equal(occupant.ai.exited, 0);

    const rider = human_with_memory(VehicleCrewAction.WAITING);
    const stranger = human_with_memory(VehicleCrewAction.WAITING);
    rider.ai.squad.squad_leader = stranger;
    const leaving = make_driver({ is_transport: true });
    leaving.vehicle.ai.vehicle_crew = [{ role_occupied: true, human: rider }];
    leaving.driver.handle_default_behavior(leaving.vehicle);
    assert.equal(rider.ai.exited, 1);

    const chief = human_with_memory(VehicleCrewAction.WAITING);
    chief.ai.squad.squad_leader = chief;
    const staying = make_driver({ is_transport: true });
    staying.vehicle.ai.vehicle_crew = [{ role_occupied: true, human: chief }];
    staying.driver.handle_default_behavior(staying.vehicle);
    assert.equal(chief.ai.exited, 0);
});

test("think stops at a commander rotate and otherwise parks a quiet vehicle", () => {
    const commander = human_with_memory(VehicleCrewAction.WAITING_FOR_ROTATE, {
        calculated_vehicle_angle: 80,
    });
    const gunner = human_with_memory(VehicleCrewAction.WAITING, {
        target: { world_coords: [0, 3000] },
    });
    const commanded = make_driver({
        rotation_angle: 0,
        world_coords: [0, 0],
        world_seconds: 4,
        fuel: [10, 10],
        action: VehicleCrewAction.WAITING,
        vehicle_crew: [
            { role_occupied: true, is_commander: true, is_gunner: false, turret: null, human: commander },
            {
                role_occupied: true,
                is_commander: false,
                is_gunner: true,
                turret: { ai: { primary_turret: true, primary_weapon: { ai: {} } } },
                human: gunner,
            },
        ],
    });
    commanded.driver.think();
    assert.equal(commanded.mem.current_action, VehicleCrewAction.ROTATING);
    assert.equal(commanded.mem.vehicle_order, null);

    const quiet = make_driver({ is_transport: false, action: VehicleCrewAction.DRIVING });
    quiet.driver.think();
    assert.equal(quiet.mem.current_action, VehicleCrewAction.WAITING_AT_DESTINATION);
    assert.equal(quiet.vehicle.ai.throttle, 0);
    assert.equal(quiet.vehicle.ai.brake_power, 1);
});

});
