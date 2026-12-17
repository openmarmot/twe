/**
 * Edge cases for the vehicle-crew decisions in ai_human_vehicle.ts.
 *
 * These lock the Python-port semantics that a native rewrite can get wrong:
 * empty lists are falsy, dict.get/pop keep stored 0/false/""/null/undefined,
 * and/or short-circuit, max() keeps the first tie, and crew actions match
 * by object identity.
 */

import assert from "node:assert/strict";
import { test } from "node:test";

import { AIHumanVehicle } from "../code/ai/ai_human_vehicle.js";
import { VehicleCrewAction } from "../code/ai/ai_human_vehicle_crew_action.js";
import * as random from "../code/ts_compat/random.js";

interface Harness {
    owner: any;
    ai: any;
    role: any;
    vehicle: any;
    crew: any;
    hiv: AIHumanVehicle;
    calls: string[];
    journal: string[];
    speech: string[];
    reloads: any[];
    role_calls: string[];
}

function hit(compartment: string, penetrated: boolean, shooter: any): any {
    return {
        hit_compartment: compartment,
        penetrated: penetrated,
        projectile_shooter: shooter,
    };
}

function make(options: any = {}): Harness {
    const calls: string[] = [];
    const journal: string[] = [];
    const speech: string[] = [];
    const reloads: any[] = [];
    const role_calls: string[] = [];
    const vehicle: any = {
        name: options.vehicle_name === undefined ? "T-34" : options.vehicle_name,
        ai: {
            current_speed: options.speed === undefined ? 0 : options.speed,
            vehicle_disabled: options.vehicle_disabled === true,
            vehicle_crew: options.vehicle_crew === undefined ? [] : options.vehicle_crew,
            radio: options.radio === undefined ? { id: "radio" } : options.radio,
        },
    };
    const role: any = {
        is_driver: options.is_driver === true,
        is_gunner: options.is_gunner === true,
        is_commander: options.is_commander === true,
        is_radio_operator: options.is_radio_operator === true,
        is_passenger: options.is_passenger === true,
        role_occupied: options.role_occupied === undefined ? true : options.role_occupied,
        vehicle: vehicle,
        turret: {
            ai: {
                primary_weapon: { name: "primary" },
                coaxial_weapon: { name: "coax" },
                primary_weapon_reload_speed: options.primary_reload_speed === undefined ? 5 : options.primary_reload_speed,
                coaxial_weapon_reload_speed: options.coax_reload_speed === undefined ? 2 : options.coax_reload_speed,
            },
        },
        human: null,
    };
    const owner: any = {
        is_player: options.is_player === true,
        world: { world_seconds: options.world_seconds === undefined ? 100 : options.world_seconds },
    };
    const ai: any = {
        memory: {},
        morale: options.morale === undefined ? 80 : options.morale,
        is_civilian: options.is_civilian === true,
        is_field_commander: options.is_field_commander === true,
        human_targets: options.human_targets === undefined ? [] : options.human_targets,
        vehicle_targets: options.vehicle_targets === undefined ? [] : options.vehicle_targets,
        squad: { squad_leader: options.leader === undefined ? null : options.leader },
        add_journal_entry(message: string) {
            journal.push(message);
        },
        speak(message: string) {
            speech.push(message);
        },
        morale_check() {
            calls.push("morale_check");
            return options.morale_ok === undefined ? true : options.morale_ok;
        },
        switch_task_exit_vehicle() {
            calls.push("exit");
        },
        switch_task_think() {
            calls.push("think_task");
        },
        switch_task_vehicle_crew(next_vehicle: any, order: any) {
            calls.push("switch_crew");
            ai.switched = [next_vehicle, order];
        },
        in_vehicle() {
            calls.push("in_vehicle");
            return options.in_vehicle === undefined ? true : options.in_vehicle;
        },
        reload_weapon(weapon: any, veh: any, magazine: any) {
            reloads.push([weapon, veh, magazine]);
        },
        radio_operator_ai: {
            update() {
                calls.push("radio_update");
            },
        },
        command_ai: {
            maybe_think() {
                calls.push("maybe_think");
            },
        },
        squad_leader_ai: {
            review_orders() {
                calls.push("review_orders");
            },
        },
    };
    owner.ai = ai;
    if (options.bind_leader === true) {
        ai.squad.squad_leader = owner;
    }
    role.human = options.role_human === undefined ? owner : options.role_human;
    let crew: any = null;
    if (options.install_crew !== false) {
        crew = {
            current_action: options.current_action === undefined ? VehicleCrewAction.NONE : options.current_action,
            target: options.target === undefined ? null : options.target,
            calculated_turret_angle: options.turret_angle === undefined ? 15 : options.turret_angle,
            last_think_time: options.last_think_time === undefined ? 0 : options.last_think_time,
            think_interval: options.think_interval === undefined ? 0.5 : options.think_interval,
            reload_start_time: options.reload_start_time === undefined ? 0 : options.reload_start_time,
            vehicle_order: options.vehicle_order === undefined ? null : options.vehicle_order,
            vehicle_hits: options.vehicle_hits === undefined ? [] : options.vehicle_hits,
        };
        if (options.omit_vehicle_role === true) {
            // key intentionally absent
        } else if (options.vehicle_role !== undefined) {
            crew.vehicle_role = options.vehicle_role;
        } else {
            crew.vehicle_role = role;
        }
        if (options.omit_reload_magazine !== true && Object.prototype.hasOwnProperty.call(options, "reload_magazine")) {
            crew.reload_magazine = options.reload_magazine;
        }
        ai.memory["task_vehicle_crew"] = crew;
        ai.memory["current_task"] = "task_vehicle_crew";
    }
    const hiv = new AIHumanVehicle(owner);
    hiv.role_driver.think = () => {
        role_calls.push("driver_think");
    };
    hiv.role_driver.action = () => {
        role_calls.push("driver_action");
    };
    hiv.role_driver.react_to_hit = () => {
        role_calls.push("react_to_hit");
    };
    hiv.role_gunner.think = () => {
        role_calls.push("gunner_think");
    };
    hiv.role_gunner.action = () => {
        role_calls.push("gunner_action");
    };
    hiv.role_gunner.rotate_turret = (_turret: any, angle: any) => {
        role_calls.push("rotate:" + String(angle));
        return options.rotate_result === true;
    };
    hiv.role_commander.think = () => {
        role_calls.push("commander_think");
    };
    hiv.role_commander.think_vehicle_position = () => {
        role_calls.push("commander_position");
    };
    return { owner, ai, role, vehicle, crew, hiv, calls, journal, speech, reloads, role_calls };
}

