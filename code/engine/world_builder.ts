/**
 * repo : https://github.com/openmarmot/twe
 *
 * PARTIAL. This is not a port of world_builder.py.
 *
 * Ported here: spawn_object's registry dispatch, and the static imports that
 * close the import cycle for the modules ported so far (AICoffeeGrinder and
 * the two coffee object definitions). Squad lists, sqlite squad loading, and
 * the rest of the spawn helpers are not in this file. See PORTING_TS.md.
 *
 * The object-def imports are static, so they run while this module is still
 * initializing. That is safe because those modules only call register_object
 * at import time. They call spawn_object later, from create() / grind().
 */

import { copy } from "../ts_compat/copy.js";
import { AICoffeeGrinder } from "../ai/ai_coffee_grinder.js";
import { OBJECT_REGISTRY } from "./object_registry.js";
import "./object_defs/components/coffee_grinder.js";
import "./object_defs/terrain/ground_coffee.js";

// keeps the AICoffeeGrinder import live. grind() is the other direction.
export function _cycle_ai_coffee_grinder(): any {
    return AICoffeeGrinder;
}

function coords_are_origin(coords: any): boolean {
    // Python: z.world_coords == [0, 0] compares list values, not identity.
    return Array.isArray(coords)
        && coords.length === 2
        && coords[0] === 0
        && coords[1] === 0;
}

// ------------------------------------------------------------------------------
export function spawn_object(world: any, world_coords: any, object_type: any, spawn: boolean): any {
    // returns new object. optionally spawns it in the world
    const original_type = object_type;
    let z = null;
    if (Object.prototype.hasOwnProperty.call(OBJECT_REGISTRY, object_type)) {
        z = OBJECT_REGISTRY[object_type](world, world_coords);
    }
    if (z !== null) {
        // registry-provided object: poison the type var so the legacy fallback
        // below does not execute (and to avoid treating None as an error).
        object_type = null; // poison value that matches nothing
    }
    if (object_type !== null) {
        console.log("!! Spawn Error: " + object_type + " is not recognized.");
    }

    // -- generic settings that apply to all --
    if (z === null) {
        return null;
    }
    z.world_builder_identity = original_type;
    // set world coords if they weren't already set
    if (coords_are_origin(z.world_coords)) {
        z.world_coords = copy(world_coords);
    }

    // reset render level now that variables are set
    z.reset_render_level();
    if (spawn) {
        z.wo_start();
    }
    return z;
}
