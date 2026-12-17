/**
 * Command-AI semantics that the py_* cleanup has to keep:
 * empty containers, stored falsy dict values, pop, negative indexes,
 * floor division, stable sort ties, and the order a commander writes.
 */

import assert from "node:assert/strict";
import { test } from "node:test";

import {
    ABANDON_SECONDS,
    AIHumanCommand,
    CONTROL_DISTANCE,
    HOLD_DISTANCE,
    RADIO_CONTROL_DISTANCE,
    RESERVE_MIN_CONTROLLED,
    SETTLE_SECONDS,
} from "../code/ai/ai_human_command.js";

const HAS_OWN = Object.prototype.hasOwnProperty;

function make_area(name: string, extra: any = {}): any {
    const coords = extra.coords ?? [0, 0];
    const location = extra.location ?? [coords[0], coords[1]];
    return {
        name,
        faction: extra.faction ?? "soviet",
        is_contested: extra.contested === true,
        world_coords: coords,
        size: extra.size ?? 200,
        enemy: extra.enemy ?? 0,
        friendly: extra.friendly ?? 0,
        get_location(): number[] {
            return location;
        },
    };
}

function make_radio(frequency: any, power_on: boolean): any {
    const calls = { on: 0, sent: [] as string[] };
    const radio = {
        is_radio: true,
        ai: {
            current_frequency: frequency,
            power_on,
            turn_power_on(): void {
                calls.on += 1;
                this.power_on = true;
            },
            send_message(line: string): void {
                calls.sent.push(line);
            },
        },
    };
    return { radio, calls };
}

interface Soldier {
    human: any;
    journal: string[];
    speeches: string[];
    moves: any[];
}

function make_soldier(name: string, coords: number[], extra: any = {}): Soldier {
    const journal: string[] = [];
    const speeches: string[] = [];
    const moves: any[] = [];
    const human: any = {
        name,
        world_coords: coords,
        is_human: true,
        is_player: extra.player === true,
        ai: {
            is_field_commander: extra.commander === true,
            is_civilian: extra.civilian === true,
            blood_pressure: extra.blood_pressure ?? 120,
            memory: extra.memory ?? { current_task: "task_think" },
            human_targets: extra.human_targets ?? [],
            vehicle_targets: extra.vehicle_targets ?? [],
            large_pickup: extra.pickup ?? null,
            squad: null,
            in_vehicle(): boolean {
                return extra.in_vehicle === true;
            },
            speak(line: string): void {
                speeches.push(line);
            },
            add_journal_entry(line: string): void {
                journal.push(line);
            },
            switch_task_move_to_location(dest: any): void {
                moves.push(dest);
            },
            switch_task_think(): void {
                human.ai.memory.switched_think = (human.ai.memory.switched_think ?? 0) + 1;
            },
            give_squad_order(order: any): void {
                const memory = human.ai.memory;
                if (!HAS_OWN.call(memory, "task_squad_leader")) {
                    memory.task_squad_leader = { orders: [] };
                }
                memory.task_squad_leader.orders = [order];
            },
        },
    };
    return { human, journal, speeches, moves };
}

interface Battle {
    cmd: AIHumanCommand;
    owner: any;
    world: any;
    tactical: any;
    squad: any;
    journal: string[];
    speeches: string[];
    moves: any[];
}

function make_battle(extra: any = {}): Battle {
    const tac: any = {
        faction: extra.faction ?? "german",
        hostile_factions: extra.hostile ?? ["soviet"],
        spawn_location: extra.spawn ?? [0, 0],
        squads: [] as any[],
        radio_frequency: extra.frequency ?? 21,
        get_area_enemy_count(area: any): any {
            return area.enemy ?? 0;
        },
        get_area_friendly_count(area: any): any {
            return area.friendly ?? 0;
        },
        get_threat_direction(_coords: any): number {
            return 45;
        },
    };
    if (extra.enemy_count) {
        tac.get_area_enemy_count = extra.enemy_count;
    }
    if (extra.friendly_count) {
        tac.get_area_friendly_count = extra.friendly_count;
    }
    const world: any = {
        world_seconds: extra.seconds ?? 1000,
        world_areas: extra.areas ?? [],
        player: extra.player === undefined ? null : extra.player,
        text_queue: extra.text_queue ?? [],
    };
    const leader = make_soldier(extra.name ?? "Otto", extra.coords ?? [0, 0], {
        commander: extra.commander !== false,
        civilian: extra.civilian === true,
        blood_pressure: extra.blood_pressure ?? 120,
        in_vehicle: extra.in_vehicle === true,
        memory: extra.memory ?? { current_task: extra.task ?? "task_command" },
        pickup: extra.pickup ?? null,
    });
    const squad: any = {
        faction: tac.faction,
        faction_tactical: tac,
        members: extra.members ?? [leader.human],
        squad_leader: leader.human,
        command_squad: null,
        commanded_squads: [] as any[],
        last_command_order_time: 0,
        field_commander(): any {
            for (const member of this.members) {
                if (member.is_human && member.ai.is_field_commander) {
                    return member;
                }
            }
            return null;
        },
    };
    leader.human.world = world;
    leader.human.ai.squad = squad;
    for (const member of squad.members) {
        member.ai.squad = squad;
        member.world = world;
    }
    tac.squads.push(squad);
    return {
        cmd: new AIHumanCommand(leader.human),
        owner: leader.human,
        world,
        tactical: tac,
        squad,
        journal: leader.journal,
        speeches: leader.speeches,
        moves: leader.moves,
    };
}

function attach_squad(battle: Battle, leader_name: string, coords: number[], extra: any = {}): any {
    const leader = make_soldier(leader_name, coords, extra);
    const members = extra.members ?? [leader.human];
    if (members.indexOf(leader.human) === -1) {
        members.unshift(leader.human);
    }
    const squad: any = {
        faction: battle.tactical.faction,
        faction_tactical: battle.tactical,
        members,
        squad_leader: extra.leader === undefined ? leader.human : extra.leader,
        command_squad: extra.command_squad === undefined ? null : extra.command_squad,
        commanded_squads: [],
        last_command_order_time: extra.last_order ?? 0,
        field_commander(): any {
            for (const member of this.members) {
                if (member.is_human && member.ai.is_field_commander) {
                    return member;
                }
            }
            return null;
        },
    };
    for (const member of members) {
        member.ai.squad = squad;
        member.world = battle.world;
    }
    squad.leader_bundle = leader;
    battle.tactical.squads.push(squad);
    return squad;
}