function other_human(): any {
    const events: string[] = [];
    return {
        events: events,
        ai: {
            speak(message: string) {
                events.push("speak:" + message);
            },
            add_journal_entry(message: string) {
                events.push("journal:" + message);
            },
            switch_task_exit_vehicle() {
                events.push("exit");
            },
        },
    };
}

test("empty vehicle_hits is ignored and is not cleared again", () => {
    const ctx = make({ vehicle_hits: [] });
    const hits = ctx.crew.vehicle_hits;
    ctx.hiv.think_vehicle_hit();
    assert.equal(ctx.journal.length, 0);
    assert.equal(ctx.calls.includes("morale_check"), false);
    assert.equal(ctx.crew.vehicle_hits, hits);
});

test("hit priority prefers penetration, then a turret shooter, then anything else, and a wheel is lowest even when it penetrated", () => {
    const hull_human = { is_turret: false, name: "hull" };
    const turret_vehicle = { name: "PzIV" };
    const turret = { is_turret: true, ai: { vehicle: turret_vehicle } };
    const wheel_human = { is_turret: false, name: "wheel" };
    const ctx = make({
        is_gunner: true,
        morale_ok: true,
        vehicle_hits: [
            hit("Wheel", true, wheel_human),
            hit("Hull", false, hull_human),
            hit("Hull", false, turret),
        ],
    });
    ctx.hiv.think_vehicle_hit();
    // Turret shooter (2) beats the hull human (1) and the penetrated wheel (0).
    assert.deepEqual(ctx.journal, ["Vehicle T-34 hit (no penetration)"]);
    assert.equal(ctx.crew.target, turret_vehicle);
    assert.equal(ctx.calls.includes("exit"), false);
    assert.deepEqual(ctx.crew.vehicle_hits, []);
});

