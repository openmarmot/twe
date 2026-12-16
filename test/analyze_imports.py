"""Dependency order for the TypeScript port.

Reads every code/**/*.py import (AST, plus world_builder's runtime
importlib walk of engine/object_defs). Prints a markdown table, leaves
first. graphics_2d_pygame and twe are pushed as late as the graph allows.

A cycle through engine.world_builder is real: AI modules and object
definitions import world_builder while it imports them. The table keeps
that cycle as one block. Inside the block, edges that point back at
world_builder are ignored so the list is a usable port order: helpers,
then the AI classes world_builder constructs, then world_builder, then
the object definitions.

Status values are maintained by hand in PORTED / PARTIAL below.
Regenerate the table with: python3 test/analyze_imports.py
"""

import ast
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CODE = ROOT / "code"

PORTED = {
    "ai/ai_animated_sprite.py": "ported",
    "ai/ai_bank.py": "ported",
    "ai/ai_battery.py": "ported",
    "ai/ai_building.py": "ported",
    "ai/ai_coffee_grinder.py": "ported",
    "ai/ai_consumable.py": "ported",
    "ai/ai_container.py": "ported",
    "ai/ai_dani.py": "ported",
    "ai/ai_engine.py": "ported",
    "ai/ai_gun.py": "ported",
    "ai/ai_gun_multi.py": "ported",
    "ai/ai_hit_marker.py": "ported",
    "ai/ai_human_command.py": "ported",
    "ai/ai_human_radio_operator.py": "ported",
    "ai/ai_human_squad_leader.py": "ported",
    "ai/ai_human_trader.py": "ported",
    "ai/ai_human_vehicle_commander.py": "ported",
    "ai/ai_human_vehicle_crew_action.py": "ported",
    "ai/ai_human_vehicle_driver.py": "ported",
    "ai/ai_human_vehicle_gunner.py": "ported",
    "ai/ai_magazine.py": "ported",
    "ai/ai_map_pointer.py": "ported",
    "ai/ai_medical.py": "ported",
    "ai/ai_none.py": "ported",
    "ai/ai_optic.py": "ported",
    "ai/ai_projectile.py": "ported",
    "ai/ai_radio.py": "ported",
    "ai/ai_rotor.py": "ported",
    "ai/ai_squad.py": "ported",
    "ai/ai_throwable.py": "ported",
    "ai/ai_turret.py": "ported",
    "ai/ai_wearable.py": "ported",
    "ai/ai_wheel.py": "ported",
    "engine/battlegroup_generator.py": "ported",
    "engine/fire_mission.py": "ported",
    "engine/global_finance.py": "ported",
    "engine/hit_data.py": "ported",
    "engine/log.py": "ported",
    "engine/map_object.py": "ported",
    "engine/map_square.py": "ported",
    "engine/math_2d.py": "ported",
    "engine/name_gen.py": "ported",
    "engine/object_defs/batteries/battery_feldfunk_2v.py": "ported",
    "engine/object_defs/batteries/battery_vehicle_24v.py": "ported",
    "engine/object_defs/batteries/battery_vehicle_6v.py": "ported",
    "engine/object_defs/buildings/hangar.py": "ported",
    "engine/object_defs/buildings/square_building.py": "ported",
    "engine/object_defs/buildings/warehouse.py": "ported",
    "engine/object_defs/components/bicycle_pedals.py": "ported",
    "engine/object_defs/components/coffee_grinder.py": "ported",
    "engine/object_defs/components/diesel.py": "ported",
    "engine/object_defs/components/gas_80_octane.py": "ported",
    "engine/object_defs/components/projectile.py": "ported",
    "engine/object_defs/components/vehicle_fuel_tank.py": "ported",
    "engine/object_defs/components/water.py": "ported",
    "engine/object_defs/consumables/adler_cheese.py": "ported",
    "engine/object_defs/consumables/bandage.py": "ported",
    "engine/object_defs/consumables/beer.py": "ported",
    "engine/object_defs/consumables/camembert_cheese.py": "ported",
    "engine/object_defs/consumables/canned_carrots.py": "ported",
    "engine/object_defs/consumables/canned_peas.py": "ported",
    "engine/object_defs/consumables/champignon_cheese.py": "ported",
    "engine/object_defs/consumables/coffee.py": "ported",
    "engine/object_defs/consumables/cucumber.py": "ported",
    "engine/object_defs/consumables/german_chicken.py": "ported",
    "engine/object_defs/consumables/german_erbsensuppe.py": "ported",
    "engine/object_defs/consumables/german_field_rations.py": "ported",
    "engine/object_defs/consumables/german_gulaschsuppe.py": "ported",
    "engine/object_defs/consumables/german_herrings.py": "ported",
    "engine/object_defs/consumables/german_linsen.py": "ported",
    "engine/object_defs/consumables/german_officer_first_aid_kit.py": "ported",
    "engine/object_defs/consumables/german_rinderbraten.py": "ported",
    "engine/object_defs/consumables/german_sardinen.py": "ported",
    "engine/object_defs/consumables/german_schmalzfleisch.py": "ported",
    "engine/object_defs/consumables/german_tomatencremesuppe.py": "ported",
    "engine/object_defs/consumables/german_white_beans.py": "ported",
    "engine/object_defs/consumables/green_apple.py": "ported",
    "engine/object_defs/consumables/karwendel_cheese.py": "ported",
    "engine/object_defs/consumables/kvass.py": "ported",
    "engine/object_defs/consumables/pickle.py": "ported",
    "engine/object_defs/consumables/potato.py": "ported",
    "engine/object_defs/consumables/sauerkraut.py": "ported",
    "engine/object_defs/consumables/schnaps.py": "ported",
    "engine/object_defs/consumables/schokakola.py": "ported",
    "engine/object_defs/consumables/soviet_beef_stew.py": "ported",
    "engine/object_defs/consumables/soviet_borscht.py": "ported",
    "engine/object_defs/consumables/soviet_chicken.py": "ported",
    "engine/object_defs/consumables/soviet_corned_beef.py": "ported",
    "engine/object_defs/consumables/soviet_field_rations.py": "ported",
    "engine/object_defs/consumables/soviet_herrings.py": "ported",
    "engine/object_defs/consumables/soviet_sardines.py": "ported",
    "engine/object_defs/consumables/soviet_solyanka.py": "ported",
    "engine/object_defs/consumables/soviet_white_beans.py": "ported",
    "engine/object_defs/consumables/spam.py": "ported",
    "engine/object_defs/consumables/turnip.py": "ported",
    "engine/object_defs/consumables/vodka.py": "ported",
    "engine/object_defs/consumables/wine.py": "ported",
    "engine/object_defs/containers/55_gallon_drum.py": "ported",
    "engine/object_defs/containers/barrel.py": "ported",
    "engine/object_defs/containers/blue_coffee_cup.py": "ported",
    "engine/object_defs/containers/coffee_tin.py": "ported",
    "engine/object_defs/containers/crate.py": "ported",
    "engine/object_defs/containers/crate_mp40.py": "ported",
    "engine/object_defs/containers/crate_random_consumables.py": "ported",
    "engine/object_defs/containers/cupboard.py": "ported",
    "engine/object_defs/containers/german_drop_canister.py": "ported",
    "engine/object_defs/containers/german_fuel_can.py": "ported",
    "engine/object_defs/containers/german_mg_ammo_can.py": "ported",
    "engine/object_defs/containers/jar.py": "ported",
    "engine/object_defs/containers/pickle_jar.py": "ported",
    "engine/object_defs/containers/small_crate.py": "ported",
    "engine/object_defs/effects/blood_splatter.py": "ported",
    "engine/object_defs/effects/brass.py": "ported",
    "engine/object_defs/effects/dirt.py": "ported",
    "engine/object_defs/effects/hit_marker.py": "ported",
    "engine/object_defs/effects/small_blood.py": "ported",
    "engine/object_defs/effects/small_explosion.py": "ported",
    "engine/object_defs/effects/small_fire.py": "ported",
    "engine/object_defs/effects/small_flash.py": "ported",
    "engine/object_defs/effects/small_smoke.py": "ported",
    "engine/object_defs/effects/spark.py": "ported",
    "engine/object_defs/effects/steel_case.py": "ported",
    "engine/object_defs/effects/tank_tracks.py": "ported",
    "engine/object_defs/human_wearable/helmet_ssh40.py": "ported",
    "engine/object_defs/human_wearable/helmet_stahlhelm.py": "ported",
    "engine/object_defs/human_wearable/sn_42_body_armor.py": "ported",
    "engine/object_defs/optics/optic_azp_37.py": "ported",
    "engine/object_defs/optics/optic_iron_sights.py": "ported",
    "engine/object_defs/optics/optic_kfz_2.py": "ported",
    "engine/object_defs/optics/optic_rbl_f16.py": "ported",
    "engine/object_defs/optics/optic_sfl_zf_1.py": "ported",
    "engine/object_defs/optics/optic_sfl_zf_1a.py": "ported",
    "engine/object_defs/optics/optic_tmfd_7.py": "ported",
    "engine/object_defs/optics/optic_tsh_16.py": "ported",
    "engine/object_defs/optics/optic_tsh_17.py": "ported",
    "engine/object_defs/optics/optic_tzf_5b.py": "ported",
    "engine/object_defs/optics/optic_tzf_5f.py": "ported",
    "engine/object_defs/optics/optic_tzf_6.py": "ported",
    "engine/object_defs/optics/optic_zf_38.py": "ported",
    "engine/object_defs/radio/feldfunk_battery_charger.py": "ported",
    "engine/object_defs/radio/radio_feldfu_b.py": "ported",
    "engine/object_defs/terrain/bomb_sc250.py": "ported",
    "engine/object_defs/terrain/brown_chair.py": "ported",
    "engine/object_defs/terrain/coffee_beans.py": "ported",
    "engine/object_defs/terrain/concrete_square.py": "ported",
    "engine/object_defs/terrain/dani.py": "ported",
    "engine/object_defs/terrain/german_field_shovel.py": "ported",
    "engine/object_defs/terrain/german_folding_shovel.py": "ported",
    "engine/object_defs/terrain/grid_50_foot.py": "ported",
    "engine/object_defs/terrain/ground_coffee.py": "ported",
    "engine/object_defs/terrain/ground_cover.py": "ported",
    "engine/object_defs/terrain/pinus_sylvestris.py": "ported",
    "engine/object_defs/terrain/road_300.py": "ported",
    "engine/object_defs/terrain/terrain_green.py": "ported",
    "engine/object_defs/terrain/terrain_mottled_transparent.py": "ported",
    "engine/object_defs/terrain/wood_log.py": "ported",
    "engine/object_defs/terrain/wood_quarter.py": "ported",
    "engine/object_defs/vehicle_engines/bramo_323_engine.py": "ported",
    "engine/object_defs/vehicle_engines/chrysler_flathead_straight_6_engine.py": "ported",
    "engine/object_defs/vehicle_engines/deutz_diesel_65hp_engine.py": "ported",
    "engine/object_defs/vehicle_engines/gaz_11_engine.py": "ported",
    "engine/object_defs/vehicle_engines/gaz_202_engine.py": "ported",
    "engine/object_defs/vehicle_engines/gaz_mm_engine.py": "ported",
    "engine/object_defs/vehicle_engines/horch_38_v8_engine.py": "ported",
    "engine/object_defs/vehicle_engines/jumo_211.py": "ported",
    "engine/object_defs/vehicle_engines/kharkiv_v2_34_engine.py": "ported",
    "engine/object_defs/vehicle_engines/kharkiv_v2_is_engine.py": "ported",
    "engine/object_defs/vehicle_engines/maybach_hl120_trm_engine.py": "ported",
    "engine/object_defs/vehicle_engines/maybach_hl230_p45_engine.py": "ported",
    "engine/object_defs/vehicle_engines/maybach_hl42_engine.py": "ported",
    "engine/object_defs/vehicle_engines/praga_ac_engine.py": "ported",
    "engine/object_defs/vehicle_engines/tatra_103_engine.py": "ported",
    "engine/object_defs/vehicle_engines/volkswagen_type_82_engine.py": "ported",
    "engine/object_defs/vehicle_engines/zis_5_engine.py": "ported",
    "engine/object_defs/weapons/guns/100mm_d_10.py": "ported",
    "engine/object_defs/weapons/guns/122mm_d_25t.py": "ported",
    "engine/object_defs/weapons/guns/1911.py": "ported",
    "engine/object_defs/weapons/guns/2cm_kwk38_l55.py": "ported",
    "engine/object_defs/weapons/guns/37mm_m1939_k61.py": "ported",
    "engine/object_defs/weapons/guns/45mm_19k.py": "ported",
    "engine/object_defs/weapons/guns/5cm_kwk39_l60.py": "ported",
    "engine/object_defs/weapons/guns/75mm_kwk37_l24.py": "ported",
    "engine/object_defs/weapons/guns/75mm_kwk40_l43.py": "ported",
    "engine/object_defs/weapons/guns/75mm_kwk40_l48.py": "ported",
    "engine/object_defs/weapons/guns/75mm_leig18.py": "ported",
    "engine/object_defs/weapons/guns/75mm_pak40.py": "ported",
    "engine/object_defs/weapons/guns/76mm_m1940_f34.py": "ported",
    "engine/object_defs/weapons/guns/7_5cm_pak39_L48.py": "ported",
    "engine/object_defs/weapons/guns/82mm_bm37.py": "ported",
    "engine/object_defs/weapons/guns/85mm_d_5s.py": "ported",
    "engine/object_defs/weapons/guns/85mm_zis_s_53.py": "ported",
    "engine/object_defs/weapons/guns/8_8cm_kwk36_l56.py": "ported",
    "engine/object_defs/weapons/guns/8_8cm_pak43_l71.py": "ported",
    "engine/object_defs/weapons/guns/8cmGrW34.py": "ported",
    "engine/object_defs/weapons/guns/c96.py": "ported",
    "engine/object_defs/weapons/guns/c96_red_9.py": "ported",
    "engine/object_defs/weapons/guns/dp28.py": "ported",
    "engine/object_defs/weapons/guns/dtm.py": "ported",
    "engine/object_defs/weapons/guns/fg42_type1.py": "ported",
    "engine/object_defs/weapons/guns/fg42_type2.py": "ported",
    "engine/object_defs/weapons/guns/g41w.py": "ported",
    "engine/object_defs/weapons/guns/k43.py": "ported",
    "engine/object_defs/weapons/guns/k43_sniper.py": "ported",
    "engine/object_defs/weapons/guns/kampfpistole.py": "ported",
    "engine/object_defs/weapons/guns/kar98k.py": "ported",
    "engine/object_defs/weapons/guns/kar98k_schiessbecher.py": "ported",
    "engine/object_defs/weapons/guns/kar98k_sniper.py": "ported",
    "engine/object_defs/weapons/guns/kar98k_zf41.py": "ported",
    "engine/object_defs/weapons/guns/luger_p08.py": "ported",
    "engine/object_defs/weapons/guns/mg15.py": "ported",
    "engine/object_defs/weapons/guns/mg151_15.py": "ported",
    "engine/object_defs/weapons/guns/mg151_20.py": "ported",
    "engine/object_defs/weapons/guns/mg151_drilling.py": "ported",
    "engine/object_defs/weapons/guns/mg26t.py": "ported",
    "engine/object_defs/weapons/guns/mg34.py": "ported",
    "engine/object_defs/weapons/guns/mg42.py": "ported",
    "engine/object_defs/weapons/guns/mosin_nagant.py": "ported",
    "engine/object_defs/weapons/guns/mosin_nagant_sniper.py": "ported",
    "engine/object_defs/weapons/guns/mp3008.py": "ported",
    "engine/object_defs/weapons/guns/mp35.py": "ported",
    "engine/object_defs/weapons/guns/mp40.py": "ported",
    "engine/object_defs/weapons/guns/nagant_m1895.py": "ported",
    "engine/object_defs/weapons/guns/nahverteidigungswaffe.py": "ported",
    "engine/object_defs/weapons/guns/ppk.py": "ported",
    "engine/object_defs/weapons/guns/pps43.py": "ported",
    "engine/object_defs/weapons/guns/ppsh41.py": "ported",
    "engine/object_defs/weapons/guns/ptrs_41.py": "ported",
    "engine/object_defs/weapons/guns/stg44.py": "ported",
    "engine/object_defs/weapons/guns/stg44_zf4.py": "ported",
    "engine/object_defs/weapons/guns/svt40.py": "ported",
    "engine/object_defs/weapons/guns/svt40_sniper.py": "ported",
    "engine/object_defs/weapons/guns/tt33.py": "ported",
    "engine/object_defs/weapons/guns/vg1_5.py": "ported",
    "engine/object_defs/weapons/guns/walther_p38.py": "ported",
    "engine/object_defs/weapons/magazines/100mm_d_10_magazine.py": "ported",
    "engine/object_defs/weapons/magazines/122mm_d_25t_magazine.py": "ported",
    "engine/object_defs/weapons/magazines/1911_magazine.py": "ported",
    "engine/object_defs/weapons/magazines/2cm_kwk38_l55_magazine.py": "ported",
    "engine/object_defs/weapons/magazines/37mm_m1939_k61_magazine.py": "ported",
    "engine/object_defs/weapons/magazines/45mm_19k_magazine.py": "ported",
    "engine/object_defs/weapons/magazines/5cm_kwk39_l60_magazine.py": "ported",
    "engine/object_defs/weapons/magazines/75mm_kwk37_l24_magazine.py": "ported",
    "engine/object_defs/weapons/magazines/75mm_kwk40_l43_magazine.py": "ported",
    "engine/object_defs/weapons/magazines/75mm_kwk40_l48_magazine.py": "ported",
    "engine/object_defs/weapons/magazines/75mm_leig18_magazine.py": "ported",
    "engine/object_defs/weapons/magazines/75mm_pak40_magazine.py": "ported",
    "engine/object_defs/weapons/magazines/76mm_m1940_f34_magazine.py": "ported",
    "engine/object_defs/weapons/magazines/7_5cm_pak39_L48_magazine.py": "ported",
    "engine/object_defs/weapons/magazines/82mm_bm37_magazine.py": "ported",
    "engine/object_defs/weapons/magazines/85mm_zis_s_53_magazine.py": "ported",
    "engine/object_defs/weapons/magazines/8_8cm_kwk36_l56_magazine.py": "ported",
    "engine/object_defs/weapons/magazines/8_8cm_pak43_l71_magazine.py": "ported",
    "engine/object_defs/weapons/magazines/GrW34_magazine.py": "ported",
    "engine/object_defs/weapons/magazines/c96_magazine.py": "ported",
    "engine/object_defs/weapons/magazines/c96_red_9_magazine.py": "ported",
    "engine/object_defs/weapons/magazines/dp28_magazine.py": "ported",
    "engine/object_defs/weapons/magazines/dtm_magazine.py": "ported",
    "engine/object_defs/weapons/magazines/fg42_type1_magazine.py": "ported",
    "engine/object_defs/weapons/magazines/fg42_type2_magazine.py": "ported",
    "engine/object_defs/weapons/magazines/g41w_magazine.py": "ported",
    "engine/object_defs/weapons/magazines/k43_magazine.py": "ported",
    "engine/object_defs/weapons/magazines/kampfpistole_magazine.py": "ported",
    "engine/object_defs/weapons/magazines/kar98k_magazine.py": "ported",
    "engine/object_defs/weapons/magazines/luger_p08_magazine.py": "ported",
    "engine/object_defs/weapons/magazines/mg151_15_belt.py": "ported",
    "engine/object_defs/weapons/magazines/mg151_20_belt.py": "ported",
    "engine/object_defs/weapons/magazines/mg15_drum_magazine.py": "ported",
    "engine/object_defs/weapons/magazines/mg26t_magazine.py": "ported",
    "engine/object_defs/weapons/magazines/mg34_belt.py": "ported",
    "engine/object_defs/weapons/magazines/mg34_drum_magazine.py": "ported",
    "engine/object_defs/weapons/magazines/mosin_magazine.py": "ported",
    "engine/object_defs/weapons/magazines/mp3008_magazine.py": "ported",
    "engine/object_defs/weapons/magazines/mp35_magazine.py": "ported",
    "engine/object_defs/weapons/magazines/mp40_magazine.py": "ported",
    "engine/object_defs/weapons/magazines/nagant_m1895_magazine.py": "ported",
    "engine/object_defs/weapons/magazines/p38_magazine.py": "ported",
    "engine/object_defs/weapons/magazines/panzerfaust_100_magazine.py": "ported",
    "engine/object_defs/weapons/magazines/panzerfaust_60_magazine.py": "ported",
    "engine/object_defs/weapons/magazines/panzerschreck_magazine.py": "ported",
    "engine/object_defs/weapons/magazines/ppk_magazine.py": "ported",
    "engine/object_defs/weapons/magazines/pps43_magazine.py": "ported",
    "engine/object_defs/weapons/magazines/ppsh41_box_magazine.py": "ported",
    "engine/object_defs/weapons/magazines/ppsh41_drum_magazine.py": "ported",
    "engine/object_defs/weapons/magazines/ptrs_41_magazine.py": "ported",
    "engine/object_defs/weapons/magazines/schiessbecher_grenade.py": "ported",
    "engine/object_defs/weapons/magazines/schiessbecher_grenade_heat.py": "ported",
    "engine/object_defs/weapons/magazines/stg44_magazine.py": "ported",
    "engine/object_defs/weapons/magazines/svt40_magazine.py": "ported",
    "engine/object_defs/weapons/magazines/tt33_magazine.py": "ported",
    "engine/object_defs/weapons/throwables/model24.py": "ported",
    "engine/object_defs/weapons/throwables/molotov_cocktail.py": "ported",
    "engine/object_defs/weapons/throwables/panzerfaust_100.py": "ported",
    "engine/object_defs/weapons/throwables/panzerfaust_60.py": "ported",
    "engine/object_defs/weapons/throwables/panzerschreck.py": "ported",
    "engine/object_defs/weapons/throwables/rg_42_grenade.py": "ported",
    "engine/object_defs/weapons/throwables/rpg43.py": "ported",
    "engine/object_registry.py": "ported",
    "engine/penetration_calculator.py": "ported",
    "engine/self_debug_world.py": "ported",
    "engine/tactical_order.py": "ported",
    "engine/vehicle_diagnostics.py": "ported",
    "engine/vehicle_order.py": "ported",
    "engine/vehicle_role.py": "ported",
    "engine/world_area.py": "ported",
    "engine/world_builder.py": "partial",
    "engine/world_grid_manager.py": "ported",
    "engine/world_grid_square.py": "ported",
    "engine/world_object.py": "ported",
    "engine/world_radio.py": "ported",
    "tools/armor_thickness.py": "ported",
}

