/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes : civilian trader skill for ai_human
 */

import * as random from "../ts_compat/random.js";
import * as math_2d from "../engine/math_2d.js";

// Own-property checks keep stored 0 / false / "" / null distinct from a missing key.
const HAS_OWN = Object.prototype.hasOwnProperty;

function forget_trader_task(memory: any): void {
    // dict.pop(key, None). Missing key is a no-op. A stored falsy value is removed.
    if (memory != null && HAS_OWN.call(memory, "task_trader")) {
        delete memory["task_trader"];
    }
}

export class AIHumanTrader {
    /**
     * civilian trader skill. find a building, wait, then offer trade
     */

    owner: any;
    customer_notice_distance: number;
    talk_distance: number;
    contact_list: any[];
    contact_cooldown_min: number;
    contact_cooldown_max: number;
    crowding_react_chance: number;

    constructor(owner: any) {
        this.owner = owner;

        // how close a customer must be before the trader walks over
        this.customer_notice_distance = 500;
        // conversation range
        this.talk_distance = 25;
        // [human, last_contact_world_seconds, cooldown_seconds]
        this.contact_list = [];
        // 2 to 5 minutes
        this.contact_cooldown_min = 120;
        this.contact_cooldown_max = 300;
        // low chance per waiting-think to react to other traders in this square
        this.crowding_react_chance = 0.025;
    }

    abort_trader() {
        // stop trading and go back to think
        forget_trader_task(this.owner.ai.memory);
        this.owner.ai.switch_task_think();
    }

    arrive_at_building(building: any) {
        // True when the trader is inside or well inside the building footprint
        if (building === null) {
            return false;
        }
        // in_building is a bool. Short-circuit so a falsy flag skips the list.
        if (this.owner.ai.in_building && this.owner.ai.building_list.includes(building)) {
            return true;
        }
        const distance = math_2d.get_distance(this.owner.world_coords, building.world_coords);
        return distance < Math.max((building.collision_radius * 0.4), 20);
    }

    find_customer() {
        // nearest eligible human within notice range. prefers the player
        const now = this.owner.world.world_seconds;

        const player = this.owner.world.player;
        if (player !== null && player !== this.owner) {
            if (this.customer_is_eligible(player, now)) {
                const distance = math_2d.get_distance(this.owner.world_coords, player.world_coords);
                if (distance < this.customer_notice_distance) {
                    return player;
                }
            }
        }

        const humans = this.owner.world.grid_manager.get_objects_from_grid_squares_near_world_coords(
            this.owner.world_coords, this.customer_notice_distance, true, false
        );

        let best = null;
        let best_distance = this.customer_notice_distance;
        for (const human of humans) {
            if (human === this.owner) {
                continue;
            }
            if (!this.customer_is_eligible(human, now)) {
                continue;
            }
            const distance = math_2d.get_distance(this.owner.world_coords, human.world_coords);
            if (distance < best_distance) {
                best_distance = distance;
                best = human;
            }
        }
        return best;
    }

    contact_cooled_down(human: any, now: any) {
        // True if this trader's last contact with human is old enough
        for (const entry of this.contact_list) {
            if (entry[0] === human) {
                return (now - entry[1]) >= entry[2];
            }
        }
        return true;
    }

    customer_is_eligible(human: any, now: any, ignore_cooldown: any = false) {
        // True if this human can be asked to trade
        if (human === null) {
            return false;
        }
        if (human.ai.blood_pressure < 1) {
            return false;
        }
        // Key presence, not truthiness. 0 / false / "" / null still mean "trading".
        if (HAS_OWN.call(human.ai.memory, "task_trader")) {
            return false;
        }
        if (ignore_cooldown) {
            return true;
        }
        if (!this.contact_cooled_down(human, now)) {
            return false;
        }
        const last = human.ai.last_trader_contact_time;
        const cooldown = human.ai.last_trader_contact_cooldown;
        if (last > 0 && ((now - last) < cooldown)) {
            return false;
        }
        if (this.human_claimed_by_other_trader(human)) {
            return false;
        }
        return true;
    }