test("the first hit wins when priorities tie", () => {
    const first = { is_turret: false, name: "first" };
    const second = { is_turret: false, name: "second" };
    const ctx = make({
        is_gunner: true,
        morale_ok: true,
        vehicle_hits: [
            hit("Hull", true, first),
            hit("Hull Side", true, second),
        ],
    });
    ctx.hiv.think_vehicle_hit();
    assert.equal(ctx.crew.target, first);
    assert.deepEqual(ctx.journal, ["Vehicle T-34 penetrated!"]);
});

test("a null projectile shooter is not dereferenced while scoring or reacting", () => {
    const ctx = make({
        is_gunner: true,
        is_driver: true,
        vehicle_hits: [hit("Hull", false, null)],
    });
    ctx.hiv.think_vehicle_hit();
    assert.equal(ctx.crew.target, null);
    assert.deepEqual(ctx.role_calls, ["react_to_hit"]);
    assert.deepEqual(ctx.journal, ["Vehicle T-34 hit (no penetration)"]);
});

test("morale bail checks the compartment only after a failed roll, and skips wheels and turret compartments", () => {
    const passed = make({
        is_driver: true,
        morale_ok: true,
        vehicle_hits: [hit("Hull", true, null)],
    });
    const compartment = {
        startsWith() {
            throw new Error("compartment read after a passed morale check");
        },
    };
    // Replace the string so a missed short-circuit throws.
    passed.crew.vehicle_hits[0].hit_compartment = compartment;
    passed.hiv.think_vehicle_hit();
    assert.deepEqual(passed.calls, ["morale_check"]);
    assert.equal(passed.calls.includes("exit"), false);

    const wheel = make({
        is_driver: true,
        morale_ok: false,
        vehicle_hits: [hit("Wheel", true, { is_turret: false })],
    });
    wheel.hiv.think_vehicle_hit();
    assert.equal(wheel.calls.includes("exit"), false);
    assert.deepEqual(wheel.journal, ["Vehicle T-34 penetrated!"]);
    assert.equal(wheel.crew.target, null);

    for (const compartment_name of ["Turret", "Turret Front"]) {
        const turret_hit = make({
            is_passenger: true,
            morale_ok: false,
            vehicle_hits: [hit(compartment_name, true, null)],
        });
        turret_hit.hiv.think_vehicle_hit();
        assert.equal(turret_hit.calls.includes("exit"), true);
        assert.deepEqual(turret_hit.journal, [
            "Vehicle T-34 penetrated!",
            "Bailing out of penetrated T-34",
        ]);
    }

    const hull = make({
        is_passenger: true,
        morale_ok: false,
        vehicle_name: "SU-76",
        vehicle_hits: [hit("Hull", true, null)],
    });
    hull.hiv.think_vehicle_hit();
    assert.deepEqual(hull.journal, [
        "Vehicle SU-76 penetrated!",
        "Bailing out of SU-76 due to morale failure",
    ]);
    assert.deepEqual(hull.speech, ["The vehicle is hit! Bail out!!"]);
    assert.equal(hull.calls.includes("exit"), true);
});

test("morale damage consumes one randint before the morale roll", () => {
    random.seed(4);
    const drop = random.randint(30, 50);
    random.seed(4);
    const ctx = make({
        is_gunner: true,
        morale: 40,
        morale_ok: true,
        vehicle_hits: [hit("Hull", true, null)],
    });
    ctx.hiv.think_vehicle_hit();
    assert.equal(ctx.ai.morale, Math.max(0, 40 - drop));
    assert.deepEqual(ctx.calls, ["morale_check"]);
});

