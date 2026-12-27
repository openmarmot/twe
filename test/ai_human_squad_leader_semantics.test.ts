/**
 * Squad leader decisions after the py_* helpers were removed.
 *
 * Empty arrays and empty dicts stay falsy. dict.get keeps a stored 0, false,
 * "", or null, and ignores inherited keys. list.remove drops the first match
 * and throws when the value is absent. `a or b` returns b when a is [] or {}.
 */

import assert from "node:assert/strict";
import { test } from "node:test";

import { AIHumanSquadLeader } from "../code/ai/ai_human_squad_leader.js";
import { TacticalOrder } from "../code/engine/tactical_order.js";
import { VehicleOrder } from "../code/engine/vehicle_order.js";
import * as random from "../code/ts_compat/random.js";

function area(name: string, faction: any, contested = false): any {
    return {
        name,
        faction,
        is_contested: contested,
        get_location() {
            return [name.length, 4];
        },
    };
}

function leader(opts: any = {}): any {
    const journal: string[] = [];
    const speeches: string[] = [];
    const moves: any[][] = [];
    const memory = opts.memory !== undefined ? opts.memory : {
        current_task: opts.current_task !== undefined ? opts.current_task : "task_squad_leader",
        task_squad_leader: {
            orders: opts.orders !== undefined ? opts.orders : [],
            last_think_time: opts.last_think_time !== undefined ? opts.last_think_time : 0,
            think_interval: opts.think_interval !== undefined ? opts.think_interval : 100,
        },
    };
    if (opts.crew !== undefined) {
        memory.task_vehicle_crew = opts.crew;
    }
    let fled = 0;
    let thought = 0;
    const ai: any = {
        is_civilian: opts.is_civilian !== undefined ? opts.is_civilian : false,
        in_building: opts.in_building !== undefined ? opts.in_building : false,
        memory,
        human_targets: opts.human_targets !== undefined ? opts.human_targets : [],
        vehicle_targets: opts.vehicle_targets !== undefined ? opts.vehicle_targets : [],
        squad: {
            faction: opts.faction !== undefined ? opts.faction : "german",
            vehicles: opts.vehicles !== undefined ? opts.vehicles : [],
            command_squad: opts.command_squad !== undefined ? opts.command_squad : null,
            max_distance_human: 0,
        },
        closest_building: opts.building !== undefined ? opts.building : null,
        in_vehicle() {
            return opts.in_vehicle !== undefined ? opts.in_vehicle : false;
        },
        switch_task_move_to_location(...args: any[]) {
            moves.push(args);
            if (opts.move_switches_task) {
                memory.current_task = "task_move_to_location";
            }
        },
        switch_task_think() {
            thought += 1;
            memory.current_task = "task_think";
        },
        add_journal_entry(line: string) {
            journal.push(line);
        },
        speak(line: string) {
            speeches.push(line);
        },
        civilian_flee_gunfire() {
            fled += 1;
        },
    };
    const owner = {
        ai,
        world_coords: opts.coords !== undefined ? opts.coords : [0, 0],
        world: {
            world_seconds: opts.world_seconds !== undefined ? opts.world_seconds : 10,
            world_areas: opts.world_areas !== undefined ? opts.world_areas : [],
        },
        grid_square: {
            last_gun_fired: opts.last_gun_fired !== undefined ? opts.last_gun_fired : -1000,
        },
    };
    return {
        ai: new AIHumanSquadLeader(owner),
        owner,
        memory,
        journal,
        speeches,
        moves,
        fled: () => fled,
        thought: () => thought,
    };
}

function defend_order(coords: number[], contested: any, was: any = false): any {
    return {
        order_defend_area: true,
        order_move_to_location: false,
        is_retreat: false,
        was_contested: was,
        world_coords: coords,
        world_area: { is_contested: contested, name: "hill" },
    };
}

function crew(is_transport: any): any {
    return {
        vehicle_role: { vehicle: { ai: { is_transport } } },
        vehicle_order: null,
    };
}