function order_to(squad: any, area: any, extra: any = {}): any {
    const order = {
        world_area: area,
        is_retreat: extra.retreat === true,
        world_coords: extra.coords ?? [0, 0],
        order_text: extra.text ?? "",
    };
    const leader = squad.squad_leader;
    if (!HAS_OWN.call(leader.ai.memory, "task_squad_leader")) {
        leader.ai.memory.task_squad_leader = { orders: [] };
    }
    leader.ai.memory.task_squad_leader.orders = [order];
    return order;
}

test("stored abandon time of 0 or false is a real cooldown, and pop removes it", () => {
    const hill = make_area("Hill", { contested: true, enemy: 4, faction: "soviet" });
    const battle = make_battle({ areas: [hill], seconds: 0 });
    battle.cmd.abandon_area(hill);
    assert.equal(battle.cmd.plan().abandoned.get(hill), 0);
    assert.equal(battle.cmd.area_on_cooldown(hill), true);
    assert.equal(battle.cmd.plan().abandoned.has(hill), true);

    battle.cmd.plan().abandoned.set(hill, false);
    battle.world.world_seconds = 10;
    assert.equal(battle.cmd.area_on_cooldown(hill), true);
    assert.equal(battle.cmd.plan().abandoned.get(hill), false);

    hill.is_contested = false;
    hill.enemy = 0;
    assert.equal(battle.cmd.area_on_cooldown(hill), false);
    assert.equal(battle.cmd.plan().abandoned.has(hill), false);

    battle.world.world_seconds = 0;
    battle.cmd.abandon_area(hill);
    battle.world.world_seconds = ABANDON_SECONDS;
    hill.is_contested = true;
    hill.enemy = 3;
    assert.equal(battle.cmd.area_on_cooldown(hill), false);
    assert.equal(battle.cmd.plan().abandoned.has(hill), false);

    battle.cmd.plan().abandoned.set(hill, 0);
    battle.world.world_seconds = ABANDON_SECONDS - 1;
    assert.equal(battle.cmd.area_on_cooldown(hill), true);

    hill.is_contested = false;
    hill.enemy = 1;
    assert.equal(battle.cmd.area_on_cooldown(hill), true);
    hill.is_contested = true;
    hill.enemy = 0;
    assert.equal(battle.cmd.area_on_cooldown(hill), true);
});

test("abandon pops a watch that was never started and clears only that objective", () => {
    const hill = make_area("Hill", { contested: true });
    const mill = make_area("Mill", { contested: true });
    const battle = make_battle({ areas: [hill, mill], seconds: 12 });
    const plan = battle.cmd.plan();
    plan.objective = hill;
    plan.watched.set(mill, { since: 1, samples: [] });
    battle.cmd.abandon_area(hill);
    assert.equal(plan.abandoned.get(hill), 12);
    assert.equal(plan.objective, null);
    assert.equal(plan.watched.has(mill), true);

    plan.objective = mill;
    battle.cmd.abandon_area(hill);
    assert.equal(plan.objective, mill);
});

test("enemy and friendly counts use `or 0`, including empty containers and NaN", () => {
    const hill = make_area("Hill", { contested: true, faction: "soviet" });
    const battle = make_battle({
        areas: [hill],
        seconds: 50,
        enemy_count(area: any): any {
            return area.enemy;
        },
        friendly_count(area: any): any {
            return area.friendly;
        },
    });
    battle.cmd.plan().objective = hill;
    const stored: any[] = [null, false, "", [], {}, { n: 1 }, 0, NaN, 4];
    for (const value of stored) {
        hill.enemy = value;
        hill.friendly = value;
        battle.cmd.plan().watched.delete(hill);
        battle.cmd.sample_plan([]);
        const sample = battle.cmd.plan().watched.get(hill).samples.at(-1);
        const expected = value === 0 || value === null || value === false || value === ""
            || (Array.isArray(value) && value.length === 0)
            || (value !== null && typeof value === "object" && !Array.isArray(value) && Object.keys(value).length === 0)
            ? 0
            : value;
        assert.equal(Object.is(sample[1], expected), true, "friendly " + String(value));
        assert.equal(Object.is(sample[2], expected), true, "enemy " + String(value));
    }
});

test("negative sample indexes, not the front of the list, decide a lost fight", () => {
    const hill = make_area("Hill", { contested: true, enemy: 3, friendly: 1 });
    const battle = make_battle({ areas: [hill], seconds: 100 });
    const squad = attach_squad(battle, "Hans", [10, 0]);
    order_to(squad, hill);
    const watch = { since: 0, samples: [[0, 0, 0], [1, 9, 1], [2, 0, 4]] };
    battle.cmd.plan().watched.set(hill, watch);
    assert.equal(battle.cmd.defenders_gone(hill), true);

    watch.samples = [[0, 5, 1]];
    assert.equal(battle.cmd.defenders_gone(hill), false);
    battle.cmd.plan().watched.delete(hill);
    assert.equal(battle.cmd.defenders_gone(hill), false);
    battle.cmd.plan().watched.set(hill, { since: 0, samples: [[0, 0, 1], [1, 0, 1]] });
    assert.equal(battle.cmd.defenders_gone(hill), false);
    battle.cmd.plan().watched.set(hill, { since: 0, samples: [[0, 5, 1], [1, 2, 1]] });
    assert.equal(battle.cmd.defenders_gone(hill), false);

    // length 4: -3 is the second sample (friendly 7), not the first (friendly 100).
    battle.world.world_seconds = SETTLE_SECONDS;
    battle.cmd.plan().watched.set(hill, {
        since: 0,
        samples: [
            [0, 100, 0],
            [1, 7, 0],
            [2, 8, 9],
            [3, 4, 5],
        ],
    });
    assert.equal(battle.cmd.fight_is_lost(hill, [squad]), false);

    battle.cmd.plan().watched.set(hill, {
        since: 0,
        samples: [
            [0, 10, 1],
            [1, 4, 9],
        ],
    });
    squad.members = [squad.squad_leader, { is_player: false }, { is_player: false }];
    battle.cmd.sample_plan([squad]);
    squad.members = [squad.squad_leader];
    const half = battle.cmd.plan().watched.get(hill);
    half.since = 0;
    half.samples = [
        [0, 10, 1],
        [1, 4, 9],
    ];
    battle.world.world_seconds = SETTLE_SECONDS;
    assert.equal(battle.cmd.fight_is_lost(hill, [squad]), true);

    const records: any[] = Array.from(battle.cmd.plan().strength.values());
    assert.equal(records.length, 1);
    assert.equal(records[0].count, 3);
    squad.members = [];
    records[0].count = 0;
    battle.cmd.plan().watched.set(hill, {
        since: 0,
        samples: [
            [0, 10, 1],
            [1, 4, 9],
        ],
    });
    // a stored count of 0 is real, so a wiped squad is not treated as cut in half
    assert.equal(battle.cmd.fight_is_lost(hill, [squad]), false);
});