test("a driver, gunner, or commander orders other occupied crew out and does not order themselves or an empty seat", () => {
    const crewmate = other_human();
    const empty = {
        role_occupied: false,
        human: {
            ai: {
                speak() {
                    throw new Error("empty seat was ordered out");
                },
                add_journal_entry() {
                    throw new Error("empty seat was ordered out");
                },
                switch_task_exit_vehicle() {
                    throw new Error("empty seat was ordered out");
                },
            },
        },
    };
    const ctx = make({
        is_driver: true,
        morale_ok: false,
        vehicle_name: "Elefant",
        vehicle_hits: [hit("Hull", true, null)],
    });
    let gunner_reads = 0;
    Object.defineProperty(ctx.role, "is_gunner", {
        get() {
            gunner_reads += 1;
            return false;
        },
    });
    Object.defineProperty(ctx.role, "is_commander", {
        get() {
            throw new Error("is_commander read after is_driver");
        },
    });
    const self_seat = {
        role_occupied: true,
        human: ctx.owner,
        is_driver: true,
    };
    ctx.vehicle.ai.vehicle_crew = [empty, self_seat, { role_occupied: true, human: crewmate }];
    ctx.hiv.think_vehicle_hit();
    assert.equal(gunner_reads, 0);
    assert.deepEqual(crewmate.events, [
        "speak:Crew member bailed due to morale failure!",
        "journal:Bailing out of Elefant due to crew morale failure",
        "exit",
    ]);
    assert.equal(ctx.journal.includes("Bailing out of Elefant due to crew morale failure"), false);
    assert.equal(ctx.calls.includes("exit"), true);
});

test("a passenger who fails morale does not order the rest of the crew out", () => {
    const crewmate = other_human();
    const ctx = make({
        is_passenger: true,
        morale_ok: false,
        vehicle_hits: [hit("Hull", true, null)],
    });
    ctx.vehicle.ai.vehicle_crew = [{ role_occupied: true, human: crewmate }];
    ctx.hiv.think_vehicle_hit();
    assert.deepEqual(crewmate.events, []);
    assert.equal(ctx.journal[1], "Bailing out of T-34 due to morale failure");
});

test("a non-penetrating human hit does not replace an existing target, including a stored falsy one", () => {
    const shooter = { is_turret: false };
    for (const existing of [0, false, "", { name: "already" }]) {
        const ctx = make({
            is_gunner: true,
            is_driver: true,
            target: existing,
            vehicle_hits: [hit("Hull", false, shooter)],
        });
        ctx.hiv.think_vehicle_hit();
        assert.equal(ctx.crew.target, existing);
        assert.deepEqual(ctx.role_calls, ["react_to_hit"]);
    }
    const open = make({
        is_gunner: true,
        target: null,
        vehicle_hits: [hit("Hull", false, shooter)],
    });
    open.hiv.think_vehicle_hit();
    assert.equal(open.crew.target, shooter);
    assert.deepEqual(open.role_calls, []);
});

test("a turret hit returns the turret vehicle and does not also run the driver reaction", () => {
    const turret_vehicle = { name: "StuG" };
    const turret = { is_turret: true, ai: { vehicle: turret_vehicle } };
    const ctx = make({
        is_gunner: true,
        is_driver: true,
        vehicle_hits: [hit("Hull", false, turret)],
    });
    ctx.hiv.think_vehicle_hit();
    assert.equal(ctx.crew.target, turret_vehicle);
    assert.deepEqual(ctx.role_calls, []);
});

test("passenger target lists are empty-falsy and the vehicle list is not read when humans are present", () => {
    const empty = make({ is_passenger: true, speed: 0, human_targets: [], vehicle_targets: [] });
    empty.hiv.think_vehicle_role_passenger();
    assert.equal(empty.calls.includes("exit"), false);

    let vehicle_reads = 0;
    const humans = make({ is_passenger: true, speed: 19, human_targets: [{ name: "rifleman" }] });
    Object.defineProperty(humans.ai, "vehicle_targets", {
        get() {
            vehicle_reads += 1;
            return [{ name: "tank" }];
        },
    });
    humans.hiv.think_vehicle_role_passenger();
    assert.equal(vehicle_reads, 0);
    assert.equal(humans.calls.includes("exit"), true);

    const fast = make({
        is_passenger: true,
        speed: 20,
        human_targets: [{ name: "rifleman" }],
    });
    fast.hiv.think_vehicle_role_passenger();
    assert.equal(fast.calls.includes("exit"), false);

    let human_reads = 0;
    const vehicles_only = make({ is_passenger: true, speed: 19.9, vehicle_targets: [{ name: "tank" }] });
    Object.defineProperty(vehicles_only.ai, "human_targets", {
        get() {
            human_reads += 1;
            return [];
        },
    });
    vehicles_only.hiv.think_vehicle_role_passenger();
    assert.equal(human_reads, 1);
    assert.equal(vehicles_only.calls.includes("exit"), true);

    const null_lists = make({ is_passenger: true, speed: 0, human_targets: null, vehicle_targets: null });
    null_lists.hiv.think_vehicle_role_passenger();
    assert.equal(null_lists.calls.includes("exit"), false);
});