test("missing squad-leader memory is idle, falsy stored memory is not", () => {
    const missing = leader({
        memory: { current_task: "task_squad_leader" },
        world_areas: [area("east", "german", true)],
    });
    assert.equal(missing.ai.review_orders(), false);
    assert.deepEqual(missing.journal, []);

    const inherited = leader({
        memory: Object.create({
            task_squad_leader: {
                orders: [defend_order([900, 0], false)],
                last_think_time: 0,
                think_interval: 0,
            },
        }),
        world_areas: [area("east", "german", true)],
    });
    assert.equal(inherited.ai.review_orders(), false);
    assert.deepEqual(inherited.journal, []);
    assert.equal(inherited.moves.length, 0);

    for (const stored of [null]) {
        const idle = leader({
            memory: { task_squad_leader: stored, current_task: "task_squad_leader" },
            world_areas: [area("east", "german", true)],
        });
        assert.equal(idle.ai.review_orders(), false);
        assert.deepEqual(idle.journal, []);
    }

    for (const stored of [false, 0, ""]) {
        const bad = leader({
            memory: { task_squad_leader: stored, current_task: "task_squad_leader" },
            world_areas: [area("east", "german", true)],
        });
        assert.throws(() => bad.ai.review_orders());
        assert.deepEqual(bad.journal, []);
    }

    const empty_task = leader({
        memory: { task_squad_leader: {}, current_task: "task_squad_leader" },
    });
    assert.throws(() => empty_task.ai.review_orders(), /KeyError: orders/);

    const hidden_orders = Object.create({
        orders: [defend_order([900, 0], false)],
    });
    const proto_orders = leader({
        memory: { task_squad_leader: hidden_orders, current_task: "task_squad_leader" },
    });
    assert.throws(() => proto_orders.ai.review_orders(), /KeyError: orders/);
    assert.equal(proto_orders.moves.length, 0);
});

test("empty order collections ask for a decision, a stored zero does not", () => {
    const east = area("east", "german", true);
    const listed = leader({ orders: [], world_areas: [east] });
    assert.equal(listed.ai.review_orders(), false);
    assert.equal(listed.journal[0], "Ordered squad to defend east");
    assert.equal(listed.memory.task_squad_leader.orders.length, 1);
    assert.ok(listed.memory.task_squad_leader.orders[0] instanceof TacticalOrder);
    assert.equal(listed.memory.task_squad_leader.orders[0].world_area, east);

    // {} and "" have len 0, so tactical_decision runs. With nowhere to go it
    // returns before the non-list push. A stored 0 has no len() and throws first.
    for (const orders of [{}, ""]) {
        let plans = 0;
        const h = leader({
            orders,
            world_areas: [],
            command_squad: {
                field_commander() {
                    return {
                        ai: {
                            command_ai: {
                                plan() {
                                    plans += 1;
                                    return { objective: null };
                                },
                                area_is_ours() {
                                    return false;
                                },
                                area_on_cooldown() {
                                    return false;
                                },
                            },
                        },
                    };
                },
            },
        });
        assert.equal(h.ai.review_orders(), false);
        assert.equal(plans, 1);
        assert.deepEqual(h.journal, []);
    }

    for (const orders of [0, false, null]) {
        let plans = 0;
        const h = leader({
            orders,
            world_areas: [area("east", "german", true)],
            command_squad: {
                field_commander() {
                    return {
                        ai: {
                            command_ai: {
                                plan() {
                                    plans += 1;
                                    return {};
                                },
                                area_is_ours() {
                                    return false;
                                },
                                area_on_cooldown() {
                                    return false;
                                },
                            },
                        },
                    };
                },
            },
        });
        assert.throws(() => h.ai.review_orders(), /len/);
        assert.equal(plans, 0);
        assert.deepEqual(h.journal, []);
    }
});

