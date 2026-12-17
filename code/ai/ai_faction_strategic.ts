/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes : AI that controls all a factions units on the strategic map
 */

//import built in modules
import * as random from "../ts_compat/random.js";
import { copy } from "../ts_compat/copy.js";

//import custom packages
import * as math_2d from "../engine/math_2d.js";
import * as world_builder from "../engine/world_builder.js";
import * as log from "../engine/log.js";
import { MapObject } from "../engine/map_object.js";
import { py_int } from "../ts_compat/python_semantics.js";

void copy;
void math_2d;
void MapObject;

function positive_squad_cost(raw: any): number {
    // non-positive and non-numeric costs are not something we can buy.
    const cost = typeof raw === "number" ? raw : Number(raw);
    if (!Number.isFinite(cost) || cost <= 0) {
        return 0;
    }
    return cost;
}


export class AIFactionStrategic {
    faction: any;
    strategic_map: any;
    squares_owned: any[];
    squares_owned_at_risk: any[];
    square_objectives: any[];
    square_objectives_owned: any[];
    square_objectives_not_owned: any[];
    treasury_bank_name: any;
    treasury_account_number: any;

    constructor(strategic_map: any, faction: any) {

        // faction - german/soviet/american/civilian
        this.faction = faction;

        // ref to the strategic map
        this.strategic_map = strategic_map;

        // square data
        this.squares_owned = [];
        this.squares_owned_at_risk = [];
        this.square_objectives = [];
        this.square_objectives_owned = [];
        this.square_objectives_not_owned = [];

        // treasury
        this.treasury_bank_name = null; // the name of the bank
        this.treasury_account_number = null; // the account number with the bank
    }

    //---------------------------------------------------------------------------
    advance_turn(): void {
        // take a strategic map turn

        this.update_map_square_data();

        // determine how much money we made/lost

        // buy units with income
        // eventually we will want to not spent the entire budget on new troops
        // so maybe 50% in the future
        this.buy_and_place_units(500);


        // something else?

        // move existing units
        if (this.faction !== "civilian") {
            this.move_units();
        }
    }

    //---------------------------------------------------------------------------
    buy_and_place_units(funds: any): void {
        // buy and place units at the beginning of a turn

        const squad_options: Record<string, any> = {};
        // sort for just the faction specific squads
        const squad_keys = Object.keys(world_builder.squad_data);
        for (let i = 0; i < squad_keys.length; i++) {
            const key = squad_keys[i];
            const value = world_builder.squad_data[key];
            if (value["faction"] === this.faction) {
                squad_options[key] = value;
            }
        }


        const squad_names = Object.keys(squad_options);

        if (squad_names.length > 0) {
            // just randomly grab some squads for now.
            // a squad is bought only when its cost is positive and still fits.
            // a zero or negative cost never ends the loop, and adding first
            // then checking lets the last squad overshoot the budget.
            let cost = 0;
            const squads = [];
            while (cost < funds) {
                const affordable = [];
                for (let n = 0; n < squad_names.length; n++) {
                    const name = squad_names[n];
                    const squad_cost = positive_squad_cost(squad_options[name]["cost"]);
                    if (squad_cost > 0 && cost + squad_cost <= funds) {
                        affordable.push(name);
                    }
                }
                if (affordable.length === 0) {
                    break;
                }
                const squad = random.choice(affordable);
                cost += positive_squad_cost(squad_options[squad]["cost"]);
                squads.push(squad);
            }

            // after the initial turn troops can only appear at a rail head
            const rail_yards = [];
            for (let i = 0; i < this.square_objectives_owned.length; i++) {
                const b = this.square_objectives_owned[i];
                if (b.rail_yard) {
                    rail_yards.push(b);
                }
            }

            if (rail_yards.length > 0) {
                // plop the rest of them out randomly
                while (squads.length > 0) {
                    const map = random.choice(rail_yards);
                    const added = world_builder.get_squad_map_objects(squads.pop());
                    for (let i = 0; i < added.length; i++) {
                        map.map_objects.push(added[i]);
                    }
                }
            } else {
                // not sure what to do here yet. having no rail yards means the faction loses i guess
                log.add_data("error", "no rail yards for " + this.faction, true);
            }
        } else {
            // missing squad lists
            log.add_data("warn", "ai_faction_strategic.buy_and_place_units, faction " + this.faction + " has no squad data", true);
        }
    }

    //---------------------------------------------------------------------------
    evaluate_neighbor(current_square: any, neighbor: any): any[] {
        // evaluate a neighboring map square
        if (neighbor === null) {
            return [-1, 0]; // Can't move there
        }

        // Troop counts on the neighbor square
        const count_name = this.faction + "_count";
        const enemy_troop_count = (neighbor.german_count + neighbor.soviet_count + neighbor.american_count) - neighbor[count_name];
        const our_troop_count = neighbor[count_name];
        const moving_troops = current_square[count_name];
        const total_our_troops_after_moving = our_troop_count + moving_troops;

        // Check for resources
        const resource_present = neighbor.rail_yard || neighbor.airport || neighbor.town;

        let priority_score = 0;
        let moving_troops_needed = 0;

        if (resource_present) {
            priority_score += 0.8;
            if (enemy_troop_count === 0 && our_troop_count === 0) {
                // Priority 1: Unoccupied resource
                priority_score += 3;
                moving_troops_needed = py_int(moving_troops * 0.5);
            } else if (enemy_troop_count === 0 && our_troop_count > 0) {
                priority_score += 0.5;
                moving_troops_needed = py_int(moving_troops * 0.5);

            } else {
                // Troops needed to outnumber enemy troops
                const required_troops_to_outnumber = enemy_troop_count - our_troop_count + 1;
                if (moving_troops + our_troop_count >= enemy_troop_count + 1) {
                    // Priority 2: Outnumber enemy troops
                    moving_troops_needed = Math.min(required_troops_to_outnumber, moving_troops);
                    priority_score += 2;
                }
            }

        } else {
            // Not a resource square
            priority_score = 0;
            moving_troops_needed = py_int(moving_troops * 0.75);
            if (enemy_troop_count > 0 && moving_troops > enemy_troop_count) {
                priority_score += 0.5;
            }
        }

        // Avoid moving to squares where we would be outnumbered
        if (total_our_troops_after_moving < enemy_troop_count) {
            priority_score -= 1;
        }

        // Add bonus for preferred direction
        if (this.faction === "german" && neighbor === current_square.east) {
            priority_score += 1.5;
        }
        if (this.faction === "soviet" && neighbor === current_square.west) {
            priority_score += 1.5;
        }

        return [priority_score, moving_troops_needed];
    }