test("radio operator leaves a gunner's action alone, writes the radio action otherwise, and ignores a null radio", () => {
    const gunner = make({ is_gunner: true, current_action: VehicleCrewAction.ENGAGING });
    gunner.hiv.think_vehicle_role_radio_operator();
    assert.equal(gunner.crew.current_action, VehicleCrewAction.ENGAGING);
    assert.equal(gunner.calls.includes("radio_update"), true);

    const operator = make({ is_gunner: false, current_action: VehicleCrewAction.NONE });
    operator.hiv.think_vehicle_role_radio_operator();
    assert.equal(operator.crew.current_action, "Beep boop. operating the radio");

    const unset = make({ is_gunner: false, current_action: VehicleCrewAction.SCANNING });
    unset.role.is_gunner = undefined;
    unset.hiv.think_vehicle_role_radio_operator();
    assert.equal(unset.crew.current_action, VehicleCrewAction.SCANNING);

    const no_radio = make({ is_gunner: false, radio: null, current_action: VehicleCrewAction.IDLE });
    no_radio.hiv.think_vehicle_role_radio_operator();
    assert.equal(no_radio.crew.current_action, VehicleCrewAction.IDLE);
    assert.equal(no_radio.calls.includes("radio_update"), false);
});

test("a missing crew task is not inserted, and a null role does not read role fields", () => {
    const missing = make({ install_crew: false });
    missing.ai.memory.note = "keep";
    missing.hiv.update_task_vehicle_crew();
    assert.equal(Object.prototype.hasOwnProperty.call(missing.ai.memory, "task_vehicle_crew"), false);
    assert.equal(missing.ai.memory.note, "keep");
    assert.deepEqual(missing.calls, ["think_task"]);

    const null_role = make({ vehicle_role: null });
    null_role.hiv.update_task_vehicle_crew();
    assert.equal(Object.prototype.hasOwnProperty.call(null_role.ai.memory, "task_vehicle_crew"), false);
    assert.deepEqual(null_role.calls, ["think_task"]);

    const absent_role = make({ omit_vehicle_role: true });
    absent_role.hiv.update_task_vehicle_crew();
    assert.equal(Object.prototype.hasOwnProperty.call(absent_role.ai.memory, "task_vehicle_crew"), false);
});

test("leaving the crew clears the seat only when this human still occupies it", () => {
    const abandoned = make({ role_occupied: false });
    abandoned.hiv.update_task_vehicle_crew();
    assert.equal(abandoned.role.human, null);
    assert.equal(abandoned.role.role_occupied, false);
    assert.equal(abandoned.calls.includes("think_task"), true);

    const other = { name: "other" };
    const someone_else = make({ role_human: other, role_occupied: true });
    someone_else.hiv.update_task_vehicle_crew();
    assert.equal(someone_else.role.human, other);
    assert.equal(someone_else.role.role_occupied, false);

    const staying = make({
        is_driver: true,
        role_occupied: true,
        world_seconds: 1,
        last_think_time: 1,
        think_interval: 5,
    });
    staying.hiv.update_task_vehicle_crew();
    assert.equal(staying.role.human, staying.owner);
    assert.equal(staying.role.role_occupied, true);
    assert.equal(Object.prototype.hasOwnProperty.call(staying.ai.memory, "task_vehicle_crew"), true);
    assert.deepEqual(staying.role_calls, ["driver_action"]);
});

test("a disabled vehicle exits before the player path, and a live player skips AI think", () => {
    const disabled = make({ is_player: true, vehicle_disabled: true, is_gunner: true });
    disabled.hiv.update_task_vehicle_crew();
    assert.deepEqual(disabled.calls, ["exit"]);
    assert.deepEqual(disabled.role_calls, []);

    const player = make({
        is_player: true,
        is_gunner: true,
        current_action: VehicleCrewAction.ROTATING_TURRET,
        turret_angle: 44,
        rotate_result: false,
        last_think_time: 1000,
        world_seconds: 0,
    });
    player.hiv.update_task_vehicle_crew();
    assert.deepEqual(player.role_calls, ["rotate:44"]);
    assert.equal(player.crew.current_action, VehicleCrewAction.ROTATING_TURRET);
    assert.equal(player.calls.includes("in_vehicle"), false);
});