test("reading_is_bad keeps a stored earlier count of 0 distinct from a missing one", () => {
    const battle = make_battle();
    assert.equal(battle.cmd.reading_is_bad(0, 9, 5), false);
    assert.equal(battle.cmd.reading_is_bad(4, 8, null), true);
    assert.equal(battle.cmd.reading_is_bad(4, 5, null), false);
    assert.equal(battle.cmd.reading_is_bad(4, 5, 6), true);
    assert.equal(battle.cmd.reading_is_bad(4, 5, 0), false);
    assert.equal(battle.cmd.reading_is_bad(4, 5, 4), false);
});

test("floor division of the squad count sets the objective concentration", () => {
    const hill = make_area("Hill", { contested: true, enemy: 0, friendly: 5 });
    const battle = make_battle({ areas: [hill] });
    const quiet = [0, 1, 2, 3, 4, 5, 6, 7, 100];
    const quiet_expected = [2, 2, 2, 2, 2, 2, 3, 3, 3];
    for (let i = 0; i < quiet.length; i++) {
        const controlled = new Array(quiet[i]);
        assert.equal(
            battle.cmd.desired_objective_squads(hill, controlled),
            quiet_expected[i],
            "quiet " + quiet[i],
        );
    }
    hill.enemy = 9;
    hill.friendly = 1;
    const pressed = [0, 1, 2, 3, 4, 5, 6, 7, 100];
    const pressed_expected = [2, 2, 2, 2, 3, 3, 4, 4, 4];
    for (let i = 0; i < pressed.length; i++) {
        const controlled = new Array(pressed[i]);
        assert.equal(
            battle.cmd.desired_objective_squads(hill, controlled),
            pressed_expected[i],
            "pressed " + pressed[i],
        );
    }
    // null count is falsy and becomes 0, so the fight is not "enemy ahead"
    hill.enemy = null;
    hill.friendly = null;
    assert.equal(battle.cmd.desired_objective_squads(hill, new Array(6)), 3);
});

test("objective sort is stable: contested first, then more enemies, ties keep area order", () => {
    const low = make_area("Low", { contested: true, enemy: 1, faction: "soviet" });
    const high_a = make_area("HighA", { contested: true, enemy: 5, faction: "soviet" });
    const high_b = make_area("HighB", { contested: true, enemy: 5, faction: "soviet" });
    const rear = make_area("Rear", { contested: false, enemy: 100, faction: "soviet" });
    const empty_flag = make_area("Empty", { contested: false, enemy: 100, faction: "soviet" });
    empty_flag.is_contested = {};
    const battle = make_battle({ areas: [low, high_a, high_b, rear, empty_flag] });
    assert.equal(battle.cmd.pick_objective(), high_a);

    let calls = 0;
    battle.tactical.get_area_enemy_count = (area: any) => {
        calls += 1;
        return area.enemy;
    };
    calls = 0;
    battle.cmd.pick_objective();
    assert.equal(calls, 5);

    high_a.enemy = 0;
    high_b.enemy = 0;
    low.enemy = 0;
    rear.enemy = 0;
    empty_flag.enemy = 0;
    battle.cmd.plan().abandoned.set(high_a, battle.world.world_seconds);
    assert.equal(battle.cmd.pick_objective(), low);
});

test("uncovered and outnumbered sorts prefer the objective, then the larger gap, and keep ties", () => {
    const objective = make_area("Obj", { contested: true, enemy: 1, friendly: 0, faction: "soviet" });
    const contested = make_area("Hot", { contested: true, enemy: 9, friendly: 0, faction: "soviet" });
    const quiet = make_area("Quiet", { contested: false, enemy: 50, friendly: 0, faction: "soviet" });
    const battle = make_battle({ areas: [objective, contested, quiet] });
    const counts = new Map();
    assert.equal(battle.cmd.pick_uncovered([objective, contested, quiet], counts, objective), objective);

    counts.set(objective, 1);
    assert.equal(battle.cmd.pick_uncovered([objective, contested, quiet], counts, objective), contested);
    counts.set(objective, 0);
    assert.equal(battle.cmd.pick_uncovered([objective, contested, quiet], counts, objective), objective);

    const gap_small = make_area("Small", { contested: true, enemy: 2, friendly: 1, faction: "soviet" });
    const gap_tie_a = make_area("TieA", { contested: true, enemy: 5, friendly: 1, faction: "soviet" });
    const gap_tie_b = make_area("TieB", { contested: true, enemy: 6, friendly: 2, faction: "soviet" });
    battle.world.world_areas = [gap_small, gap_tie_a, gap_tie_b];
    battle.cmd.plan().objective = null;
    // every area already has a squad, so this is the outnumbered branch, not uncovered
    const even = new Map();
    even.set(gap_small, 1);
    even.set(gap_tie_a, 1);
    even.set(gap_tie_b, 1);
    assert.equal(
        battle.cmd.pick_target([gap_small, gap_tie_a, gap_tie_b], even, new Array(2)),
        gap_tie_a,
    );
    even.set(gap_tie_a, 2);
    assert.equal(
        battle.cmd.pick_target([gap_small, gap_tie_a, gap_tie_b], even, new Array(2)),
        gap_tie_b,
    );
});