    find_trade_building(exclude_square: any = null) {
        // pick a building. random in this square, else a nearby square that has one
        const current = this.owner.grid_square;

        // An empty building list is not a place to trade.
        if (exclude_square === null && current.wo_objects_building.length > 0) {
            return random.choice(current.wo_objects_building);
        }

        const nearby = this.owner.world.grid_manager.get_grid_squares_near_world_coords(
            this.owner.world_coords, (current.grid_size * 3)
        );
        const squares_with_buildings = [];
        for (const s of nearby) {
            if (s.wo_objects_building.length > 0 && s !== exclude_square) {
                squares_with_buildings.push(s);
            }
        }
        if (squares_with_buildings.length > 0) {
            const origin = this.owner.world_coords;
            // Stable ascending distance. Ties keep nearby-list order.
            squares_with_buildings.sort((a, b) => {
                const da = math_2d.get_distance(origin, a.center);
                const db = math_2d.get_distance(origin, b.center);
                if (da < db) {
                    return -1;
                }
                if (da > db) {
                    return 1;
                }
                return 0;
            });
            return random.choice(squares_with_buildings[0].wo_objects_building);
        }

        // last resort - any building on the map. index_map is a Map.
        for (const square of this.owner.world.grid_manager.index_map.values()) {
            if (square === exclude_square) {
                continue;
            }
            if (square.wo_objects_building.length > 0) {
                return random.choice(square.wo_objects_building);
            }
        }
        return null;
    }

    human_claimed_by_other_trader(human: any) {
        // True if another trader is already walking up to this human
        const nearby = this.owner.world.grid_manager.get_objects_from_grid_squares_near_world_coords(
            this.owner.world_coords, this.customer_notice_distance, true, false
        );
        for (const other of nearby) {
            if (other === this.owner) {
                continue;
            }
            const memory = other.ai.memory;
            // Missing key -> null. A stored null is also "no task". Other falsy
            // values are real and must not be replaced with the default.
            const other_task = HAS_OWN.call(memory, "task_trader") ? memory["task_trader"] : null;
            if (other_task === null) {
                continue;
            }
            const customer = (other_task != null && HAS_OWN.call(other_task, "customer"))
                ? other_task["customer"]
                : null;
            if (customer === human) {
                return true;
            }
        }
        return false;
    }

    other_traders_in_square() {
        // other humans in this grid square who are currently traders
        const others = [];
        for (const human of this.owner.grid_square.wo_objects_human) {
            if (human === this.owner) {
                continue;
            }
            if (human.ai.blood_pressure < 1) {
                continue;
            }
            if (HAS_OWN.call(human.ai.memory, "task_trader")) {
                others.push(human);
            }
        }
        return others;
    }

    record_contact(human: any) {
        // remember this approach and stamp the human so other traders wait
        const now = this.owner.world.world_seconds;
        const cooldown = random.uniform(this.contact_cooldown_min, this.contact_cooldown_max);
        let found = false;
        for (const entry of this.contact_list) {
            if (entry[0] === human) {
                entry[1] = now;
                entry[2] = cooldown;
                found = true;
                break;
            }
        }
        if (found === false) {
            this.contact_list.push([human, now, cooldown]);
        }
        human.ai.last_trader_contact_time = now;
        human.ai.last_trader_contact_cooldown = cooldown;
    }

    maybe_react_to_other_traders(task: any) {
        // low chance to stop or relocate if this square already has traders
        // Empty list is not "other traders present".
        if (this.other_traders_in_square().length === 0) {
            return false;
        }
        if (random.random() > this.crowding_react_chance) {
            return false;
        }

        if (random.randint(0, 1) === 0) {
            this.owner.ai.add_journal_entry("Too many traders here, stopping");
            this.abort_trader();
            return true;
        }

        const building = this.find_trade_building(this.owner.grid_square);
        if (building === null) {
            this.owner.ai.add_journal_entry("Too many traders here, stopping");
            this.abort_trader();
            return true;
        }

        this.owner.ai.add_journal_entry("Too many traders here, moving on");
        task["building"] = building;
        task["customer"] = null;
        task["status"] = "moving_to_building";
        this.owner.ai.switch_task_move_to_location(building.world_coords, null);
        return true;
    }