    //---------------------------------------------------------------------------
    move_units(): void {
        const movement_orders = [];

        // figure out the best movements
        for (let s = 0; s < this.squares_owned.length; s++) {
            const square = this.squares_owned[s];

            const count_name = this.faction + "_count";
            const faction_count = square[count_name];
            if (faction_count > 0) {
                const neighbors: Record<string, any> = {
                    "north": square.north,
                    "south": square.south,
                    "east": square.east,
                    "west": square.west,
                };
                let best_score = -1;
                let best_move = null;
                let moving_troops_needed = 0;

                // Evaluate all neighbors
                const directions = Object.keys(neighbors);
                for (let d = 0; d < directions.length; d++) {
                    const direction = directions[d];
                    const neighbor = neighbors[direction];
                    const scored = this.evaluate_neighbor(square, neighbor);
                    const priority_score = scored[0];
                    const troops_needed = scored[1];
                    if (priority_score > best_score) {
                        best_score = priority_score;
                        best_move = neighbor;
                        moving_troops_needed = troops_needed;
                    }
                }

                // Create movement order if a valid move is found
                if (best_score > 0 && moving_troops_needed > 0) {
                    movement_orders.push({
                        "from": square,
                        "to": best_move,
                        "troops": moving_troops_needed,
                    });
                    // Update the current square's troop count
                    square[count_name] = faction_count - moving_troops_needed;
                }
            }
        }

        // Apply movement orders
        for (let o = 0; o < movement_orders.length; o++) {
            const order = movement_orders[o];
            const from_square = order["from"];
            const to_square = order["to"];
            const troops_needed = order["troops"];

            // get the troops. humans and vehicles only. a faction prefix also
            // matches equipment such as german_fuel_can, which stays put.
            const troops_to_move = [];
            for (let b = 0; b < from_square.map_objects.length; b++) {
                const obj = from_square.map_objects[b];
                if (troops_to_move.length < troops_needed) {
                    if (this.is_faction_troop(obj)) {
                        troops_to_move.push(obj);
                    }
                }
            }


            // move the troops
            for (let b = 0; b < troops_to_move.length; b++) {
                const obj = troops_to_move[b];
                to_square.map_objects.push(obj);
                const index = from_square.map_objects.indexOf(obj);
                if (index !== -1) {
                    from_square.map_objects.splice(index, 1);
                }
            }
        }
    }

    //---------------------------------------------------------------------------
    set_initial_units(squads: any[]): void {
        // get the most recent data
        this.update_map_square_data();

        // initial deployment can be deployed on any owned grid ssuare
        // after that reinforcements show up at rail yards

        // no owned squares: nothing to place, and both loops below would
        // spin (the first never pops, the second choice()s an empty list).
        if (this.squares_owned.length === 0) {
            return;
        }

        // just evenly spread everything for now
        while (squads.length > this.squares_owned.length) {
            for (let i = 0; i < this.squares_owned.length; i++) {
                const b = this.squares_owned[i];
                const added = world_builder.get_squad_map_objects(squads.pop());
                for (let j = 0; j < added.length; j++) {
                    b.map_objects.push(added[j]);
                }
            }
        }

        // plop the rest of them out randomly
        while (squads.length > 0) {
            const map = random.choice(this.squares_owned);
            const added = world_builder.get_squad_map_objects(squads.pop());
            for (let j = 0; j < added.length; j++) {
                map.map_objects.push(added[j]);
            }
        }
    }

    //---------------------------------------------------------------------------
    update_map_square_data(): void {
        // zero out everything
        this.squares_owned = [];
        this.squares_owned_at_risk = [];
        this.square_objectives = [];
        this.square_objectives_owned = [];
        this.square_objectives_not_owned = [];

        for (let i = 0; i < this.strategic_map.map_squares.length; i++) {
            const map_square = this.strategic_map.map_squares[i];
            if (this.faction === map_square.map_control) {
                this.squares_owned.push(map_square);
                if (map_square.hostile_count > 0) {
                    this.squares_owned_at_risk.push(map_square);
                }
            }

            if (map_square.rail_yard || map_square.airport || map_square.town) {
                if (this.faction === map_square.map_control) {
                    this.square_objectives_owned.push(map_square);
                } else {
                    this.square_objectives_not_owned.push(map_square);
                }

                // check if it borders a enemy square
            }
        }
    }

    //---------------------------------------------------------------------------
    is_faction_troop(obj: any): boolean {
        // this faction's humans and vehicles. equipment with the same prefix
        // (german_fuel_can, german_field_rations) is not a troop.
        if (obj == null) {
            return false;
        }
        const identity = obj.world_builder_identity;
        if (typeof identity !== "string" || !identity.startsWith(this.faction)) {
            return false;
        }
        return world_builder.is_troop_object(obj);
    }
}
