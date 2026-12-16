/**
 * repo : https://github.com/openmarmot/twe
 *
 * PARTIAL. This is not a port of world_builder.py.
 *
 * Ported here: spawn_object's registry dispatch, fill_container,
 * get_random_from_list, load_magazine, list_consumables,
 * list_household_items, the weapon/projectile spawn helpers
 * (spawn_flash, spawn_sparks, spawn_heat_jet, spawn_shrapnel,
 * spawn_shrapnel_cloud, spawn_smoke_cloud, spawn_explosion_and_fire),
 * and the static imports for the object definitions ported so far.
 * Squad lists, sqlite squad loading, and gun lists are not in this file.
 * See PORTING_TS.md.
 *
 * The object-def imports are static, so they run while this module is still
 * initializing. That is safe because those modules only call register_object
 * at import time. They call spawn_object later, from create() / grind().
 */

import { copy } from "../ts_compat/copy.js";
import * as random from "../ts_compat/random.js";
import { AICoffeeGrinder } from "../ai/ai_coffee_grinder.js";
import { AIProjectile } from "../ai/ai_projectile.js";
import { AIGun } from "../ai/ai_gun.js";
import { AIGunMulti } from "../ai/ai_gun_multi.js";
import { AIThrowable } from "../ai/ai_throwable.js";
import { AITurret } from "../ai/ai_turret.js";
import { OBJECT_REGISTRY } from "./object_registry.js";
import { WorldObject } from "./world_object.js";
import * as math_2d from "./math_2d.js";
import * as log from "./log.js";
import * as penetration_calculator from "./penetration_calculator.js";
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
import "./object_defs/components/projectile.js";
import "./object_defs/terrain/german_field_shovel.js";
import "./object_defs/terrain/german_folding_shovel.js";
import "./object_defs/weapons/guns/100mm_d_10.js";
import "./object_defs/weapons/guns/122mm_d_25t.js";
import "./object_defs/weapons/guns/1911.js";
import "./object_defs/weapons/guns/2cm_kwk38_l55.js";
import "./object_defs/weapons/guns/37mm_m1939_k61.js";
import "./object_defs/weapons/guns/45mm_19k.js";
import "./object_defs/weapons/guns/5cm_kwk39_l60.js";
import "./object_defs/weapons/guns/75mm_kwk37_l24.js";
import "./object_defs/weapons/guns/75mm_kwk40_l43.js";
import "./object_defs/weapons/guns/75mm_kwk40_l48.js";
import "./object_defs/weapons/guns/75mm_leig18.js";
import "./object_defs/weapons/guns/75mm_pak40.js";
import "./object_defs/weapons/guns/76mm_m1940_f34.js";
import "./object_defs/weapons/guns/7_5cm_pak39_L48.js";
import "./object_defs/weapons/guns/82mm_bm37.js";
import "./object_defs/weapons/guns/85mm_d_5s.js";
import "./object_defs/weapons/guns/85mm_zis_s_53.js";
import "./object_defs/weapons/guns/8_8cm_kwk36_l56.js";
import "./object_defs/weapons/guns/8_8cm_pak43_l71.js";
import "./object_defs/weapons/guns/8cmGrW34.js";
import "./object_defs/weapons/guns/c96.js";
import "./object_defs/weapons/guns/c96_red_9.js";
import "./object_defs/weapons/guns/dp28.js";
import "./object_defs/weapons/guns/dtm.js";
import "./object_defs/weapons/guns/fg42_type1.js";
import "./object_defs/weapons/guns/fg42_type2.js";
import "./object_defs/weapons/guns/g41w.js";
import "./object_defs/weapons/guns/k43.js";
import "./object_defs/weapons/guns/k43_sniper.js";
import "./object_defs/weapons/guns/kampfpistole.js";
import "./object_defs/weapons/guns/kar98k.js";
import "./object_defs/weapons/guns/kar98k_schiessbecher.js";
import "./object_defs/weapons/guns/kar98k_sniper.js";
import "./object_defs/weapons/guns/kar98k_zf41.js";
import "./object_defs/weapons/guns/luger_p08.js";
import "./object_defs/weapons/guns/mg15.js";
import "./object_defs/weapons/guns/mg151_15.js";
import "./object_defs/weapons/guns/mg151_20.js";
import "./object_defs/weapons/guns/mg151_drilling.js";
import "./object_defs/weapons/guns/mg26t.js";
import "./object_defs/weapons/guns/mg34.js";
import "./object_defs/weapons/guns/mg42.js";
import "./object_defs/weapons/guns/mosin_nagant.js";
import "./object_defs/weapons/guns/mosin_nagant_sniper.js";
import "./object_defs/weapons/guns/mp3008.js";
import "./object_defs/weapons/guns/mp35.js";
import "./object_defs/weapons/guns/mp40.js";
import "./object_defs/weapons/guns/nagant_m1895.js";
import "./object_defs/weapons/guns/nahverteidigungswaffe.js";
import "./object_defs/weapons/guns/ppk.js";
import "./object_defs/weapons/guns/pps43.js";
import "./object_defs/weapons/guns/ppsh41.js";
import "./object_defs/weapons/guns/ptrs_41.js";
import "./object_defs/weapons/guns/stg44.js";
import "./object_defs/weapons/guns/stg44_zf4.js";
import "./object_defs/weapons/guns/svt40.js";
import "./object_defs/weapons/guns/svt40_sniper.js";
import "./object_defs/weapons/guns/tt33.js";
import "./object_defs/weapons/guns/vg1_5.js";
import "./object_defs/weapons/guns/walther_p38.js";
import "./object_defs/weapons/magazines/100mm_d_10_magazine.js";
import "./object_defs/weapons/magazines/122mm_d_25t_magazine.js";
import "./object_defs/weapons/magazines/1911_magazine.js";
import "./object_defs/weapons/magazines/2cm_kwk38_l55_magazine.js";
import "./object_defs/weapons/magazines/37mm_m1939_k61_magazine.js";
import "./object_defs/weapons/magazines/45mm_19k_magazine.js";
import "./object_defs/weapons/magazines/5cm_kwk39_l60_magazine.js";
import "./object_defs/weapons/magazines/75mm_kwk37_l24_magazine.js";
import "./object_defs/weapons/magazines/75mm_kwk40_l43_magazine.js";
import "./object_defs/weapons/magazines/75mm_kwk40_l48_magazine.js";
import "./object_defs/weapons/magazines/75mm_leig18_magazine.js";
import "./object_defs/weapons/magazines/75mm_pak40_magazine.js";
import "./object_defs/weapons/magazines/76mm_m1940_f34_magazine.js";
import "./object_defs/weapons/magazines/7_5cm_pak39_L48_magazine.js";
import "./object_defs/weapons/magazines/82mm_bm37_magazine.js";
import "./object_defs/weapons/magazines/85mm_zis_s_53_magazine.js";
import "./object_defs/weapons/magazines/8_8cm_kwk36_l56_magazine.js";
import "./object_defs/weapons/magazines/8_8cm_pak43_l71_magazine.js";
import "./object_defs/weapons/magazines/GrW34_magazine.js";
import "./object_defs/weapons/magazines/c96_magazine.js";
import "./object_defs/weapons/magazines/c96_red_9_magazine.js";
import "./object_defs/weapons/magazines/dp28_magazine.js";
import "./object_defs/weapons/magazines/dtm_magazine.js";
import "./object_defs/weapons/magazines/fg42_type1_magazine.js";
import "./object_defs/weapons/magazines/fg42_type2_magazine.js";
import "./object_defs/weapons/magazines/g41w_magazine.js";
import "./object_defs/weapons/magazines/k43_magazine.js";
import "./object_defs/weapons/magazines/kampfpistole_magazine.js";
import "./object_defs/weapons/magazines/kar98k_magazine.js";
import "./object_defs/weapons/magazines/luger_p08_magazine.js";
import "./object_defs/weapons/magazines/mg151_15_belt.js";
import "./object_defs/weapons/magazines/mg151_20_belt.js";
import "./object_defs/weapons/magazines/mg15_drum_magazine.js";
import "./object_defs/weapons/magazines/mg26t_magazine.js";
import "./object_defs/weapons/magazines/mg34_belt.js";
import "./object_defs/weapons/magazines/mg34_drum_magazine.js";
import "./object_defs/weapons/magazines/mosin_magazine.js";
import "./object_defs/weapons/magazines/mp3008_magazine.js";
import "./object_defs/weapons/magazines/mp35_magazine.js";
import "./object_defs/weapons/magazines/mp40_magazine.js";
import "./object_defs/weapons/magazines/nagant_m1895_magazine.js";
import "./object_defs/weapons/magazines/p38_magazine.js";
import "./object_defs/weapons/magazines/panzerfaust_100_magazine.js";
import "./object_defs/weapons/magazines/panzerfaust_60_magazine.js";
import "./object_defs/weapons/magazines/panzerschreck_magazine.js";
import "./object_defs/weapons/magazines/ppk_magazine.js";
import "./object_defs/weapons/magazines/pps43_magazine.js";
import "./object_defs/weapons/magazines/ppsh41_box_magazine.js";
import "./object_defs/weapons/magazines/ppsh41_drum_magazine.js";
import "./object_defs/weapons/magazines/ptrs_41_magazine.js";
import "./object_defs/weapons/magazines/schiessbecher_grenade.js";
import "./object_defs/weapons/magazines/schiessbecher_grenade_heat.js";
import "./object_defs/weapons/magazines/stg44_magazine.js";
import "./object_defs/weapons/magazines/svt40_magazine.js";
import "./object_defs/weapons/magazines/tt33_magazine.js";
import "./object_defs/weapons/throwables/model24.js";
import "./object_defs/weapons/throwables/molotov_cocktail.js";
import "./object_defs/weapons/throwables/panzerfaust_100.js";
import "./object_defs/weapons/throwables/panzerfaust_60.js";
import "./object_defs/weapons/throwables/panzerschreck.js";
import "./object_defs/weapons/throwables/rg_42_grenade.js";
import "./object_defs/weapons/throwables/rpg43.js";
import { py_round } from "../ts_compat/python_semantics.js";
import { AIContainer } from "../ai/ai_container.js";
import "./object_defs/humans/register_humans.js";