files = sorted(CODE.rglob("*.py"))


def module_id(path: Path):
    rel = path.relative_to(CODE).with_suffix("")
    parts = list(rel.parts)
    if parts[-1] == "__init__":
        parts = parts[:-1]
    if not parts:
        return None
    # _init_.py is not a package __init__. Keep it as its own file.
    return ".".join(parts)


mod_of = {}
path_of = {}
for path in files:
    mod = module_id(path)
    if mod is None:
        continue
    mod_of[path] = mod
    path_of[mod] = path.relative_to(ROOT).as_posix()


def resolve(name):
    parts = name.split(".")
    for i in range(len(parts), 0, -1):
        cand = ".".join(parts[:i])
        if cand in path_of:
            return cand
    return None


deps = {mod: set() for mod in path_of}
external = {mod: set() for mod in path_of}


class Visitor(ast.NodeVisitor):
    def __init__(self, current):
        self.current = current

    def add(self, name, level=0):
        if not name and not level:
            return
        if level:
            parts = self.current.split(".")
            pkg = parts[:-1]
            if level - 1 > len(pkg):
                return
            prefix = pkg[: len(pkg) - (level - 1)] if level > 1 else pkg
            full = ".".join(prefix + ([name] if name else []))
        else:
            full = name
        found = resolve(full)
        if found and found != self.current:
            deps[self.current].add(found)
        elif found is None and full:
            external[self.current].add(full.split(".")[0])

    def visit_Import(self, node):
        for alias in node.names:
            self.add(alias.name)

    def visit_ImportFrom(self, node):
        if node.level and not node.module:
            for alias in node.names:
                self.add(alias.name, node.level)
        else:
            self.add(node.module or "", node.level)


