/**
 * Trader AI semantics that the py_* cleanup has to keep:
 * empty building lists, falsy memory values, pop, stable distance sort,
 * and the find / wait / approach decisions.
 */

import assert from "node:assert/strict";
import { test } from "node:test";

import { AIHumanTrader } from "../code/ai/ai_human_trader.js";
import * as random from "../code/ts_compat/random.js";

const HAS_OWN = Object.prototype.hasOwnProperty;

function human(name: string, coords: number[], memory: any = {}): any {
    return {
        name,
        world_coords: coords.slice(),
        is_player: false,
        is_human: true,
        ai: {
            blood_pressure: 100,
            memory,
            building_list: [],
            in_building: false,
            last_trader_contact_time: 0,
            last_trader_contact_cooldown: 0,
            journal: [] as string[],
            spoken: [] as string[],
            moved: null as any,
            fled: false,
            thought: 0,
            add_journal_entry(message: string) {
                this.journal.push(message);
            },
            speak(message: string) {
                this.spoken.push(message);
            },
            switch_task_think() {
                this.thought += 1;
            },
            switch_task_move_to_location(coords: number[], obj: any) {
                this.moved = [coords, obj];
            },
            civilian_flee_gunfire() {
                this.fled = true;
            },
        },
    };
}

function square(center: number[], buildings: any[], humans: any[] = []): any {
    return {
        center: center.slice(),
        grid_size: 1000,
        wo_objects_building: buildings,
        wo_objects_human: humans,
        last_gun_fired: -1000,
    };
}

function building(coords: number[], radius = 80): any {
    return {
        world_coords: coords.slice(),
        collision_radius: radius,
        in_world: true,
        is_building: true,
        name: "building",
    };
}

function attach(owner: any, people: any[], nearby: any[], map_squares: any[]): void {
    const index_map = new Map<string, any>();
    map_squares.forEach((sq, i) => {
        index_map.set(String(i), sq);
    });
    owner.world = {
        world_seconds: 1000,
        player: null,
        world_menu: {
            opened: null as any,
            open_trade_menu(trader_owner: any) {
                this.opened = trader_owner;
            },
        },
        grid_manager: {
            index_map,
            get_objects_from_grid_squares_near_world_coords() {
                return people;
            },
            get_grid_squares_near_world_coords() {
                return nearby;
            },
        },
    };
}

function trader_with(people: any[], nearby: any[] = [], map_squares: any[] = nearby): any {
    const owner = people[0];
    owner.grid_square = square([0, 0], [], people);
    attach(owner, people, nearby, map_squares);
    return new AIHumanTrader(owner);
}

test("empty building lists are not places to trade", () => {
    const owner = human("trader", [0, 0]);
    const empty_here = square([0, 0], []);
    const empty_near = square([30, 0], []);
    const stocked = square([4000, 0], [building([4000, 0])]);
    owner.grid_square = empty_here;
    attach(owner, [owner], [empty_here, empty_near], [empty_near, stocked]);
    const trader = new AIHumanTrader(owner);

    random.seed(1);
    const picked = trader.find_trade_building();
    assert.equal(picked, stocked.wo_objects_building[0]);

    const none = trader.find_trade_building(stocked);
    assert.equal(none, null);
});

test("current square is used only when it actually has buildings", () => {
    const owner = human("trader", [0, 0]);
    const here = building([1, 1]);
    const there = building([100, 0]);
    const current = square([0, 0], [here]);
    const other = square([100, 0], [there]);
    owner.grid_square = current;
    attach(owner, [owner], [other], [other]);
    const trader = new AIHumanTrader(owner);

    random.seed(2);
    assert.equal(trader.find_trade_building(), here);
    assert.equal(trader.find_trade_building(current), there);
});