// keeps the AI class imports live. their methods are the other direction.
export function _cycle_ai_coffee_grinder(): any {
    return AICoffeeGrinder;
}

export function _cycle_ai_projectile(): any {
    return AIProjectile;
}

export function _cycle_ai_gun(): any {
    return AIGun;
}

export function _cycle_ai_gun_multi(): any {
    return AIGunMulti;
}

export function _cycle_ai_throwable(): any {
    return AIThrowable;
}

export function _cycle_ai_turret(): any {
    return AITurret;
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

// ------------------------------------------------------------------------------
export function load_magazine(world: any, magazine: any, projectile_type: any = null, tracers: boolean = false): void {
    // loads a magazine with bullets
    // wipe whatever is in there
    magazine.ai.projectiles = [];

    // gives the option to specify the projectile to load
    if (projectile_type === null) {
        projectile_type = magazine.ai.compatible_projectiles[0];
    }

    if (magazine.ai.compatible_projectiles.indexOf(projectile_type) !== -1) {
        let count = magazine.ai.projectiles.length;
        const tracer_interval = 5;
        let projectile_count = 0;
        while (count < magazine.ai.capacity) {
            projectile_count += 1;
            const z = spawn_object(world, [0, 0], "projectile", false);
            z.ai.projectile_type = projectile_type;

            // change to a bigger projectile image. might make a couple more
            if (
                penetration_calculator.projectile_data[projectile_type][
                    "diameter"
                ]
                > 14
            ) {
                z.image_list = ["projectile_mid"];
            }

            if (tracers && projectile_count % tracer_interval === 0) {
                z.image_list = ["tracer_green"];
            }
            magazine.ai.projectiles.push(z);

            count += 1;
        }
    } else {
        log.add_data(
            "Error",
            "world_builder.load_magazine incompatible projectile type: "
            + projectile_type,
            true,
        );
    }

    // set use case. first reset defaults as this function can be called multiple times
    magazine.ai.use_antitank = false;
    magazine.ai.use_antipersonnel = false;
    if (penetration_calculator.projectile_data[projectile_type]["use"] === "at") {
        magazine.ai.use_antitank = true;
    } else if (penetration_calculator.projectile_data[projectile_type]["use"] === "ap") {
        magazine.ai.use_antipersonnel = true;
    } else if (
        penetration_calculator.projectile_data[projectile_type]["use"] === "both"
    ) {
        magazine.ai.use_antipersonnel = true;
        magazine.ai.use_antitank = true;
    } else {
        log.add_data(
            "Error",
            "world_builder.load_magazine unknown use for projectile: "
            + projectile_type,
            true,
        );
    }
}

// ------------------------------------------------------------------------------
export function spawn_explosion_and_fire(world: any, world_coords: any, fire_duration: any, smoke_duration: any): void {
    // spawn explosion and fire effects
    const heading = [0, 0];

    for (let x = 0; x < 10; x++) {
        const coords = [
            world_coords[0] + random.randint(-2, 2),
            world_coords[1] + random.randint(-2, 2),
        ];
        const z = spawn_object(world, coords, "small_smoke", true);
        z.heading = copy(heading);
        z.ai.speed = random.uniform(1, 2);
        z.ai.rotation_speed = random.randint(30, 40);
        z.ai.rotate_time_max = 60;
        z.ai.move_time_max = 3;
        z.ai.alive_time_max = smoke_duration;
    }

    for (let x = 0; x < 1; x++) {
        const coords = [
            world_coords[0] + random.randint(-2, 2),
            world_coords[1] + random.randint(-2, 2),
        ];
        const z = spawn_object(world, coords, "small_fire", true);
        z.heading = copy(heading);
        z.ai.speed = random.uniform(1, 2);
        z.ai.rotation_speed = random.randint(80, 90);
        z.ai.rotate_time_max = 5;
        z.ai.move_time_max = 5;
        z.ai.alive_time_max = fire_duration;
    }

    for (let x = 0; x < 5; x++) {
        const coords = [
            world_coords[0] + random.randint(-2, 2),
            world_coords[1] + random.randint(-2, 2),
        ];
        const z = spawn_object(world, coords, "small_flash", true);
        z.heading = copy(heading);
        z.ai.speed = random.uniform(1, 2);
        z.ai.rotation_speed = random.randint(400, 500);
        z.ai.rotate_time_max = 1.8;
        z.ai.move_time_max = 3;
        z.ai.alive_time_max = random.uniform(0.1, 0.4);
    }

    for (let x = 0; x < 1; x++) {
        const coords = [
            world_coords[0] + random.randint(-2, 2),
            world_coords[1] + random.randint(-2, 2),
        ];
        const z = spawn_object(world, coords, "small_explosion", true);
        z.heading = copy(heading);
        z.ai.speed = random.uniform(1, 2);
        z.ai.rotation_speed = random.randint(400, 500);
        z.ai.rotate_time_max = 1.8;
        z.ai.move_time_max = 3;
        z.ai.alive_time_max = random.uniform(0.09, 0.1);
    }
}

// ------------------------------------------------------------------------------
export function spawn_flash(world: any, world_coords: any, heading: any, amount: number = 2): void {
    // spawn flash cloud

    for (let x = 0; x < amount; x++) {
        const coords = [
            world_coords[0] + random.randint(-2, 2),
            world_coords[1] + random.randint(-2, 2),
        ];
        const z = spawn_object(world, coords, "small_flash", true);
        z.heading = copy(heading);
        z.ai.speed = random.uniform(1, 2);
        z.ai.rotation_speed = random.randint(400, 500);
        z.ai.rotate_time_max = 1.8;
        z.ai.move_time_max = 3;
        z.ai.alive_time_max = random.uniform(0.1, 0.4);
    }
}

// ------------------------------------------------------------------------------
// basically just a different kind of projectile
export function spawn_shrapnel(
    world: any,
    world_coords: any,
    target_coords: any,
    ignore_list: any,
    projectile_type: any,
    min_time: any,
    max_time: any,
    originator: any,
    weapon: any,
): void {
    // ORIGINATOR - the world object (human?) that is ultimately responsible for throwing/shooting the object that created the shrapnel
    // MOUSE_AIM bool as to whether to use mouse aim for calculations
    const z = new WorldObject(world, ["shrapnel"], AIProjectile);
    z.name = "shrapnel";
    z.world_coords = copy(world_coords);
    z.ai.starting_coords = copy(world_coords);
    z.ai.speed = 300.0;
    z.ai.maxTime = random.uniform(min_time, max_time);
    z.is_projectile = true;
    z.render_level = 3;
    z.ai.ignore_list = copy(ignore_list);
    z.ai.projectile_type = projectile_type;
    z.rotation_angle = math_2d.get_rotation(world_coords, target_coords);
    z.heading = math_2d.get_heading_vector(world_coords, target_coords);
    // increase the collision radius to make sure we get hits
    z.collision_radius = 10;
    z.ai.shooter = originator;
    z.ai.weapon = weapon;
    z.wo_start();
}

// ------------------------------------------------------------------------------
export function spawn_shrapnel_cloud(
    world: any, world_coords: any, amount: any, originator: any, weapon: any, fragment_range: any = null
): void {
    // creates a shrapnel starburst pattern. used for grenades
    // ORIGINATOR - the world object (human?) that is ultimately responsible for throwing/shooting the object that created the shrapnel
    // fragment_range - game units a splinter can travel. None keeps the old
    // short cloud (0.1-0.4 s at 300 units/s, about 1-4.5 m) used by shells.
    let ignore_list: any[] = [];
    if (originator !== null && world.friendly_fire_explosive === false) {
        if (originator.is_human) {
            ignore_list = ignore_list.concat(originator.ai.squad.faction_tactical.allied_humans);
        }

    } else if (originator !== null && world.friendly_fire_explosive_squad === false) {
        if (originator.is_human) {
            // just add the squad
            ignore_list = ignore_list.concat(originator.ai.squad.members);
        }
    }

    // splinters move at 300 units/s. flight time is what sets the reach.
    let min_time = 0.1;
    let max_time = 0.4;
    if (fragment_range !== null && fragment_range > 0) {
        max_time = fragment_range / 300.0;
        // some pieces are light and fall short. the far ones make the radius.
        min_time = max_time * 0.4;
    }

    for (let x = 0; x < amount; x++) {
        const target_coords = [
            Number(random.randint(-150, 150)) + world_coords[0],
            Number(random.randint(-150, 150)) + world_coords[1],
        ];
        spawn_shrapnel(
            world,
            world_coords,
            target_coords,
            ignore_list,
            "shrapnel",
            min_time,
            max_time,
            originator,
            weapon,
        );
    }
}

// ------------------------------------------------------------------------------
export function spawn_smoke_cloud(world: any, world_coords: any, heading: any, amount: number = 30): void {
    // spawn smoke cloud
    // ORIGINATOR - the world object (human?) that is ultimately responsible for throwing/shooting the object that created the shrapnel

    for (let x = 0; x < amount; x++) {
        const coords = [
            world_coords[0] + random.randint(-2, 2),
            world_coords[1] + random.randint(-2, 2),
        ];
        const z = spawn_object(world, coords, "small_smoke", true);
        z.heading = copy(heading);
        z.ai.speed = random.uniform(5, 7);
        z.ai.rotation_speed = random.randint(400, 500);
        z.ai.rotate_time_max = 1.8;
        z.ai.move_time_max = 3;
        z.ai.alive_time_max = random.uniform(2.5, 3);
    }
}

// ------------------------------------------------------------------------------
export function spawn_sparks(world: any, world_coords: any, amount: number = 30): void {
    // spawn spark
    // ORIGINATOR - the world object (human?) that is ultimately responsible for throwing/shooting the object that created the shrapnel

    for (let x = 0; x < amount; x++) {
        const coords = [
            world_coords[0] + random.randint(-2, 2),
            world_coords[1] + random.randint(-2, 2),
        ];
        const z = spawn_object(world, coords, "spark", true);
        z.heading = math_2d.get_heading_from_rotation(z.rotation_angle);
        z.ai.speed = random.uniform(110, 130);
        z.ai.rotation_speed = 0;
        z.ai.rotate_time_max = 0;
        z.ai.move_time_max = 0.91;
        z.ai.alive_time_max = random.uniform(1.1, 1.3);
    }
}

// ------------------------------------------------------------------------------
export function spawn_heat_jet(
    world: any, world_coords: any, target_coords: any, AMOUNT: any, heat_projectile_type: any, originator: any, weapon: any
): void {
    // creates a cone/line of shrapnel. used for panzerfaust
    // ORIGINATOR - the world object (human?) that is ultimately responsible for throwing/shooting the object that created the shrapnel
    // heat_projectile_type - a heat name from the projectile database that corresponds to the correct heat jet for the weapon
    for (let x = 0; x < AMOUNT; x++) {
        target_coords = [
            Number(random.randint(-5, 5)) + target_coords[0],
            Number(random.randint(-5, 5)) + target_coords[1],
        ];
        spawn_shrapnel(
            world,
            world_coords,
            target_coords,
            [],
            heat_projectile_type,
            0.1,
            0.3,
            originator,
            weapon,
        );
    }
}

// ------------------------------------------------------------------------------
// Human loadouts. Chunk 4B. These are the world_builder helpers the human
// object definitions and ai_human call. Kept in one block so the vehicle
// and menu ports can land around them.

export const list_consumables_common = ["green_apple", "potato", "turnip", "cucumber", "pickle", "german_field_rations", "soviet_field_rations", "german_white_beans", "soviet_white_beans", "german_herrings", "soviet_herrings", "kvass", "canned_peas", "canned_carrots", "sauerkraut"];

export const list_guns_pistols = [
    "1911",
    "ppk",
    "tt33",
    "c96",
    "c96_red_9",
    "walther_p38",
    "luger_p08",
    "nagant_m1895",
];

// ------------------------------------------------------------------------------
export function add_random_pistol_to_inventory(wo: any, world: any): void {
    // adds a random pistol to the inventory

    const pistol_type = random.choice(list_guns_pistols);
    const pistol = spawn_object(world, wo.world_coords, pistol_type, false);
    wo.add_inventory(pistol);
    const magazine_type = pistol.ai.magazine.world_builder_identity;
    for (let _i = 0; _i < 2; _i++) {
        wo.add_inventory(spawn_object(world, wo.world_coords, magazine_type, false));
    }
}

// ------------------------------------------------------------------------------
export function add_standard_loadout(wo: any, world: any, loadout: any): void {
    // adds a standard loadout to the world object
    // loadout - list of strings that correspond to the loadout
    // returns the world object with the loadout added

    if (loadout === "dp28") {
        wo.add_inventory(spawn_object(world, [0, 0], "dp28", false));
        for (let _i = 0; _i < 6; _i++) {
            wo.add_inventory(spawn_object(world, [0, 0], "dp28_magazine", false));
        }
    } else if (loadout === "fg42-type1") {
        wo.add_inventory(spawn_object(world, [0, 0], "fg42-type1", false));
        for (let _i = 0; _i < 6; _i++) {
            wo.add_inventory(spawn_object(world, [0, 0], "fg42_type1_magazine", false));
        }
    } else if (loadout === "fg42-type2") {
        wo.add_inventory(spawn_object(world, [0, 0], "fg42-type2", false));
        for (let _i = 0; _i < 6; _i++) {
            wo.add_inventory(spawn_object(world, [0, 0], "fg42_type2_magazine", false));
        }
    } else if (loadout === "g41w") {
        wo.add_inventory(spawn_object(world, [0, 0], "g41w", false));
        for (let _i = 0; _i < 6; _i++) {
            wo.add_inventory(spawn_object(world, [0, 0], "g41w_magazine", false));
        }
    } else if (loadout === "kar98k") {
        wo.add_inventory(spawn_object(world, [0, 0], "kar98k", false));
        for (let _i = 0; _i < 12; _i++) {
            wo.add_inventory(spawn_object(world, [0, 0], "kar98k_magazine", false));
        }
    } else if (loadout === "kar98k_schiessbecher") {
        wo.add_inventory(spawn_object(world, [0, 0], "kar98k_schiessbecher", false));
        for (let _i = 0; _i < 12; _i++) {
            wo.add_inventory(spawn_object(world, [0, 0], "kar98k_magazine", false));
        }

        // this is likely excessive but it represents squad mates carrying grenades
        for (let _i = 0; _i < 6; _i++) {
            wo.add_inventory(spawn_object(world, [0, 0], "schiessbecher_grenade", false));
        }
        for (let _i = 0; _i < 6; _i++) {
            wo.add_inventory(spawn_object(world, [0, 0], "schiessbecher_grenade_heat", false));
        }
    } else if (loadout === "k43") {
        wo.add_inventory(spawn_object(world, [0, 0], "k43", false));
        for (let _i = 0; _i < 6; _i++) {
            wo.add_inventory(spawn_object(world, [0, 0], "k43_magazine", false));
        }
    } else if (loadout === "mg15") {
        wo.add_inventory(spawn_object(world, [0, 0], "mg15", false));
        for (let _i = 0; _i < 6; _i++) {
            wo.add_inventory(spawn_object(world, [0, 0], "mg15_drum_magazine", false));
        }
    } else if (loadout === "mg34") {
        wo.add_inventory(spawn_object(world, [0, 0], "mg34", false));
        for (let _i = 0; _i < 6; _i++) {
            wo.add_inventory(spawn_object(world, [0, 0], "mg34_drum_magazine", false));
        }
    } else if (loadout === "mg42") {
        wo.add_inventory(spawn_object(world, [0, 0], "mg42", false));
        for (let _i = 0; _i < 6; _i++) {
            wo.add_inventory(spawn_object(world, [0, 0], "mg34_drum_magazine", false));
        }
    } else if (loadout === "mg26t") {
        wo.add_inventory(spawn_object(world, [0, 0], "mg26t", false));
        for (let _i = 0; _i < 8; _i++) {
            wo.add_inventory(spawn_object(world, [0, 0], "mg26t_magazine", false));
        }
    } else if (loadout === "mosin_nagant") {
        wo.add_inventory(spawn_object(world, [0, 0], "mosin_nagant", false));
        for (let _i = 0; _i < 12; _i++) {
            wo.add_inventory(spawn_object(world, [0, 0], "mosin_magazine", false));
        }
    } else if (loadout === "mp40") {
        wo.add_inventory(spawn_object(world, [0, 0], "mp40", false));
        for (let _i = 0; _i < 6; _i++) {
            wo.add_inventory(spawn_object(world, [0, 0], "mp40_magazine", false));
        }
    } else if (loadout === "mp35") {
        wo.add_inventory(spawn_object(world, [0, 0], "mp35", false));
        for (let _i = 0; _i < 6; _i++) {
            wo.add_inventory(spawn_object(world, [0, 0], "mp35_magazine", false));
        }
    } else if (loadout === "panzerschreck") {
        wo.add_inventory(spawn_object(world, [0, 0], "panzerschreck", false));
        for (let _i = 0; _i < 6; _i++) {
            wo.add_inventory(spawn_object(world, [0, 0], "panzerschreck_magazine", false));
        }
    } else if (loadout === "pps43") {
        wo.add_inventory(spawn_object(world, [0, 0], "pps43", false));
        for (let _i = 0; _i < 6; _i++) {
            wo.add_inventory(spawn_object(world, [0, 0], "pps43_magazine", false));
        }
    } else if (loadout === "ppsh41") {
        wo.add_inventory(spawn_object(world, [0, 0], "ppsh41", false));
        for (let _i = 0; _i < 6; _i++) {
            wo.add_inventory(spawn_object(world, [0, 0], "ppsh41_box_magazine", false));
        }
    } else if (loadout === "ptrs_41") {
        wo.add_inventory(spawn_object(world, [0, 0], "ptrs_41", false));
        for (let _i = 0; _i < 6; _i++) {
            wo.add_inventory(spawn_object(world, [0, 0], "ptrs_41_magazine", false));
        }
    } else if (loadout === "standard_german_gear") {
        wo.add_inventory(spawn_object(world, [0, 0], "helmet_stahlhelm", false));
        wo.add_inventory(spawn_object(world, [0, 0], "model24", false));
        wo.add_inventory(spawn_object(world, [0, 0], "bandage", false));
        wo.ai.wallet["German Military Script"] = py_round(random.uniform(0.05, 1.5), 2);
    } else if (loadout === "standard_soviet_gear") {
        wo.add_inventory(spawn_object(world, [0, 0], "helmet_ssh40", false));
        wo.add_inventory(spawn_object(world, [0, 0], "rg_42_grenade", false));
        wo.add_inventory(spawn_object(world, [0, 0], "bandage", false));
        wo.ai.wallet["Soviet Ruble"] = py_round(random.uniform(0.05, 1.5), 2);
    } else if (loadout === "stg44") {
        wo.add_inventory(spawn_object(world, [0, 0], "stg44", false));
        for (let _i = 0; _i < 6; _i++) {
            wo.add_inventory(spawn_object(world, [0, 0], "stg44_magazine", false));
        }
    } else if (loadout === "svt40") {
        wo.add_inventory(spawn_object(world, [0, 0], "svt40", false));
        for (let _i = 0; _i < 6; _i++) {
            wo.add_inventory(spawn_object(world, [0, 0], "svt40_magazine", false));
        }
    } else if (loadout === "kar98k-zf41") {
        wo.add_inventory(spawn_object(world, [0, 0], "kar98k-zf41", false));
        for (let _i = 0; _i < 12; _i++) {
            wo.add_inventory(spawn_object(world, [0, 0], "kar98k_magazine", false));
        }
    } else if (loadout === "mp3008") {
        wo.add_inventory(spawn_object(world, [0, 0], "mp3008", false));
        for (let _i = 0; _i < 4; _i++) {
            wo.add_inventory(spawn_object(world, [0, 0], "mp3008_magazine", false));
        }
    } else if (loadout === "nagant_m1895") {
        wo.add_inventory(spawn_object(world, [0, 0], "nagant_m1895", false));
        for (let _i = 0; _i < 3; _i++) {
            wo.add_inventory(spawn_object(world, [0, 0], "nagant_m1895_magazine", false));
        }
    } else if (loadout === "tt33") {
        wo.add_inventory(spawn_object(world, [0, 0], "tt33", false));
        for (let _i = 0; _i < 2; _i++) {
            wo.add_inventory(spawn_object(world, [0, 0], "tt33_magazine", false));
        }
    } else if (loadout === "vg1_5") {
        wo.add_inventory(spawn_object(world, [0, 0], "vg1_5", false));
        for (let _i = 0; _i < 4; _i++) {
            wo.add_inventory(spawn_object(world, [0, 0], "stg44_magazine", false));
        }
    } else if (loadout === "walther_p38") {
        wo.add_inventory(spawn_object(world, [0, 0], "walther_p38", false));
        for (let _i = 0; _i < 2; _i++) {
            wo.add_inventory(spawn_object(world, [0, 0], "p38_magazine", false));
        }
    } else if (loadout === "luger_p08") {
        wo.add_inventory(spawn_object(world, [0, 0], "luger_p08", false));
        for (let _i = 0; _i < 2; _i++) {
            wo.add_inventory(spawn_object(world, [0, 0], "luger_p08_magazine", false));
        }
    }
}

// ------------------------------------------------------------------------------
export function spawn_container_body(name: any, world_object: any, image_index: any): void {
    // spawns a custom container for a body
    // name
    // world_object - the world_object that is being replaced
    // image_index - index of the image to be used - from the world object
    const z = new WorldObject(
        world_object.world, [world_object.image_list[image_index]], AIContainer
    );
    z.is_container = true;
    z.name = name;
    z.world_coords = copy(world_object.world_coords);
    z.rotation_angle = world_object.rotation_angle;
    z.ai.inventory = world_object.ai.inventory.slice();
    z.world_builder_identity = "body";
    z.volume = world_object.volume;
    z.weight = world_object.weight;
    z.collision_radius = world_object.collision_radius;
    z.is_large_human_pickup = true;
    z.is_body = true;
    // containers normally update to handle leaks - this is no update for performance considerations
    z.no_update = true;
    z.wo_start();
}