for path, mod in mod_of.items():
    tree = ast.parse(path.read_text(encoding="utf-8", errors="replace"))
    Visitor(mod).visit(tree)

# world_builder loads every object definition at the end of import.
dynamic = []
for path in (CODE / "engine" / "object_defs").rglob("*.py"):
    if path.name.startswith("_"):
        continue
    mod = mod_of.get(path)
    if mod:
        deps["engine.world_builder"].add(mod)
        dynamic.append(mod)

# Strongly connected components (Tarjan).
index = 0
stack = []
onstack = set()
indices = {}
low = {}
sccs = []


def strong(node):
    global index
    indices[node] = index
    low[node] = index
    index += 1
    stack.append(node)
    onstack.add(node)
    for nxt in deps[node]:
        if nxt not in indices:
            strong(nxt)
            low[node] = min(low[node], low[nxt])
        elif nxt in onstack:
            low[node] = min(low[node], indices[nxt])
    if low[node] == indices[node]:
        comp = []
        while True:
            nxt = stack.pop()
            onstack.remove(nxt)
            comp.append(nxt)
            if nxt == node:
                break
        sccs.append(comp)


for mod in sorted(path_of):
    if mod not in indices:
        strong(mod)

comp_of = {}
for comp in sccs:
    for mod in comp:
        comp_of[mod] = comp