test("nearest squad walks every leader after the first and keeps an equal distance", () => {
    const battle = make_battle();
    const far = attach_squad(battle, "Far", [30, 0]);
    const near = attach_squad(battle, "Near", [5, 0]);
    const mid = attach_squad(battle, "Mid", [12, 0]);
    assert.equal(battle.cmd.nearest_squad([far, near, mid], [0, 0]), near);
    assert.equal(battle.cmd.nearest_squad([near], [0, 0]), near);
    const tied_a = attach_squad(battle, "A", [8, 0]);
    const tied_b = attach_squad(battle, "B", [8, 0]);
    assert.equal(battle.cmd.nearest_squad([tied_a, tied_b], [0, 0]), tied_a);
});

test("empty target lists and empty dicts do not block a squad, and the vehicle list is unread", () => {
    const hill = make_area("Hill", { contested: true, faction: "soviet", coords: [500, 0] });
    const battle = make_battle({ areas: [hill] });
    const squad = attach_squad(battle, "Hans", [20, 0]);
    assert.equal(battle.cmd.subordinate_eligible(squad, [hill]), true);

    squad.squad_leader.ai.human_targets = {};
    squad.squad_leader.ai.vehicle_targets = {};
    assert.equal(battle.cmd.subordinate_eligible(squad, [hill]), true);

    squad.squad_leader.ai.human_targets = [];
    squad.squad_leader.ai.vehicle_targets = [{}];
    assert.equal(battle.cmd.subordinate_eligible(squad, [hill]), false);

    let vehicle_reads = 0;
    squad.squad_leader.ai.human_targets = [{}];
    Object.defineProperty(squad.squad_leader.ai, "vehicle_targets", {
        configurable: true,
        get(): any[] {
            vehicle_reads += 1;
            return [];
        },
    });
    assert.equal(battle.cmd.subordinate_eligible(squad, [hill]), false);
    assert.equal(vehicle_reads, 0);

    delete squad.squad_leader.ai.vehicle_targets;
    squad.squad_leader.ai.vehicle_targets = [];
    squad.squad_leader.ai.human_targets = { spotter: true };
    assert.equal(battle.cmd.subordinate_eligible(squad, [hill]), false);

    squad.squad_leader.ai.human_targets = [];
    squad.squad_leader.ai.memory = Object.create({ current_task: "task_engage_enemy" });
    assert.equal(battle.cmd.subordinate_eligible(squad, [hill]), true);

    squad.squad_leader.ai.memory = { current_task: 0 };
    assert.equal(battle.cmd.subordinate_eligible(squad, [hill]), true);
    squad.squad_leader.ai.memory = { current_task: false };
    assert.equal(battle.cmd.subordinate_eligible(squad, [hill]), true);
    squad.squad_leader.ai.memory = { current_task: "" };
    assert.equal(battle.cmd.subordinate_eligible(squad, [hill]), true);
    squad.squad_leader.ai.memory = { current_task: "task_engage_enemy" };
    assert.equal(battle.cmd.subordinate_eligible(squad, [hill]), false);
});

test("eligibility redirects a squad only off a spare priority area onto the objective", () => {
    const objective = make_area("Obj", { contested: true, faction: "soviet", coords: [800, 0], size: 50 });
    const other = make_area("Other", { contested: true, faction: "soviet", coords: [100, 0], size: 30 });
    const quiet = make_area("Quiet", { contested: false, faction: "german", coords: [50, 0] });
    const battle = make_battle({ areas: [objective, other, quiet] });
    battle.cmd.plan().objective = objective;
    const squad = attach_squad(battle, "Hans", [400, 0]);
    const priority = [objective, other];
    const counts = new Map();
    counts.set(other, 2);

    assert.equal(battle.cmd.subordinate_order(squad), null);
    squad.squad_leader = null;
    assert.equal(battle.cmd.subordinate_eligible(squad, priority, counts, objective), false);
    assert.equal(battle.cmd.subordinate_order(squad), null);

    squad.squad_leader = squad.members[0];
    squad.last_command_order_time = battle.world.world_seconds - 10;
    assert.equal(battle.cmd.subordinate_eligible(squad, priority, counts, objective), false);
    squad.last_command_order_time = battle.world.world_seconds - 60;
    assert.equal(battle.cmd.subordinate_eligible(squad, priority, counts, objective), true);

    const retreat = order_to(squad, other, { retreat: true });
    assert.equal(battle.cmd.subordinate_eligible(squad, priority, counts, objective), false);
    retreat.is_retreat = false;
    assert.equal(battle.cmd.subordinate_eligible(squad, priority, counts, other), false);

    retreat.world_area = null;
    assert.equal(battle.cmd.subordinate_eligible(squad, priority, counts, objective), true);
    retreat.world_area = quiet;
    assert.equal(battle.cmd.subordinate_eligible(squad, priority, counts, objective), true);

    retreat.world_area = objective;
    assert.equal(battle.cmd.subordinate_eligible(squad, priority, counts, other), false);

    retreat.world_area = other;
    counts.set(other, 0);
    assert.equal(battle.cmd.subordinate_eligible(squad, priority, counts, objective), false);
    counts.set(other, false);
    assert.equal(battle.cmd.subordinate_eligible(squad, priority, counts, objective), false);
    counts.set(other, 2);
    squad.squad_leader.world_coords = [100, 0];
    assert.equal(battle.cmd.subordinate_eligible(squad, priority, counts, objective), false);
    squad.squad_leader.world_coords = [400, 0];
    assert.equal(battle.cmd.subordinate_eligible(squad, priority, counts, objective), true);
    assert.equal(battle.cmd.subordinate_eligible(squad, priority, null, objective), false);
    assert.equal(battle.cmd.subordinate_eligible(squad, priority, counts, null), false);
});