test("empty containers are not orders, and or falls through to recent fire", () => {
    const far = [900, 0];
    const ignored = leader({
        orders: [{
            order_defend_area: [],
            order_move_to_location: {},
            world_coords: far,
        }],
    });
    assert.equal(ignored.ai.review_orders(), false);
    assert.equal(ignored.moves.length, 0);

    const held = leader({
        orders: [{
            order_defend_area: ["hold"],
            order_move_to_location: false,
            world_coords: far,
            world_area: { is_contested: false },
        }],
        in_vehicle: false,
    });
    assert.equal(held.ai.review_orders(), true);
    assert.deepEqual(held.moves[0], [far, null]);

    const barn = { name: "barn", world_coords: [40, 0], collision_radius: 20 };
    const cover = (flag: any, last_gun_fired: number) => {
        const h = leader({
            orders: [{ is_retreat: false, order_defend_area: flag, world_coords: [0, 0] }],
            building: barn,
            last_gun_fired,
            world_seconds: 100,
            in_vehicle: false,
        });
        h.ai.think_fast();
        return h;
    };

    // [] and {} are not a defend order, so cover happens only when fire is recent.
    assert.equal(cover([], 0).moves.length, 0);
    assert.equal(cover({}, 0).moves.length, 0);
    assert.equal(cover([], 80).moves.length, 1);
    assert.deepEqual(cover([], 80).moves[0], [barn.world_coords, null]);
    assert.equal(cover([], 80).speeches[0], "Take cover in that barn");
    // last_gun_fired + 30 == world_seconds is not recent.
    assert.equal(cover([], 70).moves.length, 0);
    assert.equal(cover(["hold"], 0).moves.length, 1);
    assert.equal(cover({ hold: 1 }, 0).moves.length, 1);

    const retreat = leader({
        orders: [
            { is_retreat: [], order_defend_area: false },
            { is_retreat: ["back"], order_defend_area: true },
        ],
        building: barn,
        last_gun_fired: 80,
        world_seconds: 100,
    });
    retreat.ai.think_fast();
    assert.equal(retreat.moves.length, 0);
    assert.equal(retreat.speeches.length, 0);

    const walking = leader({
        orders: [{ is_retreat: false, order_defend_area: true, world_coords: [0, 0] }],
        building: barn,
        last_gun_fired: 0,
        world_seconds: 100,
        in_vehicle: {},
    });
    walking.ai.think_fast();
    assert.equal(walking.moves.length, 1);

    const riding = leader({
        orders: [{ is_retreat: false, order_defend_area: true, world_coords: [0, 0] }],
        building: barn,
        last_gun_fired: 0,
        world_seconds: 100,
        in_vehicle: { seat: 1 },
    });
    riding.ai.think_fast();
    assert.equal(riding.moves.length, 0);
});

test("defend, move, and list.remove keep identity and the first match only", () => {
    const order = defend_order([0, 0], true, false);
    const on_site = leader({ orders: [order], building: null });
    assert.equal(on_site.ai.review_orders(), false);
    assert.equal(order.was_contested, true);
    assert.equal(on_site.memory.task_squad_leader.orders.length, 1);

    const calm = defend_order([0, 0], false, true);
    const later = defend_order([0, 0], true, false);
    const done = leader({ orders: [calm, later], building: null });
    assert.equal(done.ai.review_orders(), false);
    assert.deepEqual(done.memory.task_squad_leader.orders, [later]);

    const doubled = defend_order([0, 0], false, true);
    const twins = leader({ orders: [doubled, doubled], building: null });
    assert.equal(twins.ai.review_orders(), false);
    assert.equal(twins.memory.task_squad_leader.orders.length, 1);
    assert.equal(twins.memory.task_squad_leader.orders[0], doubled);

    const empty_flag: any[] = [];
    const never = defend_order([0, 0], empty_flag, empty_flag);
    const stays = leader({ orders: [never], building: null });
    assert.equal(stays.ai.review_orders(), false);
    assert.equal(stays.memory.task_squad_leader.orders.length, 1);
    assert.equal(never.was_contested, empty_flag);

    const flagged = defend_order([0, 0], ["yes"], {});
    const marked = leader({ orders: [flagged], building: null });
    assert.equal(marked.ai.review_orders(), false);
    assert.equal(flagged.was_contested, true);

    const barn = { name: "shed", world_coords: [30, 0], collision_radius: 20 };
    const removed = defend_order([0, 0], false, { seen: true });
    const then_cover = leader({
        orders: [removed],
        building: barn,
        in_vehicle: [],
        last_gun_fired: -1000,
    });
    assert.equal(then_cover.ai.review_orders(), true);
    assert.equal(then_cover.memory.task_squad_leader.orders.length, 0);
    assert.deepEqual(then_cover.moves[0], [barn.world_coords, null]);

    const exact = defend_order([300, 0], false, false);
    const boundary = leader({ orders: [exact], building: null });
    assert.equal(boundary.ai.review_orders(), false);
    assert.equal(boundary.moves.length, 0);
    assert.equal(exact.was_contested, false);

    const move = {
        order_defend_area: false,
        order_move_to_location: ["go"],
        is_retreat: [],
        world_coords: [40, 0],
    };
    const keep = { order_defend_area: false, order_move_to_location: false };
    const arrived = leader({ orders: [move, keep] });
    assert.equal(arrived.ai.review_orders(), false);
    assert.deepEqual(arrived.memory.task_squad_leader.orders, [keep]);

    const same = {
        order_defend_area: false,
        order_move_to_location: true,
        world_coords: [0, 0],
    };
    const first_only = leader({ orders: [same, same] });
    assert.equal(first_only.ai.review_orders(), false);
    assert.equal(first_only.memory.task_squad_leader.orders.length, 1);

    const ghost = {
        order_defend_area: false,
        order_move_to_location: true,
        world_coords: [0, 0],
    };
    const orders = [ghost];
    (orders as any).indexOf = () => -1;
    const absent = leader({ orders });
    assert.throws(() => absent.ai.review_orders(), /list\.remove/);
    assert.equal(orders.length, 1);
    assert.equal(orders[0], ghost);
});