cycle_mods = set()
for comp in sccs:
    if len(comp) > 1:
        cycle_mods.update(comp)

# Component graph. An edge comp_dep -> comp means comp imports comp_dep,
# so comp_dep is emitted first.
comp_id = {}
for i, comp in enumerate(sccs):
    for mod in comp:
        comp_id[mod] = i

comp_deps = defaultdict(set)  # comp -> comps it depends on
comp_children = defaultdict(set)
for mod, items in deps.items():
    for item in items:
        if comp_id[item] != comp_id[mod]:
            comp_deps[comp_id[mod]].add(comp_id[item])
            comp_children[comp_id[item]].add(comp_id[mod])

depth = {}


def get_depth(mod, seen=None):
    if mod in depth:
        return depth[mod]
    if seen is None:
        seen = set()
    if mod in seen:
        return 0
    seen.add(mod)
    outside = [item for item in deps[mod] if item in path_of and item not in cycle_mods]
    if mod in cycle_mods:
        depth[mod] = 1 + (max(get_depth(item, seen) for item in outside) if outside else 0)
    elif not deps[mod]:
        depth[mod] = 0
    else:
        depth[mod] = 1 + max(get_depth(item, seen) for item in deps[mod] if item in path_of)
    seen.remove(mod)
    return depth[mod]