test("a tie of distance goes to the commander whose name sorts first", () => {
    const battle = make_battle({ name: "Zed", coords: [0, 0] });
    const other = attach_squad(battle, "Aaron", [0, 0], { commander: true });
    other.members[0].ai.command_ai = {
        command_range(): number {
            return CONTROL_DISTANCE;
        },
    };
    const target = attach_squad(battle, "Karl", [100, 0]);
    assert.equal(battle.cmd.closer_commander(target.squad_leader.world_coords, 100), true);
    assert.equal(battle.cmd.claim_squad(target, 100, CONTROL_DISTANCE), false);

    battle.owner.name = "Aaron";
    other.members[0].name = "Zed";
    assert.equal(battle.cmd.closer_commander(target.squad_leader.world_coords, 100), false);
    assert.equal(battle.cmd.claim_squad(target, 100, CONTROL_DISTANCE), true);
    assert.equal(target.command_squad, battle.squad);

    target.command_squad = null;
    other.members[0].world_coords = [40, 0];
    assert.equal(battle.cmd.closer_commander([100, 0], 100), true);
    other.members[0].ai.blood_pressure = 0;
    assert.equal(battle.cmd.closer_commander([100, 0], 100), false);
    other.members[0].ai.blood_pressure = 120;
    other.members[0].world_coords = [9000, 0];
    assert.equal(battle.cmd.closer_commander([0, 0], 10), false);
});

test("hostile membership matches a coordinate faction by value, including true and 1", () => {
    const pair = make_area("Pair", { contested: false, faction: [1, 2] as any, enemy: 3 });
    const different = make_area("Diff", { contested: false, faction: [1, 3] as any, enemy: 9 });
    const flag = make_area("Flag", { contested: false, faction: 1 as any, enemy: 1 });
    const battle = make_battle({
        areas: [pair, different, flag],
        hostile: [[1, 2], true],
    });
    const priority = battle.cmd.priority_areas();
    assert.deepEqual(priority, [pair, flag]);
    assert.equal(battle.cmd.area_is_ours(make_area("Ours", { faction: "german", contested: false })), true);
    assert.equal(battle.cmd.area_is_ours(make_area("Fight", { faction: "german", contested: true })), false);
    assert.equal(battle.cmd.area_is_ours(make_area("Theirs", { faction: "soviet", contested: false })), false);
});

test("radio reach, carried sets, and the operator seat", () => {
    const battle = make_battle();
    assert.equal(battle.cmd.command_radio(), null);
    assert.equal(battle.cmd.has_command_radio(), false);
    assert.equal(battle.cmd.command_range(), CONTROL_DISTANCE);

    const pack = { is_radio: true, name: "pack" };
    battle.squad.members[0].ai.large_pickup = pack;
    assert.equal(battle.cmd.command_radio(), pack);
    assert.equal(battle.cmd.command_range(), RADIO_CONTROL_DISTANCE);

    battle.squad.members[0].ai.large_pickup = { is_radio: 0 };
    assert.equal(battle.cmd.command_radio(), null);
    battle.squad.members[0].ai.large_pickup = { is_radio: [] };
    assert.equal(battle.cmd.command_radio(), null);

    const { radio } = make_radio(21, true);
    const crew: any = {
        vehicle_role: {
            is_radio_operator: false,
            vehicle: { ai: { radio } },
        },
    };
    battle.owner.ai.memory.task_vehicle_crew = crew;
    battle.owner.ai.in_vehicle = () => true;
    battle.owner.ai.large_pickup = null;
    assert.equal(battle.cmd.command_radio(), radio);
    assert.equal(battle.cmd.has_command_radio(), true);

    crew.vehicle_role.is_radio_operator = {};
    crew.vehicle_role.vehicle = null;
    assert.equal(battle.cmd.has_command_radio(), false);
    crew.vehicle_role.is_radio_operator = true;
    assert.equal(battle.cmd.has_command_radio(), true);
    assert.equal(battle.cmd.command_radio(), null);
});

test("the reserve closest to the commander is held back and orders name the area", () => {
    const hill = make_area("Hill", {
        contested: true,
        faction: "soviet",
        coords: [5000, 0],
        enemy: 8,
        friendly: 1,
        location: [5000, 4],
    });
    const depot = make_area("Depot", {
        contested: false,
        faction: "german",
        coords: [20, 20],
        enemy: 0,
        friendly: 4,
    });
    const player = { ai: { squad: { faction: "german" } } };
    const battle = make_battle({
        areas: [hill, depot],
        player,
        seconds: 200,
        name: "Otto",
    });
    const names = ["Adam", "Bert", "Carl", "Dirk"];
    const coords = [[10, 0], [4000, 0], [4500, 0], [4800, 0]];
    const squads = [];
    for (let i = 0; i < names.length; i++) {
        squads.push(attach_squad(battle, names[i], coords[i]));
    }
    assert.ok(squads.length >= RESERVE_MIN_CONTROLLED);
    battle.cmd.maybe_think();
    const ordered = squads.filter((squad) => squad.leader_bundle.journal.length > 0).map((squad) => squad.squad_leader.name);
    assert.deepEqual(ordered, ["Bert", "Carl", "Dirk"]);
    assert.equal(squads[0].leader_bundle.journal.length, 0);
    assert.equal(squads[3].leader_bundle.journal[0], "Order from Otto: defend Hill");
    assert.deepEqual(battle.journal, [
        "Ordered Dirk to defend Hill",
        "Ordered Carl to defend Hill",
        "Ordered Bert to defend Hill",
    ]);
    assert.deepEqual(battle.speeches, [
        "Dirk, defend Hill",
        "Carl, defend Hill",
        "Bert, defend Hill",
    ]);
    assert.deepEqual(battle.world.text_queue, [
        "[radio] Otto to Bert's squad: defend Hill",
        "[radio] Otto to Carl's squad: defend Hill",
        "[radio] Otto to Dirk's squad: defend Hill",
    ]);
    const dirk_order = squads[3].squad_leader.ai.memory.task_squad_leader.orders[0];
    assert.equal(dirk_order.order_defend_area, true);
    assert.equal(dirk_order.world_area, hill);
    assert.deepEqual(dirk_order.world_coords, [5000, 4]);
    assert.notEqual(dirk_order.world_coords, hill.get_location());
    assert.equal(dirk_order.threat_direction, 45);
    assert.equal(battle.cmd.plan().objective, hill);
    assert.equal(battle.cmd.plan().fallback, depot);
    const hold = battle.owner.ai.memory.task_command.hold_coords;
    assert.deepEqual(hold, [20, 20]);
    hold[0] = 999;
    assert.equal(depot.world_coords[0], 20);
    assert.ok(battle.owner.ai.memory.task_command.think_interval >= 15);
    assert.ok(battle.owner.ai.memory.task_command.think_interval <= 30);
});