test("nearby buildings sort by distance and ties keep list order", () => {
    const owner = human("trader", [0, 0]);
    const far = building([80, 0]);
    const near_first = building([20, 0]);
    const near_second = building([20, 1]);
    const mid = building([40, 0]);
    const empty_closer = square([5, 0], []);
    const square_far = square([80, 0], [far]);
    const square_near_a = square([20, 0], [near_first]);
    const square_near_b = square([0, 20], [near_second]);
    const square_mid = square([40, 0], [mid]);
    const current = square([0, 0], [building([0, 0])]);
    owner.grid_square = current;
    attach(
        owner,
        [owner],
        [empty_closer, square_far, square_near_a, square_near_b, square_mid],
        []
    );
    const trader = new AIHumanTrader(owner);

    const center_before = square_near_a.center.slice();
    random.seed(3);
    const picked = trader.find_trade_building(current);
    assert.equal(picked, near_first);
    assert.deepEqual(square_near_a.center, center_before);

    // Same distance as square_near_a, but later in the list, so it loses the tie.
    assert.notEqual(picked, near_second);
});

test("map scan skips the excluded square and empty lists, in insertion order", () => {
    const owner = human("trader", [0, 0]);
    const skipped = building([9, 9]);
    const first = building([1, 0]);
    const later = building([2, 0]);
    const excluded = square([1, 0], [skipped]);
    const empty = square([2, 0], []);
    const with_first = square([3, 0], [first]);
    const with_later = square([4, 0], [later]);
    owner.grid_square = square([0, 0], []);
    attach(owner, [owner], [square([10, 0], [])], [excluded, empty, with_first, with_later]);
    const trader = new AIHumanTrader(owner);

    random.seed(4);
    assert.equal(trader.find_trade_building(excluded), first);
});

test("falsy stored task values count as trading, inherited keys do not", () => {
    const owner = human("trader", [0, 0]);
    const customer = human("buyer", [10, 0]);
    attach(owner, [owner, customer], [], []);
    owner.grid_square = square([0, 0], [], [owner]);
    const trader = new AIHumanTrader(owner);
    const now = 1000;

    for (const stored of [0, false, "", null]) {
        customer.ai.memory = { task_trader: stored };
        assert.equal(trader.customer_is_eligible(customer, now), false, String(stored));
        assert.equal(trader.customer_is_eligible(customer, now, true), false, String(stored));
    }

    customer.ai.memory = {};
    assert.equal(trader.customer_is_eligible(customer, now), true);

    const inherited = Object.create({ task_trader: { status: "waiting", customer: null } });
    customer.ai.memory = inherited;
    assert.equal(HAS_OWN.call(customer.ai.memory, "task_trader"), false);
    assert.equal(trader.customer_is_eligible(customer, now), true);
});

test("switch_task_trader keeps a falsy existing task and fills a missing one", () => {
    const owner = human("trader", [0, 0]);
    attach(owner, [owner], [], []);
    owner.grid_square = square([0, 0], [], [owner]);
    const trader = new AIHumanTrader(owner);

    owner.ai.memory = { task_trader: 0 };
    trader.switch_task_trader();
    assert.equal(owner.ai.memory["task_trader"], 0);
    assert.equal(owner.ai.memory["current_task"], "task_trader");
    assert.equal(owner.ai.journal.at(-1), "Looking for a place to trade");

    owner.ai.memory = {};
    trader.switch_task_trader();
    assert.deepEqual(owner.ai.memory["task_trader"], {
        status: "finding_building",
        building: null,
        customer: null,
        last_think_time: 0,
        think_interval: 1.0,
    });
});

test("pop removes falsy task values and ignores a missing key", () => {
    const owner = human("trader", [0, 0]);
    attach(owner, [owner], [], []);
    owner.grid_square = square([0, 0], [], [owner]);
    const trader = new AIHumanTrader(owner);

    for (const stored of [0, false, "", null, { status: "waiting" }]) {
        owner.ai.memory = { task_trader: stored };
        owner.ai.thought = 0;
        trader.abort_trader();
        assert.equal(HAS_OWN.call(owner.ai.memory, "task_trader"), false);
        assert.equal(owner.ai.thought, 1);
    }

    owner.ai.memory = {};
    assert.doesNotThrow(() => {
        trader.abort_trader();
    });
    assert.equal(owner.ai.thought, 2);
});