test("think runs only after the interval, and between thinks the gunner acts before the driver", () => {
    const between = make({
        is_driver: true,
        is_gunner: true,
        world_seconds: 10,
        last_think_time: 9.5,
        think_interval: 0.5,
    });
    between.hiv.update_task_vehicle_crew();
    assert.deepEqual(between.role_calls, ["gunner_action", "driver_action"]);
    assert.equal(between.crew.last_think_time, 9.5);

    const equal = make({
        is_gunner: true,
        world_seconds: 10,
        last_think_time: 9,
        think_interval: 1,
    });
    equal.hiv.update_task_vehicle_crew();
    assert.deepEqual(equal.role_calls, ["gunner_action"]);

    const out = make({
        is_driver: true,
        is_gunner: true,
        in_vehicle: false,
        world_seconds: 10,
        last_think_time: 10,
        think_interval: 1,
    });
    out.hiv.update_task_vehicle_crew();
    assert.deepEqual(out.role_calls, []);
});

test("an elapsed think sets intervals in order and does not call think() once the human has left the vehicle", () => {
    random.seed(11);
    const gunner_interval = (() => {
        random.uniform(0.1, 0.2);
        return random.uniform(0.1, 0.3);
    })();
    random.seed(11);
    let inside = true;
    const ctx = make({
        is_driver: true,
        is_gunner: true,
        is_commander: true,
        current_action: VehicleCrewAction.NONE,
        world_seconds: 50,
        last_think_time: 0,
        think_interval: 1,
        vehicle_order: { id: "hold" },
        in_vehicle: true,
    });
    ctx.ai.in_vehicle = () => {
        ctx.calls.push("in_vehicle");
        return inside;
    };
    ctx.hiv.role_driver.think = () => {
        ctx.role_calls.push("driver_think");
        inside = false;
    };
    ctx.hiv.update_task_vehicle_crew();
    assert.equal(ctx.crew.last_think_time, 50);
    // Driver rolls first, then the gunner roll overwrites it. The commander
    // roll is skipped once in_vehicle() is false.
    assert.equal(ctx.crew.think_interval, gunner_interval);
    assert.deepEqual(ctx.role_calls, ["driver_think"]);
    assert.equal(ctx.calls.includes("review_orders"), false);
    assert.equal(ctx.calls.includes("maybe_think"), false);
});

test("a passenger takes an empty driver or gunner seat and ignores empty passenger seats", () => {
    const passenger_seat = { role_occupied: false, is_driver: false, is_gunner: false, is_passenger: true };
    const gunner_seat = { role_occupied: false, is_driver: false, is_gunner: true };
    const ctx = make({
        is_commander: true,
        world_seconds: 10,
        last_think_time: 0,
        think_interval: 1,
        vehicle_crew: [passenger_seat, gunner_seat],
    });
    ctx.crew.vehicle_hits = [hit("Hull", false, null)];
    ctx.hiv.update_task_vehicle_crew();
    assert.deepEqual(ctx.ai.switched, [ctx.vehicle, null]);
    assert.equal(ctx.crew.vehicle_hits.length, 1);
    assert.equal(ctx.role_calls.includes("commander_think"), false);

    const no_seat = make({
        is_commander: true,
        world_seconds: 10,
        last_think_time: 0,
        think_interval: 1,
        vehicle_crew: [{ role_occupied: true, is_driver: true, is_gunner: false }, passenger_seat],
    });
    no_seat.hiv.update_task_vehicle_crew();
    assert.equal(no_seat.ai.switched, undefined);
    assert.deepEqual(no_seat.role_calls, ["commander_think"]);

    const already_driver = make({
        is_driver: true,
        world_seconds: 10,
        last_think_time: 0,
        think_interval: 1,
        vehicle_order: { id: "hold" },
        vehicle_crew: [gunner_seat],
    });
    already_driver.hiv.update_task_vehicle_crew();
    assert.equal(already_driver.ai.switched, undefined);
    assert.equal(already_driver.role_calls.includes("driver_think"), true);

    const unset = make({
        is_gunner: false,
        world_seconds: 10,
        last_think_time: 0,
        think_interval: 1,
        vehicle_crew: [gunner_seat],
    });
    unset.role.is_driver = undefined;
    unset.hiv.update_task_vehicle_crew();
    assert.equal(unset.ai.switched, undefined);
});