test("a think interval of 0 runs, and a positive interval waits", () => {
    const battle = make_battle({ seconds: 1000 });
    const task = battle.cmd.ensure_memory();
    task.last_think_time = 1000;
    task.think_interval = 0;
    battle.cmd.maybe_think();
    assert.equal(task.last_think_time, 1000);
    task.think_interval = 30;
    task.last_think_time = 1000;
    battle.world.world_seconds = 1029;
    battle.cmd.maybe_think();
    assert.equal(task.last_think_time, 1000);
    battle.world.world_seconds = 1030;
    battle.cmd.maybe_think();
    assert.equal(task.last_think_time, 1030);
});

test("refresh claims, releases, and will not steal a living commander's squad", () => {
    const battle = make_battle({ coords: [0, 0] });
    const near = attach_squad(battle, "Near", [100, 0]);
    const far = attach_squad(battle, "Far", [CONTROL_DISTANCE + 1, 0]);
    const empty = attach_squad(battle, "Empty", [10, 0]);
    empty.members = [];
    empty.command_squad = battle.squad;
    const player_squad = attach_squad(battle, "Player", [10, 0], { player: true });
    player_squad.command_squad = battle.squad;
    const dead_leader = attach_squad(battle, "Dead", [10, 0]);
    dead_leader.command_squad = battle.squad;
    dead_leader.squad_leader.ai.blood_pressure = 0;
    const radio_far = attach_squad(battle, "Radio", [15000, 0]);

    let controlled = battle.cmd.refresh_controlled_squads();
    assert.deepEqual(controlled, [near, dead_leader]);
    assert.equal(near.command_squad, battle.squad);
    assert.equal(far.command_squad, null);
    assert.equal(empty.command_squad, null);
    assert.equal(player_squad.command_squad, null);
    assert.equal(radio_far.command_squad, null);

    battle.owner.ai.large_pickup = { is_radio: true };
    controlled = battle.cmd.refresh_controlled_squads();
    assert.equal(radio_far.command_squad, battle.squad);
    assert.ok(controlled.indexOf(radio_far) !== -1);

    const rival_leader = make_soldier("Rival", [0, 0], { commander: true });
    const rival_squad: any = {
        faction: battle.tactical.faction,
        faction_tactical: battle.tactical,
        members: [rival_leader.human],
        squad_leader: rival_leader.human,
        command_squad: null,
        commanded_squads: [],
        last_command_order_time: 0,
        field_commander(): any {
            return rival_leader.human;
        },
    };
    rival_leader.human.ai.squad = rival_squad;
    near.command_squad = rival_squad;
    battle.owner.ai.large_pickup = null;
    controlled = battle.cmd.refresh_controlled_squads();
    assert.equal(near.command_squad, rival_squad);
    assert.equal(controlled.indexOf(near), -1);

    rival_squad.field_commander = () => null;
    controlled = battle.cmd.refresh_controlled_squads();
    assert.equal(near.command_squad, battle.squad);
    assert.ok(controlled.indexOf(near) !== -1);

    near.squad_leader.world_coords = [CONTROL_DISTANCE + 50, 0];
    controlled = battle.cmd.refresh_controlled_squads();
    assert.equal(near.command_squad, null);
    assert.equal(controlled.indexOf(near), -1);
});

test("pull back copies the fallback, drops a falsy engage task, and gives the area up", () => {
    const hill = make_area("Hill", { contested: true, faction: "soviet", coords: [300, 0], enemy: 6, friendly: 1 });
    const depot = make_area("Depot", { contested: false, faction: "german", coords: [5, 5], location: [8, 9] });
    const player = { ai: { squad: { faction: "german" } } };
    const battle = make_battle({ areas: [hill, depot], player, seconds: 80, name: "Otto" });
    const squad = attach_squad(battle, "Hans", [20, 0]);
    const on_foot = squad.squad_leader;
    on_foot.ai.memory.task_engage_enemy = 0;
    on_foot.ai.memory.current_task = 0;
    order_to(squad, hill);
    battle.cmd.plan().fallback = depot;
    battle.cmd.pull_back([squad], hill);

    const order = on_foot.ai.memory.task_squad_leader.orders[0];
    assert.equal(order.is_retreat, true);
    assert.equal(order.order_text, "fall back to Depot");
    assert.deepEqual(order.world_coords, [8, 9]);
    order.world_coords[0] = 1;
    assert.equal(depot.get_location()[0], 8);
    assert.equal(HAS_OWN.call(on_foot.ai.memory, "task_engage_enemy"), false);
    assert.deepEqual(squad.leader_bundle.moves[0], order.world_coords);
    assert.equal(battle.journal[0], "Ordered Hans to fall back from Hill to Depot");
    assert.equal(squad.leader_bundle.journal[0], "Order from Otto: fall back to Depot");
    assert.equal(battle.world.text_queue[0], "[radio] Otto to Hans's squad: fall back from Hill to Depot");
    assert.equal(battle.cmd.plan().abandoned.get(hill), 80);
    assert.equal(battle.cmd.plan().objective, null);

    battle.world.text_queue = ["[radio] Otto to Hans's squad: fall back from Hill to Depot"];
    battle.cmd.send_order_net("Otto to Hans's squad: fall back from Hill to Depot");
    assert.equal(battle.world.text_queue.length, 1);
});

test("a fight with no ordered squads is given up in the journal and the rear is the spawn", () => {
    const hill = make_area("Hill", { contested: true, faction: "soviet" });
    const battle = make_battle({ areas: [hill], seconds: 10, spawn: [3, 4] });
    battle.cmd.pull_back([], hill);
    assert.deepEqual(battle.journal, ["Gave up Hill"]);
    assert.equal(battle.cmd.plan().abandoned.has(hill), true);

    const squad = attach_squad(battle, "Hans", [10, 0]);
    order_to(squad, hill);
    battle.cmd.plan().fallback = hill;
    battle.journal.length = 0;
    battle.cmd.pull_back([squad], hill);
    assert.equal(squad.leader_bundle.journal[0], "Order from Otto: fall back to the rear");
    const coords = squad.squad_leader.ai.memory.task_squad_leader.orders[0].world_coords;
    assert.deepEqual(coords, [3, 4]);
    coords[0] = 0;
    assert.equal(battle.tactical.spawn_location[0], 3);
});

