/**
 * repo : https://github.com/openmarmot/twe
 *
 * PARTIAL. This is not a port of world_builder.py.
 *
 * Ported here: spawn_object's registry dispatch, fill_container,
 * get_random_from_list, list_consumables, list_household_items, and the
 * static imports for the object definitions ported so far. Squad lists,
 * sqlite squad loading, gun lists, and the rest of the spawn helpers are
 * not in this file. See PORTING_TS.md.
 *
 * The object-def imports are static, so they run while this module is still
 * initializing. That is safe because those modules only call register_object
 * at import time. They call spawn_object later, from create() / grind().
 */

import { copy } from "../ts_compat/copy.js";
import * as random from "../ts_compat/random.js";
import { AICoffeeGrinder } from "../ai/ai_coffee_grinder.js";
import { OBJECT_REGISTRY } from "./object_registry.js";
import "./object_defs/components/coffee_grinder.js";
import "./object_defs/terrain/ground_coffee.js";
import "./object_defs/batteries/battery_feldfunk_2v.js";
import "./object_defs/batteries/battery_vehicle_24v.js";
import "./object_defs/batteries/battery_vehicle_6v.js";
import "./object_defs/buildings/hangar.js";
import "./object_defs/buildings/square_building.js";
import "./object_defs/buildings/warehouse.js";
import "./object_defs/components/bicycle_pedals.js";
import "./object_defs/components/diesel.js";
import "./object_defs/components/gas_80_octane.js";
import "./object_defs/components/vehicle_fuel_tank.js";
import "./object_defs/components/water.js";
import "./object_defs/consumables/adler_cheese.js";
import "./object_defs/consumables/bandage.js";
import "./object_defs/consumables/beer.js";
import "./object_defs/consumables/camembert_cheese.js";
import "./object_defs/consumables/canned_carrots.js";
import "./object_defs/consumables/canned_peas.js";
import "./object_defs/consumables/champignon_cheese.js";
import "./object_defs/consumables/coffee.js";
import "./object_defs/consumables/cucumber.js";
import "./object_defs/consumables/german_chicken.js";
import "./object_defs/consumables/german_erbsensuppe.js";
import "./object_defs/consumables/german_field_rations.js";
import "./object_defs/consumables/german_gulaschsuppe.js";
import "./object_defs/consumables/german_herrings.js";
import "./object_defs/consumables/german_linsen.js";
import "./object_defs/consumables/german_officer_first_aid_kit.js";
import "./object_defs/consumables/german_rinderbraten.js";
import "./object_defs/consumables/german_sardinen.js";
import "./object_defs/consumables/german_schmalzfleisch.js";
import "./object_defs/consumables/german_tomatencremesuppe.js";
import "./object_defs/consumables/german_white_beans.js";
import "./object_defs/consumables/green_apple.js";
import "./object_defs/consumables/karwendel_cheese.js";
import "./object_defs/consumables/kvass.js";
import "./object_defs/consumables/pickle.js";
import "./object_defs/consumables/potato.js";
import "./object_defs/consumables/sauerkraut.js";
import "./object_defs/consumables/schnaps.js";
import "./object_defs/consumables/schokakola.js";
import "./object_defs/consumables/soviet_beef_stew.js";
import "./object_defs/consumables/soviet_borscht.js";
import "./object_defs/consumables/soviet_chicken.js";
import "./object_defs/consumables/soviet_corned_beef.js";
import "./object_defs/consumables/soviet_field_rations.js";
import "./object_defs/consumables/soviet_herrings.js";
import "./object_defs/consumables/soviet_sardines.js";
import "./object_defs/consumables/soviet_solyanka.js";
import "./object_defs/consumables/soviet_white_beans.js";
import "./object_defs/consumables/spam.js";
import "./object_defs/consumables/turnip.js";
import "./object_defs/consumables/vodka.js";
import "./object_defs/consumables/wine.js";
import "./object_defs/containers/55_gallon_drum.js";
import "./object_defs/containers/barrel.js";
import "./object_defs/containers/blue_coffee_cup.js";
import "./object_defs/containers/coffee_tin.js";
import "./object_defs/containers/crate.js";
import "./object_defs/containers/crate_mp40.js";
import "./object_defs/containers/crate_random_consumables.js";
import "./object_defs/containers/cupboard.js";
import "./object_defs/containers/german_drop_canister.js";
import "./object_defs/containers/german_fuel_can.js";
import "./object_defs/containers/german_mg_ammo_can.js";
import "./object_defs/containers/jar.js";
import "./object_defs/containers/pickle_jar.js";
import "./object_defs/containers/small_crate.js";
import "./object_defs/effects/blood_splatter.js";
import "./object_defs/effects/brass.js";
import "./object_defs/effects/dirt.js";
import "./object_defs/effects/hit_marker.js";
import "./object_defs/effects/small_blood.js";
import "./object_defs/effects/small_explosion.js";
import "./object_defs/effects/small_fire.js";
import "./object_defs/effects/small_flash.js";
import "./object_defs/effects/small_smoke.js";
import "./object_defs/effects/spark.js";
import "./object_defs/effects/steel_case.js";
import "./object_defs/effects/tank_tracks.js";
import "./object_defs/human_wearable/helmet_ssh40.js";
import "./object_defs/human_wearable/helmet_stahlhelm.js";
import "./object_defs/human_wearable/sn_42_body_armor.js";
import "./object_defs/optics/optic_azp_37.js";
import "./object_defs/optics/optic_iron_sights.js";
import "./object_defs/optics/optic_kfz_2.js";
import "./object_defs/optics/optic_rbl_f16.js";
import "./object_defs/optics/optic_sfl_zf_1.js";
import "./object_defs/optics/optic_sfl_zf_1a.js";
import "./object_defs/optics/optic_tmfd_7.js";
import "./object_defs/optics/optic_tsh_16.js";
import "./object_defs/optics/optic_tsh_17.js";
import "./object_defs/optics/optic_tzf_5b.js";
import "./object_defs/optics/optic_tzf_5f.js";
import "./object_defs/optics/optic_tzf_6.js";
import "./object_defs/optics/optic_zf_38.js";
import "./object_defs/radio/feldfunk_battery_charger.js";
import "./object_defs/radio/radio_feldfu_b.js";
import "./object_defs/terrain/bomb_sc250.js";
import "./object_defs/terrain/brown_chair.js";
import "./object_defs/terrain/coffee_beans.js";
import "./object_defs/terrain/concrete_square.js";
import "./object_defs/terrain/dani.js";
import "./object_defs/terrain/grid_50_foot.js";
import "./object_defs/terrain/ground_cover.js";
import "./object_defs/terrain/pinus_sylvestris.js";
import "./object_defs/terrain/road_300.js";
import "./object_defs/terrain/terrain_green.js";
import "./object_defs/terrain/terrain_mottled_transparent.js";
import "./object_defs/terrain/wood_log.js";
import "./object_defs/terrain/wood_quarter.js";
import "./object_defs/vehicle_engines/bramo_323_engine.js";
import "./object_defs/vehicle_engines/chrysler_flathead_straight_6_engine.js";
import "./object_defs/vehicle_engines/deutz_diesel_65hp_engine.js";
import "./object_defs/vehicle_engines/gaz_11_engine.js";
import "./object_defs/vehicle_engines/gaz_202_engine.js";
import "./object_defs/vehicle_engines/gaz_mm_engine.js";
import "./object_defs/vehicle_engines/horch_38_v8_engine.js";
import "./object_defs/vehicle_engines/jumo_211.js";
import "./object_defs/vehicle_engines/kharkiv_v2_34_engine.js";
import "./object_defs/vehicle_engines/kharkiv_v2_is_engine.js";
import "./object_defs/vehicle_engines/maybach_hl120_trm_engine.js";
import "./object_defs/vehicle_engines/maybach_hl230_p45_engine.js";
import "./object_defs/vehicle_engines/maybach_hl42_engine.js";
import "./object_defs/vehicle_engines/praga_ac_engine.js";
import "./object_defs/vehicle_engines/tatra_103_engine.js";
import "./object_defs/vehicle_engines/volkswagen_type_82_engine.js";
import "./object_defs/vehicle_engines/zis_5_engine.js";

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