for mod in path_of:
    get_depth(mod)


def comp_late(cid):
    late = 0
    for mod in sccs[cid]:
        if mod == "twe":
            late = max(late, 3)
        elif mod == "engine.graphics_2d_pygame":
            late = max(late, 2)
        elif "pygame" in external[mod]:
            late = max(late, 1)
    return late

def comp_key(cid):
    # Leaves (depth 0) stay ahead of modules that only just became ready.
    # pygame modules, the renderer, and twe.py wait behind everything else
    # that is already unblocked.
    d = max(depth[mod] for mod in sccs[cid])
    first = sorted(path_of[mod] for mod in sccs[cid])[0]
    return (comp_late(cid), d, first)

indeg = {i: len(comp_deps[i]) for i in range(len(sccs))}
ready = sorted([i for i in range(len(sccs)) if indeg[i] == 0], key=comp_key)
comp_order = []
while ready:
    cid = ready.pop(0)
    comp_order.append(cid)
    for child in comp_children[cid]:
        indeg[child] -= 1
        if indeg[child] == 0:
            ready.append(child)
    ready.sort(key=comp_key)

if len(comp_order) != len(sccs):
    raise SystemExit("component graph is still cyclic")


def order_cycle(members):
    """AI and map code, then world_builder, then object_defs.

    Edges back into world_builder are what close the cycle. Ignoring
    them only for this inner list puts callees before world_builder
    and object definitions after it.
    """
    members = set(members)
    head = sorted(mod for mod in members if not mod.startswith("engine.object_defs."))
    inner_deps = {}
    for mod in head:
        inner_deps[mod] = {
            item for item in deps[mod]
            if item in head and item != "engine.world_builder"
        }
    indeg_inner = {mod: len(inner_deps[mod]) for mod in head}
    children = defaultdict(set)
    for mod, items in inner_deps.items():
        for item in items:
            children[item].add(mod)
    ready_inner = sorted([mod for mod in head if indeg_inner[mod] == 0], key=lambda m: path_of[m])
    ordered = []
    while ready_inner:
        mod = ready_inner.pop(0)
        ordered.append(mod)
        for child in children[mod]:
            indeg_inner[child] -= 1
            if indeg_inner[child] == 0:
                ready_inner.append(child)
        ready_inner.sort(key=lambda m: path_of[m])
    if len(ordered) != len(head):
        leftover = [mod for mod in head if mod not in set(ordered)]
        ordered.extend(sorted(leftover, key=lambda m: path_of[m]))
    if "engine.world_builder" in ordered:
        ordered.remove("engine.world_builder")
        ordered.append("engine.world_builder")
    objects = sorted(
        (mod for mod in members if mod.startswith("engine.object_defs.")),
        key=lambda m: path_of[m],
    )
    return ordered + objects