test("release and redirect keep a stored null order and skip an empty crew", () => {
    const hill = make_area("Hill", { contested: true, faction: "soviet", coords: [10, 0], location: [12, 1] });
    const battle = make_battle({ areas: [hill], seconds: 40 });
    const { radio: _radio, calls } = make_radio(21, false);
    const vehicle: any = {
        ai: {
            radio: null,
            is_transport: true,
            vehicle_crew: [],
        },
    };
    const driver_mem: any = {
        current_task: "task_vehicle_crew",
        task_vehicle_crew: null,
        vehicle_order: null,
    };
    const driver = make_soldier("Driver", [1, 0], { memory: driver_mem, in_vehicle: true });
    const role: any = {
        role_occupied: true,
        is_radio_operator: false,
        vehicle,
        human: driver.human,
    };
    driver.human.ai.memory.task_vehicle_crew = { vehicle_role: role, vehicle_order: null };
    vehicle.ai.vehicle_crew = [role, { role_occupied: false, human: null, vehicle: null }, { role_occupied: [], human: null }];
    const squad = attach_squad(battle, "Hans", [2, 0], { members: [driver.human], in_vehicle: true });
    squad.members = [driver.human];
    squad.squad_leader = driver.human;
    order_to(squad, hill);
    battle.cmd.redirect_squad_vehicles(squad, [12, 1]);
    const written = driver.human.ai.memory.task_vehicle_crew.vehicle_order;
    assert.equal(written.order_drive_to_coords, true);
    assert.equal(written.exit_vehicle_when_finished, true);
    assert.deepEqual(written.world_coords, [12, 1]);
    written.world_coords[0] = 50;
    assert.equal(hill.get_location()[0], 12);

    const gunner_mem: any = { vehicle_order: { order_drive_to_coords: true, is_retreat: false, order_close_with_enemy: false } };
    const gunner = make_soldier("Gunner", [1, 1], { memory: gunner_mem });
    const gunner_role: any = { role_occupied: true, human: gunner.human, vehicle };
    gunner.human.ai.memory.task_vehicle_crew = gunner_mem;
    vehicle.ai.vehicle_crew = [role, gunner_role, { role_occupied: {}, human: null }];
    driver.human.ai.memory.task_vehicle_crew.vehicle_order = { order_drive_to_coords: true, is_retreat: false, order_close_with_enemy: false };
    battle.cmd.redirect_squad_vehicles(squad, [4, 4]);
    assert.equal(gunner_mem.vehicle_order, null);
    assert.equal(driver.human.ai.memory.task_vehicle_crew.vehicle_order.order_drive_to_coords, true);
    assert.deepEqual(driver.human.ai.memory.task_vehicle_crew.vehicle_order.world_coords, [4, 4]);

    driver.human.ai.memory.task_vehicle_crew.vehicle_order = { is_retreat: true, order_drive_to_coords: false, order_close_with_enemy: false };
    battle.cmd.redirect_squad_vehicles(squad, [1, 1]);
    assert.equal(driver.human.ai.memory.task_vehicle_crew.vehicle_order.is_retreat, true);

    const marker = { order_drive_to_coords: true, is_retreat: false, order_close_with_enemy: false, marker: true };
    gunner_mem.vehicle_order = marker;
    gunner_role.role_occupied = {};
    role.role_occupied = true;
    battle.cmd.release_squad(squad, [7, 7]);
    assert.equal(driver.human.ai.memory.task_vehicle_crew.vehicle_order.is_retreat, true);
    assert.deepEqual(driver.human.ai.memory.task_vehicle_crew.vehicle_order.world_coords, [7, 7]);
    // an empty occupied flag is falsy, so that crewman's order stays
    assert.equal(gunner_mem.vehicle_order, marker);
    assert.equal(calls.on, 0);
});

test("sample plan trims to four counts and drops squads and areas that left", () => {
    const keep = make_area("Keep", { contested: true, faction: "soviet", enemy: 2, friendly: 2 });
    const drop_a = make_area("A", { contested: true, faction: "soviet" });
    const drop_c = make_area("C", { contested: true, faction: "soviet" });
    const battle = make_battle({ areas: [keep, drop_a, drop_c], seconds: 1 });
    const squad = attach_squad(battle, "Hans", [5, 0]);
    squad.members = [squad.squad_leader, { is_player: false }, { is_player: false }, { is_player: false }];
    order_to(squad, keep);
    const plan = battle.cmd.plan();
    plan.objective = null;
    plan.watched.set(drop_a, { since: 0, samples: [[0, 1, 1]] });
    plan.watched.set(keep, { since: 0, samples: [] });
    plan.watched.set(drop_c, { since: 0, samples: [[0, 1, 1]] });
    for (let t = 1; t <= 5; t++) {
        battle.world.world_seconds = t;
        keep.enemy = t;
        battle.cmd.sample_plan([squad]);
    }
    const samples = plan.watched.get(keep).samples;
    assert.equal(samples.length, 4);
    assert.equal(samples[0][0], 2);
    assert.equal(samples.at(-1)[0], 5);
    assert.equal(plan.watched.has(drop_a), false);
    assert.equal(plan.watched.has(drop_c), false);
    const record: any = Array.from(plan.strength.values())[0];
    assert.equal(record.count, 4);
    assert.equal(record.area, keep);

    const other = make_area("Other", { contested: true, faction: "soviet" });
    squad.squad_leader.ai.memory.task_squad_leader.orders[0].world_area = other;
    battle.cmd.sample_plan([squad]);
    const moved: any = Array.from(plan.strength.values())[0];
    assert.equal(moved.area, other);
    assert.equal(moved.count, 4);
    squad.members.pop();
    battle.cmd.sample_plan([squad]);
    assert.equal((Array.from(plan.strength.values())[0] as any).count, 4);

    battle.cmd.sample_plan([]);
    assert.equal(plan.strength.size, 0);
    assert.equal(plan.watched.has(keep), false);
});