    offer_trade(customer: any) {
        // ask the customer to trade. opens the trade menu for the player
        this.owner.ai.speak("Want to trade?");
        this.owner.ai.add_journal_entry("Offered to trade");

        if (customer.is_player) {
            this.owner.world.world_menu.open_trade_menu(this.owner);
        }
    }

    switch_task_trader() {
        // switch to task_trader
        const task_name = "task_trader";

        if (!HAS_OWN.call(this.owner.ai.memory, task_name)) {
            const task_details = {
                "status": "finding_building",
                "building": null,
                "customer": null,
                "last_think_time": 0,
                "think_interval": 1.0,
            };
            this.owner.ai.memory[task_name] = task_details;
        }

        this.owner.ai.memory["current_task"] = task_name;
        this.owner.ai.add_journal_entry("Looking for a place to trade");
    }

    update_task_trader() {
        // update task_trader.
        //
        //         walking uses task_move_to_location. task_trader stays in memory so
        //         update_task_think resumes it when the walk finishes.
        //
        //         status checks are sequential. A transition is visible to the
        //         later checks in the same call.
        //
        const ai = this.owner.ai;

        const recent_fire = ((this.owner.grid_square.last_gun_fired + 30) > this.owner.world.world_seconds);
        if (recent_fire) {
            forget_trader_task(ai.memory);
            ai.civilian_flee_gunfire();
            return;
        }

        if (!HAS_OWN.call(ai.memory, "task_trader")) {
            ai.switch_task_think();
            return;
        }

        const task = ai.memory["task_trader"];

        if (task["status"] === "finding_building") {
            const building = this.find_trade_building();
            if (building === null) {
                this.abort_trader();
                return;
            }
            task["building"] = building;
            task["status"] = "moving_to_building";
        }

        if (task["status"] === "moving_to_building") {
            const building = task["building"];
            // `in_world is False` only. 0 / undefined stay in the world.
            if (building === null || building.in_world === false) {
                task["status"] = "finding_building";
                task["building"] = null;
                return;
            }
            if (this.arrive_at_building(building)) {
                task["status"] = "waiting";
                task["last_think_time"] = 0;
            } else {
                ai.switch_task_move_to_location(building.world_coords, null);
                return;
            }
        }

        if (task["status"] === "waiting") {
            const building = task["building"];
            if (building === null || building.in_world === false) {
                task["status"] = "finding_building";
                task["building"] = null;
                return;
            }
            if (!this.arrive_at_building(building)) {
                task["status"] = "moving_to_building";
                ai.switch_task_move_to_location(building.world_coords, null);
                return;
            }

            const now = this.owner.world.world_seconds;
            if ((now - task["last_think_time"]) > task["think_interval"]) {
                task["last_think_time"] = now;
                task["think_interval"] = random.uniform(0.8, 1.6);
                if (this.maybe_react_to_other_traders(task)) {
                    return;
                }
                const customer = this.find_customer();
                if (customer !== null) {
                    task["customer"] = customer;
                    task["status"] = "approaching";
                    this.record_contact(customer);
                }
            }
        }

        if (task["status"] === "approaching") {
            const customer = task["customer"];
            if (!this.customer_is_eligible(customer, this.owner.world.world_seconds, true)) {
                task["customer"] = null;
                task["status"] = "waiting";
                return;
            }

            const distance = math_2d.get_distance(this.owner.world_coords, customer.world_coords);
            if (distance < this.talk_distance) {
                this.offer_trade(customer);
                this.record_contact(customer);
                task["customer"] = null;
                task["status"] = "waiting";
                return;
            }

            // moving_object so the walk tracks the customer if they move
            ai.switch_task_move_to_location(customer.world_coords, customer);
        }
    }

}