order = []
for cid in comp_order:
    comp = sccs[cid]
    if len(comp) == 1:
        order.append(comp[0])
    else:
        order.extend(order_cycle(comp))

if len(order) != len(path_of) or len(set(order)) != len(path_of):
    raise SystemExit("order lost modules: %d vs %d" % (len(order), len(path_of)))


def status_of(mod):
    rel = path_of[mod][len("code/"):]
    return PORTED.get(rel, "not-started")


def notes_of(mod):
    notes = []
    if "pygame" in external[mod]:
        notes.append("pygame")
    if "sqlite3" in external[mod]:
        notes.append("sqlite3")
    if mod in cycle_mods:
        notes.append("world_builder cycle")
    if mod == "engine.world_builder":
        notes.append("partial: spawn_object, load_magazine, consumable lists, and weapon spawn helpers")
    if mod == "engine._init_":
        notes.append("misnamed file, not a package __init__, imported by nothing")
    if not deps[mod] and mod not in cycle_mods and "pygame" not in external[mod] and "sqlite3" not in external[mod]:
        if status_of(mod) == "not-started":
            notes.append("leaf")
    return ", ".join(notes)


print("| # | status | module | notes |")
print("|---:|---|---|---|")
for i, mod in enumerate(order, 1):
    print("| %d | %s | `%s` | %s |" % (i, status_of(mod), path_of[mod], notes_of(mod)))

print()
print("modules %d" % len(order))
print("cycle %d" % len(cycle_mods))
print("dynamic object defs %d" % len(dynamic))
print("ported %d" % sum(1 for mod in order if status_of(mod) == "ported"))
print("partial %d" % sum(1 for mod in order if status_of(mod) == "partial"))
print("pygame %d" % sum(1 for mod in order if "pygame" in external[mod]))
print("sqlite %d" % sum(1 for mod in order if "sqlite3" in external[mod]))