test("far defend and move orders drive transports and copy coordinates", () => {
    const dest = [640, 0];
    const walking = leader({
        orders: [defend_order(dest, false)],
        in_vehicle: false,
    });
    assert.equal(walking.ai.review_orders(), true);
    assert.deepEqual(walking.moves[0], [dest, null]);

    const transport = leader({
        orders: [defend_order(dest, false)],
        in_vehicle: true,
        crew: crew(["truck"]),
    });
    assert.equal(transport.ai.review_orders(), true);
    const driven = transport.memory.task_vehicle_crew.vehicle_order;
    assert.ok(driven instanceof VehicleOrder);
    assert.equal(driven.order_drive_to_coords, true);
    assert.equal(driven.exit_vehicle_when_finished, true);
    assert.deepEqual(driven.world_coords, dest);
    assert.notEqual(driven.world_coords, dest);
    dest[0] = 1;
    assert.equal(driven.world_coords[0], 640);

    const tank = leader({
        orders: [defend_order([640, 0], false)],
        in_vehicle: true,
        crew: crew([]),
    });
    assert.equal(tank.ai.review_orders(), true);
    assert.equal(tank.memory.task_vehicle_crew.vehicle_order.exit_vehicle_when_finished, false);

    const retreat = {
        order_defend_area: false,
        order_move_to_location: { go: true },
        is_retreat: ["back"],
        world_coords: [500, 0],
    };
    const on_foot = leader({ orders: [retreat], in_vehicle: [] });
    assert.equal(on_foot.ai.review_orders(), true);
    assert.equal(on_foot.moves[0].length, 3);
    assert.equal(on_foot.moves[0][0], retreat.world_coords);
    assert.equal(on_foot.moves[0][1], null);
    assert.equal(on_foot.moves[0][2], retreat.is_retreat);

    const mounted = leader({
        orders: [retreat],
        in_vehicle: true,
        crew: crew({}),
    });
    assert.equal(mounted.ai.review_orders(), true);
    assert.equal(mounted.memory.task_vehicle_crew.vehicle_order.is_retreat, retreat.is_retreat);
    assert.equal(mounted.memory.task_vehicle_crew.vehicle_order.exit_vehicle_when_finished, false);
    assert.notEqual(mounted.memory.task_vehicle_crew.vehicle_order.world_coords, retreat.world_coords);
});