// ------ object rarity lists -----------------------------------
// Only the lists the ported object definitions read. The gun, medical,
// and rarity splits stay in world_builder.py until a later chunk.
export const list_consumables = [
    "green_apple",
    "potato",
    "turnip",
    "cucumber",
    "pickle",
    "adler-cheese",
    "spam",
    "german_field_rations",
    "soviet_field_rations",
    "german_white_beans",
    "soviet_white_beans",
    "german_herrings",
    "soviet_herrings",
    "german_schmalzfleisch",
    "german_rinderbraten",
    "german_chicken",
    "german_sardinen",
    "german_linsen",
    "german_erbsensuppe",
    "german_gulaschsuppe",
    "german_tomatencremesuppe",
    "soviet_corned_beef",
    "soviet_beef_stew",
    "soviet_chicken",
    "soviet_sardines",
    "soviet_solyanka",
    "soviet_borscht",
    "camembert-cheese",
    "champignon-cheese",
    "karwendel-cheese",
    "wine",
    "schokakola",
    "coffee",
    "schnaps",
    "kvass",
    "canned_peas",
    "canned_carrots",
    "sauerkraut",
];

export const list_household_items = ["blue_coffee_cup", "coffee_tin", "coffee_grinder", "pickle_jar"];

// ------------------------------------------------------------------------------
export function fill_container(world: any, container: any, fill_name: any): void {
    // fill container with an object (liquid)
    // CONTAINER - should be empty
    // FILL_NAME - name of object (liquid) to fill the container with

    const fill = spawn_object(world, [0, 0], fill_name, false);
    fill.volume = container.volume;
    // need something more clever here.. maybe a density value per object
    fill.weight = container.volume;
    container.ai.inventory.push(fill);
}

// ------------------------------------------------------------------------------
export function get_random_from_list(world: any, world_coords: any, OBJECT_LIST: any, spawn: boolean): any {
    // returns a random object from a list
    // OBJECT_LIST : a list of strings that correspond to an object_Type for the
    // spawn_object function
    const index = random.randint(0, OBJECT_LIST.length - 1);
    return spawn_object(world, world_coords, OBJECT_LIST[index], spawn);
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