test("commander think does not interrupt a busy gunner, and a lookalike action is not busy", () => {
    const busy = [
        VehicleCrewAction.RELOADING_PRIMARY,
        VehicleCrewAction.RELOADING_COAX,
        VehicleCrewAction.CLEARING_JAM,
        VehicleCrewAction.TURRET_JAMMED,
        VehicleCrewAction.ENGAGING,
        VehicleCrewAction.WAITING_FOR_ROTATE,
        VehicleCrewAction.WAITING_FOR_CLOSE_DISTANCE,
        VehicleCrewAction.WAITING_FOR_BETTER_ANGLE,
        VehicleCrewAction.WAITING_FOR_ROTATE_FIRE_MISSION,
        VehicleCrewAction.WAITING_FOR_POSITION_FIRE_MISSION,
    ];
    for (const action of busy) {
        const ctx = make({
            is_gunner: true,
            is_commander: true,
            current_action: action,
            world_seconds: 10,
            last_think_time: 0,
            think_interval: 1,
            vehicle_order: { id: "hold" },
        });
        ctx.hiv.update_task_vehicle_crew();
        assert.equal(ctx.role_calls.includes("commander_position"), true, String(action));
        assert.equal(ctx.role_calls.includes("commander_think"), false, String(action));
    }

    const lookalike = new VehicleCrewAction("ENGAGING", "Engaging");
    const free = make({
        is_gunner: true,
        is_commander: true,
        current_action: lookalike,
        world_seconds: 10,
        last_think_time: 0,
        think_interval: 1,
        vehicle_order: { id: "hold" },
    });
    free.hiv.update_task_vehicle_crew();
    assert.deepEqual(free.role_calls.filter((name) => name.startsWith("commander")), ["commander_think"]);

    const radio = make({
        is_gunner: true,
        is_commander: true,
        current_action: "Beep boop. operating the radio",
        world_seconds: 10,
        last_think_time: 0,
        think_interval: 1,
        vehicle_order: { id: "hold" },
    });
    radio.hiv.update_task_vehicle_crew();
    assert.equal(radio.role_calls.includes("commander_think"), true);
    assert.equal(radio.role_calls.includes("commander_position"), false);

    const commander_only = make({
        is_commander: true,
        world_seconds: 10,
        last_think_time: 0,
        think_interval: 1,
    });
    commander_only.crew.think_interval = 4;
    commander_only.hiv.update_task_vehicle_crew();
    assert.deepEqual(commander_only.role_calls, ["commander_think"]);
    assert.equal(commander_only.crew.think_interval, 4);
});

test("squad-leader work short-circuits and a civilian leader does not review orders", () => {
    const not_leader = make({
        world_seconds: 10,
        last_think_time: 0,
        think_interval: 1,
    });
    not_leader.ai.in_vehicle = () => {
        throw new Error("in_vehicle called for a non-leader");
    };
    not_leader.hiv.update_task_vehicle_crew();
    assert.equal(not_leader.calls.includes("review_orders"), false);

    const left_vehicle = make({
        bind_leader: true,
        in_vehicle: false,
        world_seconds: 10,
        last_think_time: 0,
        think_interval: 1,
    });
    Object.defineProperty(left_vehicle.ai, "is_civilian", {
        get() {
            throw new Error("is_civilian read after leaving the vehicle");
        },
    });
    left_vehicle.hiv.update_task_vehicle_crew();

    const civilian = make({
        bind_leader: true,
        is_civilian: true,
        world_seconds: 10,
        last_think_time: 0,
        think_interval: 1,
    });
    Object.defineProperty(civilian.ai, "is_field_commander", {
        get() {
            throw new Error("field commander read for a civilian");
        },
    });
    civilian.hiv.update_task_vehicle_crew();
    assert.equal(civilian.calls.includes("review_orders"), false);
    assert.equal(civilian.calls.includes("maybe_think"), false);

    const field = make({
        bind_leader: true,
        is_field_commander: true,
        vehicle_order: null,
        world_seconds: 10,
        last_think_time: 0,
        think_interval: 1,
    });
    field.hiv.update_task_vehicle_crew();
    assert.equal(field.calls.includes("maybe_think"), true);
    assert.equal(field.calls.includes("review_orders"), false);

    const review = make({
        bind_leader: true,
        vehicle_order: null,
        world_seconds: 10,
        last_think_time: 0,
        think_interval: 1,
    });
    review.hiv.update_task_vehicle_crew();
    assert.equal(review.calls.includes("review_orders"), true);

    const ordered = make({
        bind_leader: true,
        vehicle_order: { id: "drive" },
        world_seconds: 10,
        last_think_time: 0,
        think_interval: 1,
    });
    ordered.hiv.update_task_vehicle_crew();
    assert.equal(ordered.calls.includes("review_orders"), false);
    assert.equal(ordered.calls.includes("maybe_think"), false);
});