test("contact, objectives, and contested areas follow the squad leader rules", () => {
    const east = area("east", "german", true);
    const west = area("west", "soviet", true);
    const stay = leader({
        human_targets: [1],
        vehicle_targets: [1],
        vehicles: [1, 2],
        world_areas: [east, west],
        orders: [],
    });
    assert.equal(stay.ai.review_orders(), false);
    assert.deepEqual(stay.journal, []);
    assert.equal(stay.memory.task_squad_leader.orders.length, 0);

    let issued: number[] | null = null;
    east.get_location = () => {
        issued = [7, 7];
        return issued;
    };
    const fall_back = leader({
        human_targets: [],
        vehicle_targets: [1],
        vehicles: [],
        faction: "german",
        world_areas: [west, east, area("north", "german", false)],
        orders: [],
    });
    assert.equal(fall_back.ai.tactical_decision(), undefined);
    assert.equal(fall_back.journal[0], "Ordered squad to fall back to east");
    assert.equal(fall_back.speeches[0], "Squad fall back to east!");
    const fallback_order = fall_back.memory.task_squad_leader.orders[0];
    assert.equal(fallback_order.order_move_to_location, true);
    assert.equal(fallback_order.is_retreat, false);
    assert.notEqual(fallback_order.world_coords, issued);
    assert.deepEqual(fallback_order.world_coords, [7, 7]);
    issued[0] = 99;
    assert.equal(fallback_order.world_coords[0], 7);

    const no_friend = leader({
        vehicle_targets: [1, 2],
        vehicles: [1],
        world_areas: [west],
        orders: [],
    });
    no_friend.ai.tactical_decision();
    assert.equal(no_friend.memory.task_squad_leader.orders.length, 0);
    assert.deepEqual(no_friend.journal, []);

    const spot = [1, 2];
    (spot as any).name = "spot";
    (spot as any).faction = "soviet";
    (spot as any).is_contested = false;
    (spot as any).get_location = () => [8, 8];
    const matched = leader({
        vehicle_targets: [1],
        vehicles: [],
        faction: [1, [2]],
        world_areas: [
            { name: "other", faction: [1, 3], is_contested: false, get_location: () => [0, 0] },
            { name: "pit", faction: [1, [2]], is_contested: false, get_location: () => [4, 4] },
        ],
    });
    matched.ai.tactical_decision();
    assert.equal(matched.journal[0], "Ordered squad to fall back to pit");

    const coerced = leader({
        vehicle_targets: [1],
        vehicles: [],
        faction: true,
        world_areas: [
            { name: "no", faction: false, is_contested: false, get_location: () => [0, 0] },
            { name: "yes", faction: 1, is_contested: false, get_location: () => [2, 2] },
        ],
    });
    coerced.ai.tactical_decision();
    assert.equal(coerced.journal[0], "Ordered squad to fall back to yes");

    let ours = 0;
    let cooled = 0;
    const objective = [10, 20];
    (objective as any).name = "pit";
    (objective as any).get_location = () => [3, 4];
    const command = (plan: any, hooks: any = {}) => ({
        field_commander() {
            return {
                ai: {
                    command_ai: {
                        plan() {
                            return plan;
                        },
                        area_is_ours(value: any) {
                            ours += 1;
                            return hooks.ours !== undefined ? hooks.ours : false;
                        },
                        area_on_cooldown(value: any) {
                            cooled += 1;
                            return hooks.cooldown !== undefined ? hooks.cooldown : false;
                        },
                    },
                },
            };
        },
    });

    ours = 0;
    const by_value = leader({
        command_squad: command({ objective }),
        world_areas: [[10, 20]],
        orders: [],
    });
    by_value.ai.tactical_decision();
    assert.equal(ours, 1);
    assert.equal(by_value.journal[0], "Ordered squad to defend pit");
    assert.equal(by_value.memory.task_squad_leader.orders[0].world_area, objective);
    assert.equal(by_value.memory.task_squad_leader.orders[0].order_defend_area, true);

    ours = 0;
    cooled = 0;
    const sentinel = false;
    const falsy_objective = leader({
        command_squad: command({ objective: sentinel }),
        world_areas: [sentinel],
        orders: [],
    });
    assert.throws(() => falsy_objective.ai.tactical_decision());
    assert.equal(ours, 1);
    assert.equal(cooled, 1);

    ours = 0;
    cooled = 0;
    const owned = area("ours", "german", false);
    const held_by_us = leader({
        command_squad: command({ objective: owned }, { ours: true }),
        world_areas: [owned],
        orders: [],
    });
    held_by_us.ai.tactical_decision();
    // area_is_ours returned true, so the objective cooldown was not called.
    // The later candidate filter calls it once and then moves.
    assert.equal(ours, 1);
    assert.equal(cooled, 1);
    assert.equal(held_by_us.journal[0], "Ordered squad to move to ours");

    ours = 0;
    const hill = area("hill", "german", false);
    const inherited_objective = Object.create({ objective: hill });
    const hidden = leader({
        command_squad: command(inherited_objective),
        world_areas: [hill],
        orders: [],
    });
    hidden.ai.tactical_decision();
    assert.equal(ours, 0);
    assert.equal(hidden.journal[0], "Ordered squad to move to hill");

    ours = 0;
    cooled = 0;
    const not_in_list = area("gone", "german", false);
    const skipped = leader({
        command_squad: command({ objective: not_in_list }),
        world_areas: [hill],
        orders: [],
    });
    skipped.ai.tactical_decision();
    // The objective is not in the area list, so area_is_ours never runs.
    // Cooldown runs once later, while picking a random area.
    assert.equal(ours, 0);
    assert.equal(cooled, 1);
    assert.equal(skipped.journal[0], "Ordered squad to move to hill");

    const live = area("live", "german", true);
    const quiet = leader({
        command_squad: {
            field_commander() {
                return {
                    ai: {
                        command_ai: null,
                    },
                };
            },
        },
        world_areas: [live],
        orders: [],
    });
    quiet.owner.ai.squad.command_squad = {
        field_commander() {
            return null;
        },
    };
    quiet.ai.tactical_decision();
    assert.equal(quiet.journal[0], "Ordered squad to defend live");

    const none = leader({
        command_squad: null,
        world_areas: {},
        orders: [],
    });
    none.ai.tactical_decision();
    assert.equal(none.memory.task_squad_leader.orders.length, 0);

    const hot = area("hot", "german", true);
    const cool_skip = leader({
        command_squad: command({ objective: null }, { cooldown: ["yes"] }),
        world_areas: [hot],
        orders: [],
    });
    cool_skip.ai.tactical_decision();
    assert.equal(cool_skip.memory.task_squad_leader.orders.length, 0);

    const zero_cool = leader({
        command_squad: command({ objective: null }, { cooldown: 0 }),
        world_areas: [hot],
        orders: [],
    });
    zero_cool.ai.tactical_decision();
    assert.equal(zero_cool.journal[0], "Ordered squad to defend hot");

    const empty_cool = leader({
        command_squad: command({ objective: null }, { cooldown: [] }),
        world_areas: [area("warm", "german", true)],
        orders: [],
    });
    empty_cool.ai.tactical_decision();
    assert.equal(empty_cool.journal[0], "Ordered squad to defend warm");

    const open = area("open", "german", false);
    const filtered = leader({
        command_squad: command({ objective: null }, { cooldown: 0 }),
        world_areas: [open],
        orders: [],
    });
    filtered.ai.tactical_decision();
    assert.equal(filtered.memory.task_squad_leader.orders.length, 0);

    const kept = area("kept", "german", false);
    const explicit = leader({
        command_squad: command({ objective: null }, { cooldown: false }),
        world_areas: [kept],
        orders: [],
    });
    explicit.ai.tactical_decision();
    assert.equal(explicit.journal[0], "Ordered squad to move to kept");

    const first = area("first", "soviet", false);
    const second = area("second", "soviet", false);
    random.seed(4);
    const picked = random.choice([first, second]);
    random.seed(4);
    const roll = leader({
        world_areas: [first, second],
        orders: [],
    });
    roll.ai.tactical_decision();
    assert.equal(roll.journal[0], "Ordered squad to move to " + picked.name);
    assert.equal(roll.memory.task_squad_leader.orders[0] instanceof TacticalOrder, true);
});