test("gunfire pops a falsy task and flees without throwing", () => {
    const owner = human("trader", [0, 0]);
    attach(owner, [owner], [], []);
    owner.grid_square = square([0, 0], [], [owner]);
    owner.grid_square.last_gun_fired = 980;
    owner.world.world_seconds = 1000;
    const trader = new AIHumanTrader(owner);

    owner.ai.memory = { task_trader: "" };
    trader.update_task_trader();
    assert.equal(HAS_OWN.call(owner.ai.memory, "task_trader"), false);
    assert.equal(owner.ai.fled, true);
    assert.equal(owner.ai.thought, 0);

    owner.ai.fled = false;
    owner.ai.memory = {};
    trader.update_task_trader();
    assert.equal(owner.ai.fled, true);
    assert.equal(owner.ai.thought, 0);
});

test("a missing task sends the trader back to think", () => {
    const owner = human("trader", [0, 0]);
    attach(owner, [owner], [], []);
    owner.grid_square = square([0, 0], [], [owner]);
    owner.grid_square.last_gun_fired = -1000;
    const trader = new AIHumanTrader(owner);
    owner.ai.memory = {};
    trader.update_task_trader();
    assert.equal(owner.ai.thought, 1);
    assert.equal(owner.ai.fled, false);
});

test("claim checks use stored falsy customers and skip null tasks", () => {
    const owner = human("trader", [0, 0]);
    const buyer = human("buyer", [15, 0]);
    const other = human("other", [12, 0]);
    attach(owner, [owner, buyer, other], [], []);
    owner.grid_square = square([0, 0], [], [owner]);
    const trader = new AIHumanTrader(owner);

    for (const customer of [0, false, "", null]) {
        other.ai.memory = { task_trader: { customer, status: "approaching" } };
        assert.equal(trader.human_claimed_by_other_trader(buyer), false, String(customer));
    }
    for (const task of [0, false, "", null]) {
        other.ai.memory = { task_trader: task };
        assert.equal(trader.human_claimed_by_other_trader(buyer), false, String(task));
    }

    other.ai.memory = { task_trader: { customer: buyer, building: null, status: "" } };
    assert.equal(trader.human_claimed_by_other_trader(buyer), true);
    assert.equal(trader.customer_is_eligible(buyer, 1000), false);

    other.ai.memory = {};
    assert.equal(trader.customer_is_eligible(buyer, 1000, true), true);
});

test("other traders in the square include falsy tasks and skip the dead", () => {
    const owner = human("trader", [0, 0]);
    const trading_zero = human("zero", [1, 0], { task_trader: 0 });
    const trading_false = human("false", [2, 0], { task_trader: false });
    const trading_empty = human("empty", [3, 0], { task_trader: "" });
    const trading_null = human("null", [4, 0], { task_trader: null });
    const idle = human("idle", [5, 0], {});
    const dead = human("dead", [6, 0], { task_trader: { status: "waiting" } });
    dead.ai.blood_pressure = 0;
    const inherited = human("inherited", [7, 0], {});
    inherited.ai.memory = Object.create({ task_trader: true });

    owner.grid_square = square([0, 0], [], [
        owner, trading_zero, trading_false, trading_empty, trading_null, idle, dead, inherited,
    ]);
    attach(owner, [owner], [], []);
    const trader = new AIHumanTrader(owner);

    assert.deepEqual(trader.other_traders_in_square(), [
        trading_zero, trading_false, trading_empty, trading_null,
    ]);
});