test("player reloads keep a stored falsy magazine and return before the coax timer", () => {
    for (const magazine of [0, false, "", null, undefined]) {
        const ctx = make({
            is_player: true,
            is_gunner: true,
            current_action: VehicleCrewAction.RELOADING_PRIMARY,
            world_seconds: 10,
            reload_start_time: 0,
            reload_magazine: magazine,
        });
        ctx.hiv.update_task_vehicle_crew();
        assert.equal(ctx.reloads.length, 1);
        assert.equal(ctx.reloads[0][0], ctx.role.turret.ai.primary_weapon);
        assert.equal(ctx.reloads[0][1], ctx.vehicle);
        assert.equal(Object.is(ctx.reloads[0][2], magazine), true);
        assert.equal(ctx.crew.reload_magazine, null);
        assert.equal(ctx.crew.current_action, VehicleCrewAction.NONE);
    }

    const missing = make({
        is_player: true,
        is_gunner: true,
        current_action: VehicleCrewAction.RELOADING_PRIMARY,
        world_seconds: 10,
        reload_start_time: 0,
        omit_reload_magazine: true,
    });
    missing.hiv.update_task_vehicle_crew();
    assert.equal(missing.reloads[0][2], null);

    const early = make({
        is_player: true,
        is_gunner: true,
        current_action: VehicleCrewAction.RELOADING_PRIMARY,
        world_seconds: 3,
        reload_start_time: 0,
        primary_reload_speed: 5,
    });
    Object.defineProperty(early.role.turret.ai, "coaxial_weapon_reload_speed", {
        get() {
            throw new Error("coax timer read before the primary reload finished");
        },
    });
    early.hiv.update_task_vehicle_crew();
    assert.equal(early.reloads.length, 0);
    assert.equal(early.crew.current_action, VehicleCrewAction.RELOADING_PRIMARY);

    const coax = make({
        is_player: true,
        is_gunner: true,
        current_action: VehicleCrewAction.RELOADING_COAX,
        world_seconds: 3,
        reload_start_time: 0,
        coax_reload_speed: 2,
        reload_magazine: false,
    });
    Object.defineProperty(coax.role.turret.ai, "primary_weapon_reload_speed", {
        get() {
            throw new Error("primary timer read during a coax reload");
        },
    });
    coax.hiv.update_task_vehicle_crew();
    assert.equal(coax.reloads.length, 1);
    assert.equal(coax.reloads[0][0], coax.role.turret.ai.coaxial_weapon);
    assert.equal(Object.is(coax.reloads[0][2], false), true);
    assert.equal(coax.crew.current_action, VehicleCrewAction.NONE);
});

test("a finished turret rotation clears the action and an unfinished one keeps it", () => {
    const done = make({
        is_player: true,
        is_gunner: true,
        current_action: VehicleCrewAction.ROTATING_TURRET,
        turret_angle: 90,
        rotate_result: true,
    });
    done.hiv.update_task_vehicle_crew();
    assert.deepEqual(done.role_calls, ["rotate:90"]);
    assert.equal(done.crew.current_action, VehicleCrewAction.NONE);

    const passenger = make({
        is_player: true,
        is_gunner: false,
        current_action: VehicleCrewAction.RELOADING_PRIMARY,
        world_seconds: 100,
        reload_start_time: 0,
    });
    passenger.hiv.update_task_vehicle_crew();
    assert.equal(passenger.reloads.length, 0);
    assert.equal(passenger.crew.current_action, VehicleCrewAction.RELOADING_PRIMARY);
});