test("revise_plan drops an objective that is ours, gone, or on cooldown", () => {
    const hill = make_area("Hill", { contested: true, faction: "soviet", enemy: 3, coords: [10, 0] });
    const ours = make_area("Ours", { contested: false, faction: "german", enemy: 0, coords: [4, 0] });
    const battle = make_battle({ areas: [hill, ours], spawn: [0, 0] });
    const ghost: any = {
        name: "Ghost",
        get faction(): any {
            throw new Error("faction read");
        },
    };
    battle.cmd.plan().objective = ghost;
    battle.cmd.plan().watched.set(ghost, { since: 1, samples: [] });
    battle.cmd.revise_plan();
    assert.equal(battle.cmd.plan().watched.has(ghost), false);
    assert.equal(battle.cmd.plan().objective, hill);

    battle.cmd.plan().objective = ours;
    battle.cmd.plan().watched.set(ours, { since: 1, samples: [[1, 1, 0]] });
    battle.cmd.revise_plan();
    assert.equal(battle.cmd.plan().watched.has(ours), false);
    assert.equal(battle.cmd.plan().objective, hill);

    battle.cmd.plan().objective = hill;
    battle.cmd.plan().abandoned.set(hill, battle.world.world_seconds);
    battle.cmd.plan().watched.set(hill, { since: 1, samples: [[1, 2, 2]] });
    hill.enemy = 4;
    battle.cmd.revise_plan();
    assert.equal(battle.cmd.plan().watched.has(hill), true);
    assert.equal(battle.cmd.plan().objective, null);
    assert.equal(battle.cmd.fallback_area(hill), ours);
    assert.equal(battle.cmd.fallback_area(ours), null);
});

test("the net retunes a dead set, skips a duplicate line, and stays quiet for another faction", () => {
    const { radio, calls } = make_radio(4, false);
    const battle = make_battle({
        frequency: 21,
        player: { ai: { squad: { faction: "german" } } },
        text_queue: ["older"],
    });
    battle.owner.ai.memory.task_vehicle_crew = {
        vehicle_role: { is_radio_operator: true, vehicle: { ai: { radio } } },
    };
    battle.owner.ai.in_vehicle = () => true;
    battle.cmd.send_order_net("hold the bridge");
    assert.deepEqual(battle.world.text_queue, ["[radio] hold the bridge", "older"]);
    assert.equal(calls.on, 1);
    assert.equal(radio.ai.current_frequency, 21);
    assert.deepEqual(calls.sent, ["hold the bridge"]);

    calls.on = 0;
    battle.cmd.send_order_net("hold the bridge");
    assert.equal(battle.world.text_queue.length, 2);
    assert.equal(calls.on, 0);

    radio.ai.current_frequency = 3;
    radio.ai.power_on = true;
    battle.cmd.send_order_net("again");
    assert.equal(calls.on, 1);
    assert.equal(radio.ai.current_frequency, 21);

    battle.world.player = { ai: { squad: { faction: "soviet" } } };
    battle.world.text_queue = ["older"];
    battle.cmd.send_order_net("silent");
    assert.deepEqual(battle.world.text_queue, ["older"]);

    battle.world.player = null;
    const leader = { ai: { speak(_line: string): void { throw new Error("spoke"); } } };
    assert.doesNotThrow(() => battle.cmd.announce_order(leader, "hello", "hello"));
});

test("hold position ignores a null hold, a prototype task, and a man already in a vehicle", () => {
    const battle = make_battle({ seconds: 500, in_vehicle: true });
    battle.cmd.ensure_memory();
    battle.owner.ai.memory.task_command.hold_coords = [1000, 0];
    battle.owner.ai.memory.task_command.think_interval = 100;
    battle.owner.ai.memory.task_command.last_think_time = 500;
    battle.owner.ai.memory.current_task = "task_think";
    battle.cmd.update_task_command();
    assert.equal(battle.moves.length, 0);

    battle.owner.ai.in_vehicle = () => false;
    battle.cmd.update_task_command();
    assert.deepEqual(battle.moves, [[1000, 0]]);

    battle.moves.length = 0;
    battle.owner.world_coords = [1000, 10];
    battle.cmd.keep_hold_position();
    assert.equal(battle.moves.length, 0);

    battle.owner.ai.memory.task_command.hold_coords = null;
    battle.owner.world_coords = [0, 0];
    battle.cmd.keep_hold_position();
    assert.equal(battle.moves.length, 0);

    const inherited = {
        task_command: {
            last_think_time: 0,
            think_interval: 0,
            hold_coords: [50, 50],
            plan: { objective: "nope" },
        },
    };
    battle.owner.ai.memory = Object.create(inherited);
    battle.owner.ai.memory.current_task = "task_think";
    const created = battle.cmd.ensure_memory();
    assert.equal(HAS_OWN.call(battle.owner.ai.memory, "task_command"), true);
    assert.equal(created.plan.objective, null);
    assert.equal(created.last_think_time, -100);
    battle.cmd.keep_hold_position();
    assert.equal(battle.moves.length, 0);
    assert.ok(Math.abs(1000 - 0) > HOLD_DISTANCE);
});

test("a civilian or a man who is not the commander leaves the task without claiming", () => {
    const battle = make_battle({ civilian: true, commander: true });
    const squad = attach_squad(battle, "Hans", [10, 0]);
    battle.cmd.update_task_command();
    assert.equal(battle.owner.ai.memory.switched_think, 1);
    assert.equal(squad.command_squad, null);
    assert.equal(HAS_OWN.call(battle.owner.ai.memory, "task_command"), false);

    battle.owner.ai.is_civilian = false;
    battle.owner.ai.is_field_commander = false;
    battle.owner.ai.memory.switched_think = 0;
    battle.cmd.update_task_command();
    assert.equal(battle.owner.ai.memory.switched_think, 1);
    assert.equal(squad.command_squad, null);
});

test("cover counts ignore a null area and a second squad adds one", () => {
    const hill = make_area("Hill", { contested: true, faction: "soviet" });
    const battle = make_battle({ areas: [hill] });
    const first = attach_squad(battle, "A", [1, 0]);
    const second = attach_squad(battle, "B", [2, 0]);
    const third = attach_squad(battle, "C", [3, 0]);
    order_to(first, hill);
    order_to(second, null);
    const counts = battle.cmd.cover_counts([first, second, third]);
    assert.equal(counts.get(hill), 1);
    assert.equal(counts.has(second), false);
    order_to(second, hill);
    const again = battle.cmd.cover_counts([first, second]);
    assert.equal(again.get(hill), 2);
});