test("an empty square does not react even when the crowding chance is certain", () => {
    const owner = human("trader", [0, 0]);
    const idle = human("idle", [4, 0], {});
    owner.grid_square = square([0, 0], [], [owner, idle]);
    attach(owner, [owner, idle], [], []);
    const trader = new AIHumanTrader(owner);
    trader.crowding_react_chance = 1;
    const task = { status: "waiting", building: building([0, 0]), customer: null };
    owner.ai.memory = { task_trader: task };

    random.seed(1);
    assert.equal(trader.maybe_react_to_other_traders(task), false);
    assert.equal(task.status, "waiting");
    assert.equal(owner.ai.thought, 0);
    assert.deepEqual(owner.ai.journal, []);
});

test("crowding either stops or moves, and stops when nowhere else has a building", () => {
    const owner = human("trader", [0, 0]);
    const rival = human("rival", [3, 0], { task_trader: { status: "waiting" } });
    const here = building([0, 0]);
    const elsewhere = building([300, 0]);
    const current = square([0, 0], [here], [owner, rival]);
    const other_square = square([300, 0], [elsewhere]);
    owner.grid_square = current;
    attach(owner, [owner, rival], [current, other_square], [current, other_square]);
    const trader = new AIHumanTrader(owner);
    trader.crowding_react_chance = 1;

    let saw_stop = false;
    let saw_move = false;
    for (let seed = 1; seed < 30; seed++) {
        owner.ai.journal = [];
        owner.ai.thought = 0;
        owner.ai.moved = null;
        owner.ai.memory = {};
        const task = { status: "waiting", building: here, customer: rival };
        random.seed(seed);
        const reacted = trader.maybe_react_to_other_traders(task);
        assert.equal(reacted, true);
        if (owner.ai.journal[0] === "Too many traders here, stopping") {
            saw_stop = true;
            assert.equal(owner.ai.thought, 1);
            assert.equal(HAS_OWN.call(owner.ai.memory, "task_trader"), false);
        } else {
            saw_move = true;
            assert.equal(owner.ai.journal[0], "Too many traders here, moving on");
            assert.equal(task.status, "moving_to_building");
            assert.equal(task.building, elsewhere);
            assert.equal(task.customer, null);
            assert.deepEqual(owner.ai.moved, [elsewhere.world_coords, null]);
            assert.equal(owner.ai.thought, 0);
        }
    }
    assert.equal(saw_stop, true);
    assert.equal(saw_move, true);

    owner.world.grid_manager.get_grid_squares_near_world_coords = () => [];
    owner.world.grid_manager.index_map = new Map();
    let forced_stop = false;
    for (let seed = 1; seed < 40 && !forced_stop; seed++) {
        owner.ai.journal = [];
        owner.ai.thought = 0;
        owner.ai.memory = { task_trader: 0 };
        const task = { status: "waiting", building: here, customer: null };
        random.seed(seed);
        trader.maybe_react_to_other_traders(task);
        if (owner.ai.thought === 1 && owner.ai.journal[0] === "Too many traders here, stopping") {
            forced_stop = true;
            assert.equal(HAS_OWN.call(owner.ai.memory, "task_trader"), false);
        }
    }
    assert.equal(forced_stop, true);
});