test("think timing keeps a stored zero and ignores an inherited current task", () => {
    const fast = leader({
        last_think_time: 0,
        think_interval: 10,
        world_seconds: 10,
        in_building: [],
    });
    fast.ai.update_task_squad_leader();
    assert.equal(fast.memory.task_squad_leader.last_think_time, 0);
    assert.equal(fast.owner.ai.squad.max_distance_human, 300);
    assert.equal(fast.thought(), 1);

    const inside = leader({
        last_think_time: 0,
        think_interval: 10,
        world_seconds: 10,
        in_building: { room: 1 },
        current_task: "",
    });
    inside.ai.update_task_squad_leader();
    assert.equal(inside.owner.ai.squad.max_distance_human, 75);
    assert.equal(inside.thought(), 0);

    const slow = leader({
        last_think_time: 0,
        think_interval: 0,
        world_seconds: 0.25,
        world_areas: [area("east", "german", true)],
        orders: [],
    });
    slow.ai.update_task_squad_leader();
    assert.equal(slow.memory.task_squad_leader.last_think_time, 0.25);
    assert.ok(slow.memory.task_squad_leader.think_interval >= 0.5);
    assert.ok(slow.memory.task_squad_leader.think_interval <= 5);
    assert.equal(slow.journal[0], "Ordered squad to defend east");
    assert.equal(slow.thought(), 1);

    const task = {
        orders: [],
        think_interval: 10,
    };
    const inherited_time = Object.create({ last_think_time: 0 });
    Object.assign(inherited_time, task);
    const hidden_time = leader({
        memory: {
            current_task: "task_squad_leader",
            task_squad_leader: inherited_time,
        },
        world_seconds: 50,
    });
    assert.throws(() => hidden_time.ai.update_task_squad_leader(), /KeyError: last_think_time/);
    assert.equal(hidden_time.thought(), 0);

    for (const current_task of ["", false, 0, null]) {
        const h = leader({
            current_task,
            last_think_time: 0,
            think_interval: 100,
            world_seconds: 1,
        });
        h.ai.update_task_squad_leader();
        assert.equal(h.thought(), 0);
    }

    const proto = Object.create({ current_task: "task_squad_leader" });
    proto.task_squad_leader = {
        orders: [],
        last_think_time: 0,
        think_interval: 100,
    };
    const inherited_task = leader({
        memory: proto,
        world_seconds: 1,
    });
    inherited_task.ai.update_task_squad_leader();
    assert.equal(inherited_task.thought(), 0);

    const moving = leader({
        last_think_time: 0,
        think_interval: 1,
        world_seconds: 5,
        orders: [defend_order([800, 0], false)],
        move_switches_task: true,
    });
    moving.ai.update_task_squad_leader();
    assert.equal(moving.moves.length, 1);
    assert.equal(moving.thought(), 0);
    assert.equal(moving.memory.current_task, "task_move_to_location");

    const civilian = leader({
        is_civilian: { kind: "refugee" },
        last_gun_fired: 90,
        world_seconds: 100,
        memory: { current_task: "task_squad_leader" },
    });
    civilian.ai.update_task_squad_leader();
    assert.equal(civilian.fled(), 1);
    assert.equal(civilian.thought(), 0);

    const quiet_civilian = leader({
        is_civilian: true,
        last_gun_fired: 70,
        world_seconds: 100,
    });
    quiet_civilian.ai.update_task_squad_leader();
    assert.equal(quiet_civilian.fled(), 0);
    assert.equal(quiet_civilian.thought(), 1);

    const not_civilian = leader({
        is_civilian: [],
        last_gun_fired: 90,
        world_seconds: 100,
    });
    not_civilian.ai.update_task_squad_leader();
    assert.equal(not_civilian.fled(), 0);
    assert.equal(not_civilian.thought(), 1);

    // An empty dict is not a civilian, so the far defend order still starts a walk.
    const civilian_review = leader({
        is_civilian: {},
        orders: [defend_order([900, 0], false)],
    });
    assert.equal(civilian_review.ai.review_orders(), true);
    assert.equal(civilian_review.moves.length, 1);

    const armed = leader({
        is_civilian: { armed: true },
        orders: [defend_order([900, 0], false)],
    });
    assert.equal(armed.ai.review_orders(), false);
    assert.equal(armed.moves.length, 0);
});

