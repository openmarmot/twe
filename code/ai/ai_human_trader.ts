/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes : civilian trader skill for ai_human
 */

import { py_bool, py_eq, py_get, py_in, py_iter, py_list, py_mapping_get, py_mapping_pop, py_set, py_sort_inplace, py_values } from "../ts_compat/py_runtime.js";

import * as random from "../ts_compat/random.js";
import * as math_2d from "../engine/math_2d.js";

// import built in modules

// import custom packages

export class AIHumanTrader {
    /**
     * civilian trader skill. find a building, wait, then offer trade
     */

    owner: any;
    customer_notice_distance: any;
    talk_distance: any;
    contact_list: any;
    contact_cooldown_min: any;
    contact_cooldown_max: any;
    crowding_react_chance: any;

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

        // ---------------------------------------------------------------------------
        py_mapping_pop(this.owner.ai.memory, "task_trader", null, true);
        this.owner.ai.switch_task_think();
    }

    arrive_at_building(building: any) {
        // True when the trader is inside or well inside the building footprint
        let distance: any;

        // ---------------------------------------------------------------------------
        if (py_bool((building === null))) {
            return false;
        }
        if (py_bool((((_t: any) => py_bool(_t) ? (py_in(this.owner.ai.building_list, building)) : _t)(this.owner.ai.in_building)))) {
            return true;
        }
        distance = math_2d.get_distance(this.owner.world_coords, building.world_coords);
        return (distance < Math.max((building.collision_radius * 0.4), 20));
    }

    find_customer() {
        // nearest eligible human within notice range. prefers the player
        let now: any;
        let player: any;
        let distance: any;
        let humans: any;
        let best: any;
        let best_distance: any;
        let human: any;

        // ---------------------------------------------------------------------------
        now = this.owner.world.world_seconds;

        player = this.owner.world.player;
        if (py_bool((((_t: any) => py_bool(_t) ? ((player !== this.owner)) : _t)((player !== null))))) {
            if (py_bool(this.customer_is_eligible(player, now))) {
                distance = math_2d.get_distance(this.owner.world_coords, player.world_coords);
                if (py_bool((distance < this.customer_notice_distance))) {
                    return player;
                }
            }
        }

        humans = this.owner.world.grid_manager.get_objects_from_grid_squares_near_world_coords(this.owner.world_coords, this.customer_notice_distance, true, false);

        best = null;
        best_distance = this.customer_notice_distance;
        for (human of py_iter(humans)) {
            if (py_bool((human === this.owner))) {
                continue;
            }
            if (py_bool(!(py_bool(this.customer_is_eligible(human, now))))) {
                continue;
            }
            distance = math_2d.get_distance(this.owner.world_coords, human.world_coords);
            if (py_bool((distance < best_distance))) {
                best_distance = distance;
                best = human;
            }
        }
        return best;
    }

    contact_cooled_down(human: any, now: any) {
        // True if this trader's last contact with human is old enough
        let entry: any;

        // ---------------------------------------------------------------------------
        for (entry of py_iter(this.contact_list)) {
            if (py_bool((py_get(entry, 0) === human))) {
                return ((now - py_get(entry, 1)) >= py_get(entry, 2));
            }
        }
        return true;
    }

    customer_is_eligible(human: any, now: any, ignore_cooldown: any = false) {
        // True if this human can be asked to trade
        let last: any;
        let cooldown: any;

        // ---------------------------------------------------------------------------
        if (py_bool((human === null))) {
            return false;
        }
        if (py_bool((human.ai.blood_pressure < 1))) {
            return false;
        }
        if (py_bool(py_in(human.ai.memory, "task_trader"))) {
            return false;
        }
        if (py_bool(ignore_cooldown)) {
            return true;
        }
        if (py_bool(!(py_bool(this.contact_cooled_down(human, now))))) {
            return false;
        }
        last = human.ai.last_trader_contact_time;
        cooldown = human.ai.last_trader_contact_cooldown;
        if (py_bool((((_t: any) => py_bool(_t) ? (((now - last) < cooldown)) : _t)((last > 0))))) {
            return false;
        }
        if (py_bool(this.human_claimed_by_other_trader(human))) {
            return false;
        }
        return true;
    }

    find_trade_building(exclude_square: any = null) {
        // pick a building. random in this square, else a nearby square that has one
        let current: any;
        let nearby: any;
        let squares_with_buildings: any;
        let square: any;

        // ---------------------------------------------------------------------------
        current = this.owner.grid_square;

        if (py_bool((((_t: any) => py_bool(_t) ? (current.wo_objects_building) : _t)((exclude_square === null))))) {
            return random.choice(current.wo_objects_building);
        }

        nearby = this.owner.world.grid_manager.get_grid_squares_near_world_coords(this.owner.world_coords, (current.grid_size * 3));
        squares_with_buildings = py_iter(nearby).filter((s) => (py_bool((((_t: any) => py_bool(_t) ? ((s !== exclude_square)) : _t)(s.wo_objects_building))))).map((s) => (s));
        if (py_bool(squares_with_buildings)) {
            py_sort_inplace(squares_with_buildings, (s) => (math_2d.get_distance(this.owner.world_coords, py_list(s.center))), false);
            return random.choice(py_get(squares_with_buildings, 0).wo_objects_building);
        }

        // last resort - any building on the map
        for (square of py_iter(py_values(this.owner.world.grid_manager.index_map))) {
            if (py_bool((square === exclude_square))) {
                continue;
            }
            if (py_bool(square.wo_objects_building)) {
                return random.choice(square.wo_objects_building);
            }
        }
        return null;
    }

    human_claimed_by_other_trader(human: any) {
        // True if another trader is already walking up to this human
        let nearby: any;
        let other: any;
        let other_task: any;

        // ---------------------------------------------------------------------------
        nearby = this.owner.world.grid_manager.get_objects_from_grid_squares_near_world_coords(this.owner.world_coords, this.customer_notice_distance, true, false);
        for (other of py_iter(nearby)) {
            if (py_bool((other === this.owner))) {
                continue;
            }
            other_task = py_mapping_get(other.ai.memory, "task_trader");
            if (py_bool((other_task === null))) {
                continue;
            }
            if (py_bool((py_mapping_get(other_task, "customer") === human))) {
                return true;
            }
        }
        return false;
    }

    other_traders_in_square() {
        // other humans in this grid square who are currently traders
        let others: any;
        let human: any;

        // ---------------------------------------------------------------------------
        others = [];
        for (human of py_iter(this.owner.grid_square.wo_objects_human)) {
            if (py_bool((human === this.owner))) {
                continue;
            }
            if (py_bool((human.ai.blood_pressure < 1))) {
                continue;
            }
            if (py_bool(py_in(human.ai.memory, "task_trader"))) {
                others.push(human);
            }
        }
        return others;
    }

    record_contact(human: any) {
        // remember this approach and stamp the human so other traders wait
        let now: any;
        let cooldown: any;
        let found: any;
        let entry: any;

        // ---------------------------------------------------------------------------
        now = this.owner.world.world_seconds;
        cooldown = random.uniform(this.contact_cooldown_min, this.contact_cooldown_max);
        found = false;
        for (entry of py_iter(this.contact_list)) {
            if (py_bool((py_get(entry, 0) === human))) {
                py_set(entry, 1, now);
                py_set(entry, 2, cooldown);
                found = true;
                break;
            }
        }
        if (py_bool((found === false))) {
            this.contact_list.push([human, now, cooldown]);
        }
        human.ai.last_trader_contact_time = now;
        human.ai.last_trader_contact_cooldown = cooldown;
    }

    maybe_react_to_other_traders(task: any) {
        // low chance to stop or relocate if this square already has traders
        let building: any;

        // ---------------------------------------------------------------------------
        if (py_bool(!(py_bool(this.other_traders_in_square())))) {
            return false;
        }
        if (py_bool((random.random() > this.crowding_react_chance))) {
            return false;
        }

        if (py_bool(py_eq(random.randint(0, 1), 0))) {
            this.owner.ai.add_journal_entry("Too many traders here, stopping");
            this.abort_trader();
            return true;
        }

        building = this.find_trade_building(this.owner.grid_square);
        if (py_bool((building === null))) {
            this.owner.ai.add_journal_entry("Too many traders here, stopping");
            this.abort_trader();
            return true;
        }

        this.owner.ai.add_journal_entry("Too many traders here, moving on");
        py_set(task, "building", building);
        py_set(task, "customer", null);
        py_set(task, "status", "moving_to_building");
        this.owner.ai.switch_task_move_to_location(building.world_coords, null);
        return true;
    }

    offer_trade(customer: any) {
        // ask the customer to trade. opens the trade menu for the player

        // ---------------------------------------------------------------------------
        this.owner.ai.speak("Want to trade?");
        this.owner.ai.add_journal_entry("Offered to trade");

        if (py_bool(customer.is_player)) {
            this.owner.world.world_menu.open_trade_menu(this.owner);
        }
    }

    switch_task_trader() {
        // switch to task_trader
        let task_name: any;
        let task_details: any;

        // ---------------------------------------------------------------------------
        task_name = "task_trader";

        if (py_bool(!(py_in(this.owner.ai.memory, task_name)))) {
            task_details = {"status": "finding_building", "building": null, "customer": null, "last_think_time": 0, "think_interval": 1.0};
            py_set(this.owner.ai.memory, task_name, task_details);
        }

        py_set(this.owner.ai.memory, "current_task", task_name);
        this.owner.ai.add_journal_entry("Looking for a place to trade");
    }

    update_task_trader() {
        // update task_trader.
        //
        //         walking uses task_move_to_location. task_trader stays in memory so
        //         update_task_think resumes it when the walk finishes.
        //         
        let ai: any;
        let recent_fire: any;
        let task: any;
        let building: any;
        let now: any;
        let customer: any;
        let distance: any;

        // ---------------------------------------------------------------------------
        ai = this.owner.ai;

        recent_fire = ((this.owner.grid_square.last_gun_fired + 30) > this.owner.world.world_seconds);
        if (py_bool(recent_fire)) {
            py_mapping_pop(ai.memory, "task_trader", null, true);
            ai.civilian_flee_gunfire();
            return;
        }

        if (py_bool(!(py_in(ai.memory, "task_trader")))) {
            ai.switch_task_think();
            return;
        }

        task = py_get(ai.memory, "task_trader");

        if (py_bool(py_eq(py_get(task, "status"), "finding_building"))) {
            building = this.find_trade_building();
            if (py_bool((building === null))) {
                this.abort_trader();
                return;
            }
            py_set(task, "building", building);
            py_set(task, "status", "moving_to_building");
        }

        if (py_bool(py_eq(py_get(task, "status"), "moving_to_building"))) {
            building = py_get(task, "building");
            if (py_bool((((_t: any) => py_bool(_t) ? _t : ((building.in_world === false)))((building === null))))) {
                py_set(task, "status", "finding_building");
                py_set(task, "building", null);
                return;
            }
            if (py_bool(this.arrive_at_building(building))) {
                py_set(task, "status", "waiting");
                py_set(task, "last_think_time", 0);
            } else {
                ai.switch_task_move_to_location(building.world_coords, null);
                return;
            }
        }

        if (py_bool(py_eq(py_get(task, "status"), "waiting"))) {
            building = py_get(task, "building");
            if (py_bool((((_t: any) => py_bool(_t) ? _t : ((building.in_world === false)))((building === null))))) {
                py_set(task, "status", "finding_building");
                py_set(task, "building", null);
                return;
            }
            if (py_bool(!(py_bool(this.arrive_at_building(building))))) {
                py_set(task, "status", "moving_to_building");
                ai.switch_task_move_to_location(building.world_coords, null);
                return;
            }

            now = this.owner.world.world_seconds;
            if (py_bool(((now - py_get(task, "last_think_time")) > py_get(task, "think_interval")))) {
                py_set(task, "last_think_time", now);
                py_set(task, "think_interval", random.uniform(0.8, 1.6));
                if (py_bool(this.maybe_react_to_other_traders(task))) {
                    return;
                }
                customer = this.find_customer();
                if (py_bool((customer !== null))) {
                    py_set(task, "customer", customer);
                    py_set(task, "status", "approaching");
                    this.record_contact(customer);
                }
            }
        }

        if (py_bool(py_eq(py_get(task, "status"), "approaching"))) {
            customer = py_get(task, "customer");
            if (py_bool(!(py_bool(this.customer_is_eligible(customer, this.owner.world.world_seconds, true))))) {
                py_set(task, "customer", null);
                py_set(task, "status", "waiting");
                return;
            }

            distance = math_2d.get_distance(this.owner.world_coords, customer.world_coords);
            if (py_bool((distance < this.talk_distance))) {
                this.offer_trade(customer);
                this.record_contact(customer);
                py_set(task, "customer", null);
                py_set(task, "status", "waiting");
                return;
            }

            // moving_object so the walk tracks the customer if they move
            ai.switch_task_move_to_location(customer.world_coords, customer);
        }
    }

}
