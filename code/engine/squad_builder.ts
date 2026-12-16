/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes :
 *
 * dynamically builds squads when the world is loaded
 *
 * # ref
 *
 */

//import built in modules
import { copy } from "../ts_compat/copy.js";

//import custom modules
import * as world_builder from "./world_builder.js";
import { AISquad } from "../ai/ai_squad.js";

void copy;
void AISquad;

//------------------------------------------------------------------------------
export function create_squads(world_objects: any[]): any[][] {
    // new style create squads
    // -- 1. build the squad objects dict --
    const squad_objects: Record<string, any[]> = {};
    for (let i = 0; i < world_objects.length; i++) {
        const b = world_objects[i];
        if (b.is_human || b.is_vehicle) {
            const identity = b.world_builder_identity;
            if (Object.prototype.hasOwnProperty.call(squad_objects, identity)) {
                squad_objects[identity].push(b);
            } else {
                squad_objects[identity] = [b];
            }
        }
    }

    // -- 2. create the standard squads based on engine.world_builder.squad_data --
    const squads: any[][] = [];
    while (true) {
        let squad_made = false;
        const definitions = Object.keys(world_builder.squad_data);
        for (let d = 0; d < definitions.length; d++) {
            const squad_definition = world_builder.squad_data[definitions[d]];
            // Check if squad can be formed
            const required: Record<string, number> = {};
            const member_text = String(squad_definition["members"]).split(",");
            const identities: string[] = [];
            for (let m = 0; m < member_text.length; m++) {
                identities.push(member_text[m].trim());
            }
            for (let m = 0; m < identities.length; m++) {
                const identity = identities[m];
                const prev = Object.prototype.hasOwnProperty.call(required, identity) ? required[identity] : 0;
                required[identity] = prev + 1;
            }
            let can_form = true;
            const required_names = Object.keys(required);
            for (let r = 0; r < required_names.length; r++) {
                const identity = required_names[r];
                const count = required[identity];
                const have = Object.prototype.hasOwnProperty.call(squad_objects, identity)
                    ? squad_objects[identity].length
                    : 0;
                if (have < count) {
                    can_form = false;
                    break;
                }
            }

            if (can_form) {
                // Form the squad
                const current_squad = [];
                const member_text2 = String(squad_definition["members"]).split(",");
                for (let m = 0; m < member_text2.length; m++) {
                    const identity = member_text2[m].trim();
                    current_squad.push(squad_objects[identity].shift());
                }
                squads.push(current_squad);
                squad_made = true;
                break; // Move to next iteration
            }
        }
        if (!squad_made) {
            break; // No more squads possible
        }
    }

    // -- 3. create the erstatz squads --
    const remaining_objects = [];
    const leftover_names = Object.keys(squad_objects);
    for (let i = 0; i < leftover_names.length; i++) {
        const bucket = squad_objects[leftover_names[i]];
        for (let j = 0; j < bucket.length; j++) {
            remaining_objects.push(bucket[j]);
        }
    }
    const additional_squads = [];
    for (let i = 0; i < remaining_objects.length; i += 7) {
        additional_squads.push(remaining_objects.slice(i, i + 7));
    }
    for (let i = 0; i < additional_squads.length; i++) {
        squads.push(additional_squads[i]);
    }
    return squads;
}