test("defend cover stays inside the 300-unit defend radius", () => {
    const far_barn = { name: "barn", world_coords: [400, 0], collision_radius: 20 };
    const near_barn = { name: "shed", world_coords: [80, 0], collision_radius: 20 };
    const defend_at = [0, 0];

    const far_review = leader({
        orders: [defend_order(defend_at, false)],
        coords: [0, 0],
        building: far_barn,
        in_vehicle: false,
    });
    assert.equal(far_review.ai.review_orders(), false);
    assert.equal(far_review.moves.length, 0);
    assert.equal(far_review.memory.task_squad_leader.orders.length, 1);

    const far_fast = leader({
        orders: [defend_order(defend_at, false)],
        coords: [0, 0],
        building: far_barn,
        last_gun_fired: 80,
        world_seconds: 100,
        in_vehicle: false,
    });
    far_fast.ai.think_fast();
    assert.equal(far_fast.moves.length, 0);
    assert.equal(far_fast.speeches.length, 0);

    const near_review = leader({
        orders: [defend_order(defend_at, false)],
        coords: [0, 0],
        building: near_barn,
        in_vehicle: false,
    });
    assert.equal(near_review.ai.review_orders(), true);
    assert.deepEqual(near_review.moves[0], [near_barn.world_coords, null]);

    const near_fast = leader({
        orders: [defend_order(defend_at, false)],
        coords: [0, 0],
        building: near_barn,
        last_gun_fired: 0,
        world_seconds: 100,
        in_vehicle: false,
    });
    near_fast.ai.think_fast();
    assert.equal(near_fast.moves.length, 1);
    assert.deepEqual(near_fast.moves[0], [near_barn.world_coords, null]);
    assert.equal(near_fast.speeches[0], "Take cover in that shed");

    // a building exactly 300 from the defend point is still inside the radius
    const edge_barn = { name: "edge", world_coords: [300, 0], collision_radius: 20 };
    const edge = leader({
        orders: [defend_order(defend_at, false)],
        coords: [0, 0],
        building: edge_barn,
        in_vehicle: false,
    });
    assert.equal(edge.ai.review_orders(), true);
    assert.deepEqual(edge.moves[0], [edge_barn.world_coords, null]);
});