test("contact list updates the matching row and cooldown gates eligibility", () => {
    const owner = human("trader", [0, 0]);
    const buyer = human("buyer", [10, 0]);
    const other = human("other", [20, 0]);
    attach(owner, [owner, buyer], [], []);
    owner.grid_square = square([0, 0], [], [owner]);
    const trader = new AIHumanTrader(owner);

    assert.equal(trader.contact_cooled_down(buyer, 1000), true);

    random.seed(11);
    trader.record_contact(buyer);
    const cooldown = buyer.ai.last_trader_contact_cooldown;
    random.seed(11);
    assert.equal(cooldown, random.uniform(120, 300));
    assert.ok(cooldown >= 120 && cooldown <= 300);
    assert.equal(buyer.ai.last_trader_contact_time, 1000);
    assert.equal(trader.contact_list.length, 1);
    assert.equal(trader.contact_list[0][0], buyer);
    assert.equal(trader.contact_cooled_down(buyer, 1000), false);
    assert.equal(trader.contact_cooled_down(buyer, 1000 + cooldown), true);
    assert.equal(trader.customer_is_eligible(buyer, 1000), false);

    buyer.ai.last_trader_contact_time = 0;
    buyer.ai.last_trader_contact_cooldown = 0;
    assert.equal(trader.customer_is_eligible(buyer, 1000), false);

    owner.world.world_seconds = 1000 + cooldown;
    random.seed(12);
    trader.record_contact(buyer);
    assert.equal(trader.contact_list.length, 1);
    assert.equal(trader.contact_list[0][1], 1000 + cooldown);
    assert.equal(trader.contact_list[0][2], buyer.ai.last_trader_contact_cooldown);

    trader.contact_list.push([other, 1, 1]);
    owner.world.world_seconds = 5000;
    trader.record_contact(buyer);
    assert.equal(trader.contact_list.length, 2);
    assert.equal(trader.contact_list[1][0], other);
    assert.equal(trader.contact_list[1][1], 1);
});

test("last contact time of 0 does not apply the human cooldown", () => {
    const owner = human("trader", [0, 0]);
    const buyer = human("buyer", [10, 0]);
    attach(owner, [owner, buyer], [], []);
    owner.grid_square = square([0, 0], [], [owner]);
    const trader = new AIHumanTrader(owner);
    buyer.ai.last_trader_contact_time = 0;
    buyer.ai.last_trader_contact_cooldown = 500;
    assert.equal(trader.customer_is_eligible(buyer, 100), true);

    buyer.ai.last_trader_contact_time = 80;
    buyer.ai.last_trader_contact_cooldown = 50;
    assert.equal(trader.customer_is_eligible(buyer, 100), false);
    assert.equal(trader.customer_is_eligible(buyer, 130), true);
});

test("find_customer prefers the player inside notice range, else the nearest", () => {
    const owner = human("trader", [0, 0]);
    const player = human("player", [400, 0]);
    player.is_player = true;
    const near = human("near", [30, 0]);
    const mid = human("mid", [80, 0]);
    const dead = human("dead", [5, 0]);
    dead.ai.blood_pressure = 0;
    const trading = human("trading", [8, 0], { task_trader: false });
    attach(owner, [owner, player, dead, trading, mid, near], [], []);
    owner.world.player = player;
    owner.grid_square = square([0, 0], [], [owner]);
    const trader = new AIHumanTrader(owner);

    assert.equal(trader.find_customer(), player);

    player.world_coords = [500, 0];
    assert.equal(trader.find_customer(), near);

    player.world_coords = [499.9, 0];
    assert.equal(trader.find_customer(), player);

    player.ai.blood_pressure = 0;
    assert.equal(trader.find_customer(), near);

    near.ai.blood_pressure = 0;
    mid.ai.memory = { task_trader: "" };
    assert.equal(trader.find_customer(), null);
});

test("arrive_at_building uses the list, then the footprint threshold", () => {
    const owner = human("trader", [0, 0]);
    attach(owner, [owner], [], []);
    owner.grid_square = square([0, 0], [], [owner]);
    const trader = new AIHumanTrader(owner);
    const shop = building([0, 0], 100);

    assert.equal(trader.arrive_at_building(null), false);

    owner.ai.in_building = true;
    owner.ai.building_list = [shop];
    shop.world_coords = [1000, 0];
    assert.equal(trader.arrive_at_building(shop), true);

    owner.ai.in_building = false;
    shop.world_coords = [39, 0];
    assert.equal(trader.arrive_at_building(shop), true);
    shop.world_coords = [40, 0];
    assert.equal(trader.arrive_at_building(shop), false);

    shop.collision_radius = 10;
    shop.world_coords = [19, 0];
    assert.equal(trader.arrive_at_building(shop), true);
    shop.world_coords = [20, 0];
    assert.equal(trader.arrive_at_building(shop), false);

    owner.ai.in_building = true;
    owner.ai.building_list = [];
    assert.equal(trader.arrive_at_building(shop), false);
});

