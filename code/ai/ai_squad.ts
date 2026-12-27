/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes : holds some squad specific variables
 * most of the logic should be in ai_human
 */

//import built in modules
import * as random from "../ts_compat/random.js";
import { copy } from "../ts_compat/copy.js";
import { py_list_remove, py_mapping_get } from "../ts_compat/py_runtime.js";

//import custom packages
import * as math_2d from "../engine/math_2d.js";
import * as log from "../engine/log.js";

void random;
void copy;
void math_2d;

export class AISquad {
    world: any;
    members: any[];
    vehicles: any[];
    squad_leader: any;
    saved_leader_orders: any;
    commanded_squads: any[];
    command_squad: any;
    last_command_order_time: number;
    faction: string;
    faction_tactical: any;
    name: string;
    is_reinforcement: boolean;
    max_distance_human: number;
    max_distance_vehicle: number;

    constructor(world: any) {

        // !! NOTE - this should have as little as possible in it. most stuff should be in ai_human

        this.world = world;

        // people in the squad
        // ai_human will remove itself on death
        this.members = [];

        // vehicles the squad spawned with
        this.vehicles = [];

        // world_object squad member who is the leader.
        // squad memebers will self elect and update this
        // however if the squad is busy it might take a minute
        this.squad_leader = null;

        // remaining tactical orders copied off a dead squad leader so the
        // replacement can keep the same defend / move queue
        this.saved_leader_orders = null;

        // squads whose leaders take orders from this group's field commander.
        // the commander himself is the human with is_field_commander.
        this.commanded_squads = [];
        // the command group this squad takes orders from, or None
        this.command_squad = null;
        // world_seconds of the last objective this squad was given
        this.last_command_order_time = 0;

        // faction - german/soviet/american/civilian
        this.faction = "none";

        // a link back to the parent faction tactical
        this.faction_tactical = null;

        this.name = "";

        // True if this squad entered as reinforcements (spawned farther back)
        this.is_reinforcement = false;

        // how close members try to stick to the squad leader
        // this is adjusted by ai_human_squad_leader.ts
        this.max_distance_human = 300;
        this.max_distance_vehicle = 300;
    }

    //---------------------------------------------------------------------------
    field_commander(): any {
        // the living member with is_field_commander, or None
        for (const member of this.members) {
            if (member.is_human && member.ai.is_field_commander) {
                return member;
            }
        }
        return null;
    }

    //---------------------------------------------------------------------------
    command_order_text(): any {
        // the field commander's current order, or None.
        //
        // only orders he wrote carry order_text. a squad leader's own
        // decision leaves it empty, so the menu does not invent a destination.

        const leader = this.squad_leader;
        if (leader === null || leader.is_human === false) {
            return null;
        }
        const task_mem = py_mapping_get(leader.ai.memory, "task_squad_leader");
        if (task_mem === null) {
            return null;
        }
        const orders = py_mapping_get(task_mem, "orders");
        if (orders === null || orders.length === 0) {
            return null;
        }
        const text = orders[0].order_text;
        if (text === null || text === "") {
            return null;
        }
        return text;
    }

    //---------------------------------------------------------------------------
    add_to_squad(WORLD_OBJECT: any): void {
        //  add a world_object to the squad. DOES NOT SPAWN AT THE MOMENT
        if (WORLD_OBJECT.is_human) {
            // remmove from the old squad
            if (WORLD_OBJECT.ai.squad !== null) {
                py_list_remove(WORLD_OBJECT.ai.squad.members, WORLD_OBJECT);
            }

            // add to this squad
            this.members.push(WORLD_OBJECT);

            // set squad var in ai
            WORLD_OBJECT.ai.squad = this;
        } else if (WORLD_OBJECT.is_vehicle) {
            this.vehicles.push(WORLD_OBJECT);
        } else {
            log.add_data("error", "AISquad.add_to_squad() unknown object type " + WORLD_OBJECT.name, true);
        }
    }
}