test("recent gunfire does not divert an active move order to a building", () => {
    const barn = { name: "barn", world_coords: [40, 0], collision_radius: 20 };
    const move = {
        order_defend_area: false,
        order_move_to_location: true,
        is_retreat: false,
        world_coords: [800, 0],
    };
    const marching = leader({
        orders: [move],
        coords: [0, 0],
        building: barn,
        last_gun_fired: 80,
        world_seconds: 100,
        in_vehicle: false,
    });
    marching.ai.think_fast();
    assert.equal(marching.moves.length, 0);
    assert.equal(marching.speeches.length, 0);

    // with no move or retreat order, recent fire can still send the leader to cover
    const idle = leader({
        orders: [],
        coords: [0, 0],
        building: barn,
        last_gun_fired: 80,
        world_seconds: 100,
        in_vehicle: false,
    });
    idle.ai.think_fast();
    assert.equal(idle.moves.length, 1);
    assert.deepEqual(idle.moves[0], [barn.world_coords, null]);
});

test("uncontested defend completes after the hold timer and resets when contested", () => {
    const order = defend_order([0, 0], false, false);
    const holding = leader({
        orders: [order],
        coords: [0, 0],
        building: null,
        world_seconds: 10,
    });
    assert.equal(holding.ai.review_orders(), false);
    assert.equal(order.uncontested_hold_start, 10);
    assert.equal(holding.memory.task_squad_leader.orders.length, 1);

    holding.owner.world.world_seconds = 84;
    assert.equal(holding.ai.review_orders(), false);
    assert.equal(holding.memory.task_squad_leader.orders.length, 1);

    holding.owner.world.world_seconds = 85;
    assert.equal(holding.ai.review_orders(), false);
    assert.equal(holding.memory.task_squad_leader.orders.length, 0);

    const contested = defend_order([0, 0], false, false);
    const fight = leader({
        orders: [contested],
        coords: [0, 0],
        building: null,
        world_seconds: 10,
    });
    assert.equal(fight.ai.review_orders(), false);
    assert.equal(contested.uncontested_hold_start, 10);

    contested.world_area.is_contested = true;
    fight.owner.world.world_seconds = 40;
    assert.equal(fight.ai.review_orders(), false);
    assert.equal(contested.was_contested, true);
    assert.equal(contested.uncontested_hold_start, null);
    assert.equal(fight.memory.task_squad_leader.orders.length, 1);

    contested.world_area.is_contested = false;
    fight.owner.world.world_seconds = 41;
    assert.equal(fight.ai.review_orders(), false);
    assert.equal(fight.memory.task_squad_leader.orders.length, 0);
});

test("unknown order type at the front of the queue is dropped", () => {
    const follow = defend_order([900, 0], false);
    const wedged = leader({
        orders: [
            { order_defend_area: false, order_move_to_location: false, order_move_towed_object: true },
            follow,
        ],
        in_vehicle: false,
    });
    assert.equal(wedged.ai.review_orders(), false);
    assert.deepEqual(wedged.memory.task_squad_leader.orders, [follow]);
    assert.equal(wedged.moves.length, 0);

    assert.equal(wedged.ai.review_orders(), true);
    assert.deepEqual(wedged.moves[0], [follow.world_coords, null]);
});