test("finding a building falls through into the walk on the same call", () => {
    const owner = human("trader", [0, 0]);
    const shop = building([200, 0], 40);
    const current = square([0, 0], [shop]);
    owner.grid_square = current;
    attach(owner, [owner], [], []);
    const trader = new AIHumanTrader(owner);
    owner.ai.memory = {
        task_trader: {
            status: "finding_building",
            building: null,
            customer: null,
            last_think_time: 0,
            think_interval: 1,
        },
    };

    random.seed(1);
    trader.update_task_trader();
    const task = owner.ai.memory["task_trader"];
    assert.equal(task.status, "moving_to_building");
    assert.equal(task.building, shop);
    assert.deepEqual(owner.ai.moved, [shop.world_coords, null]);
    assert.equal(owner.ai.thought, 0);
});

test("no building aborts, and a destroyed building waits for the next think", () => {
    const owner = human("trader", [0, 0]);
    owner.grid_square = square([0, 0], []);
    attach(owner, [owner], [], []);
    owner.world.grid_manager.index_map = new Map();
    const trader = new AIHumanTrader(owner);
    owner.ai.memory = {
        task_trader: { status: "finding_building", building: null, customer: null, last_think_time: 0, think_interval: 1 },
    };
    trader.update_task_trader();
    assert.equal(HAS_OWN.call(owner.ai.memory, "task_trader"), false);
    assert.equal(owner.ai.thought, 1);

    const gone = building([10, 0]);
    gone.in_world = false;
    owner.ai.memory = {
        task_trader: { status: "moving_to_building", building: gone, customer: null, last_think_time: 0, think_interval: 1 },
    };
    owner.ai.thought = 0;
    owner.ai.moved = null;
    trader.update_task_trader();
    assert.equal(owner.ai.memory["task_trader"].status, "finding_building");
    assert.equal(owner.ai.memory["task_trader"].building, null);
    assert.equal(owner.ai.moved, null);
    assert.equal(owner.ai.thought, 0);

    // 0 is not False, and the building is outside the footprint, so the walk continues.
    gone.world_coords = [200, 0];
    gone.in_world = 0;
    owner.ai.moved = null;
    owner.ai.memory["task_trader"].status = "moving_to_building";
    owner.ai.memory["task_trader"].building = gone;
    trader.update_task_trader();
    assert.equal(owner.ai.memory["task_trader"].status, "moving_to_building");
    assert.deepEqual(owner.ai.moved, [gone.world_coords, null]);
});

test("arrival can think and offer a trade in the same call", () => {
    const owner = human("trader", [0, 0]);
    const player = human("player", [10, 0]);
    player.is_player = true;
    const shop = building([0, 0], 100);
    owner.grid_square = square([0, 0], [shop], [owner]);
    attach(owner, [owner, player], [], []);
    owner.world.player = player;
    owner.world.world_seconds = 50;
    const trader = new AIHumanTrader(owner);
    owner.ai.in_building = true;
    owner.ai.building_list = [shop];
    owner.ai.memory = {
        task_trader: {
            status: "moving_to_building",
            building: shop,
            customer: null,
            last_think_time: 0,
            think_interval: 1,
        },
    };

    random.seed(21);
    trader.update_task_trader();
    const task = owner.ai.memory["task_trader"];
    assert.equal(task.status, "waiting");
    assert.equal(task.customer, null);
    assert.equal(task.last_think_time, 50);
    assert.equal(owner.ai.spoken[0], "Want to trade?");
    assert.equal(owner.ai.journal.includes("Offered to trade"), true);
    assert.equal(owner.world.world_menu.opened, owner);
    assert.equal(player.ai.last_trader_contact_time, 50);
    assert.equal(owner.ai.moved, null);
});

test("a far customer is approached, and an ineligible one drops back to waiting", () => {
    const owner = human("trader", [0, 0]);
    const buyer = human("buyer", [100, 0]);
    const shop = building([0, 0], 100);
    owner.grid_square = square([0, 0], [shop], [owner]);
    attach(owner, [owner, buyer], [], []);
    owner.world.player = null;
    owner.world.world_seconds = 80;
    const trader = new AIHumanTrader(owner);
    owner.ai.in_building = true;
    owner.ai.building_list = [shop];
    owner.ai.memory = {
        task_trader: {
            status: "waiting",
            building: shop,
            customer: null,
            last_think_time: 0,
            think_interval: 1,
        },
    };

    random.seed(22);
    trader.update_task_trader();
    let task = owner.ai.memory["task_trader"];
    assert.equal(task.status, "approaching");
    assert.equal(task.customer, buyer);
    assert.deepEqual(owner.ai.moved, [buyer.world_coords, buyer]);
    assert.equal(owner.world.world_menu.opened, null);

    buyer.ai.memory = { task_trader: 0 };
    owner.ai.moved = null;
    trader.update_task_trader();
    task = owner.ai.memory["task_trader"];
    assert.equal(task.status, "waiting");
    assert.equal(task.customer, null);
    assert.equal(owner.ai.moved, null);
    assert.equal(owner.ai.spoken.length, 0);
});

test("waiting does not search before the think interval, and a lost building resets", () => {
    const owner = human("trader", [0, 0]);
    const buyer = human("buyer", [10, 0]);
    const shop = building([0, 0], 100);
    owner.grid_square = square([0, 0], [shop], [owner]);
    attach(owner, [owner, buyer], [], []);
    owner.world.player = buyer;
    owner.world.world_seconds = 10;
    const trader = new AIHumanTrader(owner);
    owner.ai.in_building = true;
    owner.ai.building_list = [shop];
    owner.ai.memory = {
        task_trader: {
            status: "waiting",
            building: shop,
            customer: null,
            last_think_time: 9.5,
            think_interval: 1,
        },
    };
    trader.update_task_trader();
    assert.equal(owner.ai.memory["task_trader"].status, "waiting");
    assert.equal(owner.ai.memory["task_trader"].last_think_time, 9.5);
    assert.equal(owner.ai.moved, null);

    shop.in_world = false;
    trader.update_task_trader();
    assert.equal(owner.ai.memory["task_trader"].status, "finding_building");
    assert.equal(owner.ai.memory["task_trader"].building, null);
});

test("offer_trade opens the menu only for the player", () => {
    const owner = human("trader", [0, 0]);
    const npc = human("npc", [5, 0]);
    const player = human("player", [5, 0]);
    player.is_player = true;
    attach(owner, [owner], [], []);
    owner.grid_square = square([0, 0], [], [owner]);
    const trader = new AIHumanTrader(owner);

    trader.offer_trade(npc);
    assert.deepEqual(owner.ai.spoken, ["Want to trade?"]);
    assert.equal(owner.world.world_menu.opened, null);

    trader.offer_trade(player);
    assert.equal(owner.world.world_menu.opened, owner);
});

test("leaving the footprint on a wait sends the trader back to the building", () => {
    const owner = human("trader", [100, 0]);
    const shop = building([0, 0], 40);
    owner.grid_square = square([0, 0], [shop], [owner]);
    attach(owner, [owner], [], []);
    const trader = new AIHumanTrader(owner);
    owner.ai.memory = {
        task_trader: {
            status: "waiting",
            building: shop,
            customer: null,
            last_think_time: 0,
            think_interval: 1,
        },
    };
    trader.update_task_trader();
    assert.equal(owner.ai.memory["task_trader"].status, "moving_to_building");
    assert.deepEqual(owner.ai.moved, [shop.world_coords, null]);
    assert.equal(owner.ai.spoken.length, 0);
});
