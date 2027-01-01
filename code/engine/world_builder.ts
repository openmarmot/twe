/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes :
 *
 * static module with the following responsibilities
 * - build worlds
 * - load art assets (?)
 * - create world objects (can be called by anything)
 *
 * the idea is this static class holds the standard way for creating objects
 * - anything that creates objects should do it here
 *
 * Object definitions:
 * - Individual object definitions now live in code/engine/object_defs/
 *   (one .ts per world_builder_identity string, organized in subfolders).
 * - They register themselves via register_object from engine.object_registry.
 * - spawn_object() dispatches to the registry.
 *
 * The object-def imports are static, so they run while this module is still
 * initializing. That is safe because those modules only call register_object
 * at import time. They call spawn_object later, from create() / grind().
 * _load_object_definitions() does not walk the filesystem. The static
 * imports above are the load. A second call is a no-op.
 */

import { copy } from "../ts_compat/copy.js";
import * as random from "../ts_compat/random.js";
import { AIProjectile } from "../ai/ai_projectile.js";
import { OBJECT_REGISTRY } from "./object_registry.js";
import { WorldObject } from "./world_object.js";
import * as math_2d from "./math_2d.js";
import * as log from "./log.js";
import * as weather from "./weather.js";
import * as penetration_calculator from "./penetration_calculator.js";
import { he_fragment_pen_scale } from "./world.js";
import "./object_defs/components/coffee_grinder.js";
import "./object_defs/terrain/ground_coffee.js";
import "./object_defs/batteries/battery_feldfunk_2v.js";
import "./object_defs/batteries/battery_vehicle_24v.js";
import "./object_defs/batteries/battery_vehicle_6v.js";
import "./object_defs/buildings/hangar.js";
import "./object_defs/buildings/wooden_cottage.js";
import "./object_defs/buildings/village_house.js";
import "./object_defs/buildings/barn.js";
import "./object_defs/buildings/townhouse_l.js";
import "./object_defs/buildings/village_church.js";
import "./object_defs/buildings/ruined_house.js";
import "./object_defs/buildings/factory_hall.js";
import "./object_defs/buildings/machine_shop.js";
import "./object_defs/buildings/freight_depot.js";
import "./object_defs/buildings/grain_mill.js";
import "./object_defs/buildings/ruined_factory.js";
import "./object_defs/airfield/airfield.js";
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
import "./object_defs/effects/dark_smoke.js";
import "./object_defs/effects/dirt.js";
import "./object_defs/effects/hit_marker.js";
import "./object_defs/effects/light_smoke.js";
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
import "./object_defs/terrain/bomb_fab100.js";
import "./object_defs/terrain/bomb_fab250.js";
import "./object_defs/terrain/bomb_fab500.js";
import "./object_defs/terrain/bomb_sc250.js";
import "./object_defs/terrain/brown_chair.js";
import "./object_defs/terrain/coffee_beans.js";
import "./object_defs/terrain/concrete_square.js";
import "./object_defs/terrain/dani.js";
import "./object_defs/terrain/grid_50_foot.js";
import "./object_defs/terrain/ground_cover.js";
import "./object_defs/terrain/abies_alba.js";
import "./object_defs/terrain/betula_pendula.js";
import "./object_defs/terrain/picea_abies.js";
import "./object_defs/terrain/pinus_sylvestris.js";
import "./object_defs/terrain/pinus_sylvestris_dead.js";
import "./object_defs/terrain/populus_tremula.js";
import "./object_defs/terrain/quercus_robur.js";
import "./object_defs/terrain/quercus_robur_dead.js";
import "./object_defs/terrain/roads.js";
import "./object_defs/terrain/rocket_rs132.js";
import "./object_defs/terrain/rocket_rs82.js";
import "./object_defs/terrain/fields.js";
import "./object_defs/terrain/wooden_fence.js";
import "./object_defs/terrain/haystack.js";
import "./object_defs/terrain/ground_plates.js";
import "./object_defs/terrain/terrain_mottled_transparent.js";
import "./object_defs/terrain/wood_log.js";
import "./object_defs/terrain/wood_quarter.js";
import "./object_defs/vehicle_engines/aec_a190_diesel_engine.js";
import "./object_defs/vehicle_engines/bedford_twin_six_engine.js";
import "./object_defs/vehicle_engines/bramo_323_engine.js";
import "./object_defs/vehicle_engines/bussing_nag_l8v_engine.js";
import "./object_defs/vehicle_engines/cadillac_twin_44t24_engine.js";
import "./object_defs/vehicle_engines/chrysler_a57_engine.js";
import "./object_defs/vehicle_engines/chrysler_flathead_straight_6_engine.js";
import "./object_defs/vehicle_engines/continental_r975_c1_engine.js";
import "./object_defs/vehicle_engines/continental_r975_c4_engine.js";
import "./object_defs/vehicle_engines/daimler_benz_mb517_engine.js";
import "./object_defs/vehicle_engines/deutz_diesel_65hp_engine.js";
import "./object_defs/vehicle_engines/fiat_spa_15t_m41_engine.js";
import "./object_defs/vehicle_engines/fiat_spa_18d_engine.js";
import "./object_defs/vehicle_engines/ford_flathead_v8_engine.js";
import "./object_defs/vehicle_engines/ford_gaa_engine.js";
import "./object_defs/vehicle_engines/humber_i6_engine.js";
import "./object_defs/vehicle_engines/gaz_11_engine.js";
import "./object_defs/vehicle_engines/gaz_202_engine.js";
import "./object_defs/vehicle_engines/gaz_mm_engine.js";
import "./object_defs/vehicle_engines/gm_6046_diesel_engine.js";
import "./object_defs/vehicle_engines/gmc_4_71_diesel_engine.js";
import "./object_defs/vehicle_engines/gmc_6_71_diesel_engine.js";
import "./object_defs/vehicle_engines/hercules_jxd_engine.js";
import "./object_defs/vehicle_engines/horch_38_v8_engine.js";
import "./object_defs/vehicle_engines/jumo_211.js";
import "./object_defs/vehicle_engines/kin_131hp_engine.js";
import "./object_defs/vehicle_engines/kharkiv_v2_34_engine.js";
import "./object_defs/vehicle_engines/kharkiv_v2_is_engine.js";
import "./object_defs/vehicle_engines/klimov_m105pf_engine.js";
import "./object_defs/vehicle_engines/lycoming_o435t_engine.js";
import "./object_defs/vehicle_engines/maybach_hl120_trm_engine.js";
import "./object_defs/vehicle_engines/maybach_hl230_p45_engine.js";
import "./object_defs/vehicle_engines/maybach_hl42_engine.js";
import "./object_defs/vehicle_engines/maybach_hl66p_engine.js";
import "./object_defs/vehicle_engines/manfred_weiss_zv8h4_engine.js";
import "./object_defs/vehicle_engines/mikulin_am38f_engine.js";
import "./object_defs/vehicle_engines/mitsubishi_a6120vde_engine.js";
import "./object_defs/vehicle_engines/mitsubishi_sa12200vd_engine.js";
import "./object_defs/vehicle_engines/opel_blitz_engine.js";
import "./object_defs/vehicle_engines/praga_ac_engine.js";
import "./object_defs/vehicle_engines/praga_epa_engine.js";
import "./object_defs/vehicle_engines/rolls_royce_meteor_engine.js";
import "./object_defs/vehicle_engines/tatra_103_engine.js";
import "./object_defs/vehicle_engines/v2v_diesel_engine.js";
import "./object_defs/vehicle_engines/volkswagen_type_82_engine.js";
import "./object_defs/vehicle_engines/white_160ax_engine.js";
import "./object_defs/vehicle_engines/willys_l134_engine.js";
import "./object_defs/vehicle_engines/zis_5_engine.js";
import "./object_defs/vehicle_engines/zis_121_engine.js";
import "./object_defs/components/projectile.js";
import "./object_defs/terrain/german_field_shovel.js";
import "./object_defs/terrain/german_folding_shovel.js";
import "./object_defs/weapons/guns/100mm_d_10.js";
import "./object_defs/weapons/guns/122mm_d_25t.js";
import "./object_defs/weapons/guns/122mm_m30s.js";
import "./object_defs/weapons/guns/127mm_berezin_ub.js";
import "./object_defs/weapons/guns/128mm_pak44_l55.js";
import "./object_defs/weapons/guns/132mm_bm13n.js";
import "./object_defs/weapons/guns/150mm_sig33.js";
import "./object_defs/weapons/guns/150mm_stuh43.js";
import "./object_defs/weapons/guns/152mm_ml20.js";
import "./object_defs/weapons/guns/152mm_ml20s.js";
import "./object_defs/weapons/guns/155mm_m1918m1.js";
import "./object_defs/weapons/guns/1911.js";
import "./object_defs/weapons/guns/20mm_breda_m35.js";
import "./object_defs/weapons/guns/23mm_vya23.js";
import "./object_defs/weapons/guns/23mm_vya23_twin.js";
import "./object_defs/weapons/guns/2cm_flak38.js";
import "./object_defs/weapons/guns/2cm_kwk38_l55.js";
import "./object_defs/weapons/guns/30mm_mk103.js";
import "./object_defs/weapons/guns/30mm_mk103_twin.js";
import "./object_defs/weapons/guns/37mm_flak43.js";
import "./object_defs/weapons/guns/37mm_flak43_zwilling.js";
import "./object_defs/weapons/guns/37mm_flakzwilling43.js";
import "./object_defs/weapons/guns/37mm_m1939_k61.js";
import "./object_defs/weapons/guns/37mm_m3.js";
import "./object_defs/weapons/guns/37mm_m6.js";
import "./object_defs/weapons/guns/37mm_pak36.js";
import "./object_defs/weapons/guns/37mm_type94.js";
import "./object_defs/weapons/guns/380mm_rw61.js";
import "./object_defs/weapons/guns/40mm_2pdr.js";
import "./object_defs/weapons/guns/40mm_37_42m.js";
import "./object_defs/weapons/guns/40mm_bofors_m1.js";
import "./object_defs/weapons/guns/45mm_19k.js";
import "./object_defs/weapons/guns/47mm_type1.js";
import "./object_defs/weapons/guns/57mm_6pdr.js";
import "./object_defs/weapons/guns/57mm_type97.js";
import "./object_defs/weapons/guns/5cm_kwk39_l60.js";
import "./object_defs/weapons/guns/75mm_kwk37_l24.js";
import "./object_defs/weapons/guns/75mm_kwk40_l43.js";
import "./object_defs/weapons/guns/75mm_kwk40_l48.js";
import "./object_defs/weapons/guns/75mm_kwk42_l70.js";
import "./object_defs/weapons/guns/75mm_leig18.js";
import "./object_defs/weapons/guns/75mm_41m.js";
import "./object_defs/weapons/guns/75mm_m1897a4.js";
import "./object_defs/weapons/guns/75mm_m2_howitzer.js";
import "./object_defs/weapons/guns/75mm_m3.js";
import "./object_defs/weapons/guns/75mm_m6.js";
import "./object_defs/weapons/guns/75mm_oqf_mkv.js";
import "./object_defs/weapons/guns/75mm_pak40.js";
import "./object_defs/weapons/guns/75mm_type90.js";
import "./object_defs/weapons/guns/762mm_shkas.js";
import "./object_defs/weapons/guns/762mm_shkas_twin.js";
import "./object_defs/weapons/guns/76mm_17pdr.js";
import "./object_defs/weapons/guns/76mm_m1940_f34.js";
import "./object_defs/weapons/guns/76mm_m1a2.js";
import "./object_defs/weapons/guns/76mm_m7.js";
import "./object_defs/weapons/guns/77mm_hv.js";
import "./object_defs/weapons/guns/7_5cm_pak39_L48.js";
import "./object_defs/weapons/guns/82mm_bm37.js";
import "./object_defs/weapons/guns/85mm_d_5s.js";
import "./object_defs/weapons/guns/85mm_zis_s_53.js";
import "./object_defs/weapons/guns/88mm_25pdr.js";
import "./object_defs/weapons/guns/8_8cm_flak18.js";
import "./object_defs/weapons/guns/8_8cm_kwk36_l56.js";
import "./object_defs/weapons/guns/8_8cm_pak43_l71.js";
import "./object_defs/weapons/guns/8cmGrW34.js";
import "./object_defs/weapons/guns/90mm_90_53.js";
import "./object_defs/weapons/guns/90mm_m3.js";
import "./object_defs/weapons/guns/105mm_40_43m.js";
import "./object_defs/weapons/guns/203mm_m1.js";
import "./object_defs/weapons/guns/besa_792mm.js";
import "./object_defs/weapons/guns/breda_38_8mm.js";
import "./object_defs/weapons/guns/bren_303.js";
import "./object_defs/weapons/guns/c96.js";
import "./object_defs/weapons/guns/c96_red_9.js";
import "./object_defs/weapons/guns/dp28.js";
import "./object_defs/weapons/guns/dtm.js";
import "./object_defs/weapons/guns/fg42_type1.js";
import "./object_defs/weapons/guns/fg42_type2.js";
import "./object_defs/weapons/guns/g41w.js";
import "./object_defs/weapons/guns/gebauer_34_40am.js";
import "./object_defs/weapons/guns/k43.js";
import "./object_defs/weapons/guns/k43_sniper.js";
import "./object_defs/weapons/guns/kampfpistole.js";
import "./object_defs/weapons/guns/kar98k.js";
import "./object_defs/weapons/guns/kar98k_schiessbecher.js";
import "./object_defs/weapons/guns/kar98k_sniper.js";
import "./object_defs/weapons/guns/kar98k_zf41.js";
import "./object_defs/weapons/guns/luger_p08.js";
import "./object_defs/weapons/guns/m1919a4.js";
import "./object_defs/weapons/guns/m2_browning.js";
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
import "./object_defs/weapons/guns/type97_77mm_mg.js";
import "./object_defs/weapons/guns/vg1_5.js";
import "./object_defs/weapons/guns/walther_p38.js";
import "./object_defs/weapons/magazines/100mm_d_10_magazine.js";
import "./object_defs/weapons/magazines/105mm_40_43m_magazine.js";
import "./object_defs/weapons/magazines/122mm_d_25t_magazine.js";
import "./object_defs/weapons/magazines/122mm_m30s_magazine.js";
import "./object_defs/weapons/magazines/127mm_berezin_ub_belt.js";
import "./object_defs/weapons/magazines/127mm_berezin_ubt_belt.js";
import "./object_defs/weapons/magazines/128mm_pak44_l55_magazine.js";
import "./object_defs/weapons/magazines/132mm_bm13n_magazine.js";
import "./object_defs/weapons/magazines/150mm_sig33_magazine.js";
import "./object_defs/weapons/magazines/150mm_stuh43_magazine.js";
import "./object_defs/weapons/magazines/152mm_ml20_magazine.js";
import "./object_defs/weapons/magazines/152mm_ml20s_magazine.js";
import "./object_defs/weapons/magazines/155mm_m1918m1_magazine.js";
import "./object_defs/weapons/magazines/1911_magazine.js";
import "./object_defs/weapons/magazines/20mm_breda_m35_magazine.js";
import "./object_defs/weapons/magazines/23mm_vya23_belt.js";
import "./object_defs/weapons/magazines/2cm_flak38_magazine.js";
import "./object_defs/weapons/magazines/besa_792mm_belt.js";
import "./object_defs/weapons/magazines/bren_303_magazine.js";
import "./object_defs/weapons/magazines/breda_38_8mm_magazine.js";
import "./object_defs/weapons/magazines/2cm_kwk38_l55_magazine.js";
import "./object_defs/weapons/magazines/30mm_mk103_belt.js";
import "./object_defs/weapons/magazines/37mm_flak43_magazine.js";
import "./object_defs/weapons/magazines/37mm_flakzwilling43_magazine.js";
import "./object_defs/weapons/magazines/37mm_m1939_k61_magazine.js";
import "./object_defs/weapons/magazines/37mm_m3_magazine.js";
import "./object_defs/weapons/magazines/37mm_m6_magazine.js";
import "./object_defs/weapons/magazines/37mm_pak36_magazine.js";
import "./object_defs/weapons/magazines/37mm_type94_magazine.js";
import "./object_defs/weapons/magazines/380mm_rw61_magazine.js";
import "./object_defs/weapons/magazines/40mm_2pdr_magazine.js";
import "./object_defs/weapons/magazines/40mm_37_42m_magazine.js";
import "./object_defs/weapons/magazines/40mm_bofors_m1_magazine.js";
import "./object_defs/weapons/magazines/45mm_19k_magazine.js";
import "./object_defs/weapons/magazines/47mm_type1_magazine.js";
import "./object_defs/weapons/magazines/57mm_6pdr_magazine.js";
import "./object_defs/weapons/magazines/57mm_type97_magazine.js";
import "./object_defs/weapons/magazines/5cm_kwk39_l60_magazine.js";
import "./object_defs/weapons/magazines/75mm_kwk37_l24_magazine.js";
import "./object_defs/weapons/magazines/75mm_kwk40_l43_magazine.js";
import "./object_defs/weapons/magazines/75mm_kwk40_l48_magazine.js";
import "./object_defs/weapons/magazines/75mm_kwk42_l70_magazine.js";
import "./object_defs/weapons/magazines/75mm_leig18_magazine.js";
import "./object_defs/weapons/magazines/75mm_41m_magazine.js";
import "./object_defs/weapons/magazines/75mm_m1897a4_magazine.js";
import "./object_defs/weapons/magazines/75mm_m2_howitzer_magazine.js";
import "./object_defs/weapons/magazines/75mm_m3_magazine.js";
import "./object_defs/weapons/magazines/75mm_m6_magazine.js";
import "./object_defs/weapons/magazines/75mm_oqf_mkv_magazine.js";
import "./object_defs/weapons/magazines/75mm_pak40_magazine.js";
import "./object_defs/weapons/magazines/75mm_type90_magazine.js";
import "./object_defs/weapons/magazines/762mm_shkas_belt.js";
import "./object_defs/weapons/magazines/762mm_shkas_belt_225.js";
import "./object_defs/weapons/magazines/762mm_shkas_belt_450.js";
import "./object_defs/weapons/magazines/76mm_17pdr_magazine.js";
import "./object_defs/weapons/magazines/76mm_m1940_f34_magazine.js";
import "./object_defs/weapons/magazines/76mm_m1a2_magazine.js";
import "./object_defs/weapons/magazines/76mm_m7_magazine.js";
import "./object_defs/weapons/magazines/77mm_hv_magazine.js";
import "./object_defs/weapons/magazines/7_5cm_pak39_L48_magazine.js";
import "./object_defs/weapons/magazines/82mm_bm37_magazine.js";
import "./object_defs/weapons/magazines/85mm_zis_s_53_magazine.js";
import "./object_defs/weapons/magazines/88mm_25pdr_magazine.js";
import "./object_defs/weapons/magazines/8_8cm_flak18_magazine.js";
import "./object_defs/weapons/magazines/8_8cm_kwk36_l56_magazine.js";
import "./object_defs/weapons/magazines/8_8cm_pak43_l71_magazine.js";
import "./object_defs/weapons/magazines/90mm_90_53_magazine.js";
import "./object_defs/weapons/magazines/90mm_m3_magazine.js";
import "./object_defs/weapons/magazines/203mm_m1_magazine.js";
import "./object_defs/weapons/magazines/GrW34_magazine.js";
import "./object_defs/weapons/magazines/c96_magazine.js";
import "./object_defs/weapons/magazines/c96_red_9_magazine.js";
import "./object_defs/weapons/magazines/dp28_magazine.js";
import "./object_defs/weapons/magazines/dtm_magazine.js";
import "./object_defs/weapons/magazines/fg42_type1_magazine.js";
import "./object_defs/weapons/magazines/fg42_type2_magazine.js";
import "./object_defs/weapons/magazines/g41w_magazine.js";
import "./object_defs/weapons/magazines/gebauer_34_40am_belt.js";
import "./object_defs/weapons/magazines/k43_magazine.js";
import "./object_defs/weapons/magazines/kampfpistole_magazine.js";
import "./object_defs/weapons/magazines/kar98k_magazine.js";
import "./object_defs/weapons/magazines/luger_p08_magazine.js";
import "./object_defs/weapons/magazines/m1919a4_belt.js";
import "./object_defs/weapons/magazines/m2_browning_belt.js";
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
import "./object_defs/weapons/magazines/type97_77mm_mg_magazine.js";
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
import "./object_defs/vehicles/register_vehicles.js";

function coords_are_origin(coords: any): boolean {
    // Python: z.world_coords == [0, 0] compares list values, not identity.
    return Array.isArray(coords)
        && coords.length === 2
        && coords[0] === 0
        && coords[1] === 0;
}

// ------ object rarity lists -----------------------------------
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

export function fill_container(world: any, container: any, fill_name: any): void {
    // fill container with an object (liquid)
    // CONTAINER - should be empty
    // FILL_NAME - name of object (liquid) to fill the container with

    const fill = spawn_object(world, [0, 0], fill_name, false);
    fill.volume = container.volume;
    // need something more clever here.. maybe a density value per object
    fill.weight = container.volume;
    container.ai.inventory.push(fill);
    container.ai.inventory_version = (container.ai.inventory_version ?? 0) + 1;
}

export function get_random_from_list(world: any, world_coords: any, OBJECT_LIST: any, spawn: boolean): any {
    // returns a random object from a list
    // OBJECT_LIST : a list of strings that correspond to an object_Type for the
    // spawn_object function
    const index = random.randint(0, OBJECT_LIST.length - 1);
    return spawn_object(world, world_coords, OBJECT_LIST[index], spawn);
}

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
    weather.orient_spawned_weather_object(world, z);
    // set world coords if they weren't already set
    if (coords_are_origin(z.world_coords)) {
        z.world_coords = copy(world_coords);
    }

    // reset render level now that variables are set
    z.reset_render_level();
    if (z.bounding_circles && z.bounding_circles.length > 0) {
        // Pose may still change before the object enters the world.
        // add_object bakes again with the final rotation.
        math_2d.bake_building_wall_circles(z);
    }
    if (spawn) {
        z.wo_start();
    }
    return z;
}

// Squad data and the helpers game_menu / strategic AI call.
// Kept in one block here, beside spawn_object, so later ports can append
// at the end of this file without colliding with it.
// Gun lists live in this file.

import { MapObject } from "./map_object.js";
import { WorldArea } from "./world_area.js";
import { select_scenario_rows, select_squad_rows } from "../data/sqlite_data.js";
import * as battlegroup_generator from "./battlegroup_generator.js";
import * as map_generator from "./map_generator.js";
import { AIMapPointer } from "../ai/ai_map_pointer.js";
import {
    dict_get,
    dict_has,
    py_bool,
    py_int,
    py_try_int,
    py_range,
} from "../ts_compat/python_semantics.js";
import {
    py_catch,
    py_float,
    py_mapping_get,
    py_or,
    py_print,
    py_sort_inplace,
    py_str,
} from "../ts_compat/py_runtime.js";

// squad and scenario tables loaded from game_data.ts
export let squad_data: Record<string, any> = {};
export let scenario_data: any[] = [];

// map object world_coords marker for reinforcement units (main force uses [0, 0]).
// create_squads reads this before positions are reassigned.
export const REINFORCEMENT_MAP_COORDS: number[] = [1, 0];

// identity -> true when the definition is a human or a vehicle.
// squads are built by spawning a base soldier or vehicle, so a skin or a
// loadout (german_kar98k, german_kubelwagen_camo) follows that one spawn.
const troop_identity_cache: Record<string, boolean> = {};

function builder_sets_troop_flag(source: string): boolean {
    return source.indexOf(".is_human = true") !== -1
        || source.indexOf(".is_human=true") !== -1
        || source.indexOf(".is_vehicle = true") !== -1
        || source.indexOf(".is_vehicle=true") !== -1;
}

function root_spawn_identity(source: string): string | null {
    // the object this builder is. inventory spawn_object calls are not it.
    const needle = "z = ";
    let cursor = 0;
    while (cursor < source.length) {
        const at = source.indexOf(needle, cursor);
        if (at === -1) {
            return null;
        }
        let tail = source.slice(at + needle.length);
        while (tail.startsWith(" ") || tail.startsWith("\n") || tail.startsWith("\r") || tail.startsWith("\t")) {
            tail = tail.slice(1);
        }
        const call = tail.indexOf("spawn_object(");
        const prefix = call === -1 ? "" : tail.slice(0, call);
        const prefix_ok = call !== -1 && call < 40 && prefix.indexOf("\n") === -1
            && (prefix === "" || /^[A-Za-z_][\w.]*\.$/.test(prefix));
        if (prefix_ok) {
            const open = call + "spawn_object(".length;
            const close = tail.indexOf(")", open);
            if (close !== -1) {
                const args = tail.slice(open, close);
                const quoted = args.match(/["']([^"']+)["']/);
                if (quoted) {
                    return quoted[1];
                }
            }
        }
        cursor = at + needle.length;
    }
    return null;
}

function resolve_troop_identity(identity: string, seen: Record<string, boolean>): boolean {
    if (Object.prototype.hasOwnProperty.call(troop_identity_cache, identity)) {
        return troop_identity_cache[identity];
    }
    if (seen[identity]) {
        return false;
    }
    seen[identity] = true;
    const builder = OBJECT_REGISTRY[identity];
    if (builder == null) {
        troop_identity_cache[identity] = false;
        return false;
    }
    const source = Function.prototype.toString.call(builder);
    if (builder_sets_troop_flag(source)) {
        troop_identity_cache[identity] = true;
        return true;
    }
    const parent = root_spawn_identity(source);
    if (parent !== null && resolve_troop_identity(parent, seen)) {
        troop_identity_cache[identity] = true;
        return true;
    }
    troop_identity_cache[identity] = false;
    return false;
}

export function is_troop_identity(identity: any): boolean {
    // true for a human or vehicle world_builder_identity. equipment such as
    // german_fuel_can is registered and is not a troop.
    if (typeof identity !== "string" || identity === "") {
        return false;
    }
    return resolve_troop_identity(identity, {});
}

export function is_troop_object(obj: any): boolean {
    // a spawned world object carries is_human / is_vehicle. a map object only
    // has the identity, which is resolved the same way.
    if (obj == null) {
        return false;
    }
    if (obj.is_human === true || obj.is_vehicle === true) {
        return true;
    }
    return is_troop_identity(obj.world_builder_identity);
}

export function is_map_unit(obj: any): boolean {
    // humans and vehicles count as units. a registered object that is neither
    // is equipment and does not. an identity the registry does not know is
    // left as a unit so a faction-prefixed placeholder still counts.
    if (obj == null) {
        return false;
    }
    if (obj.is_human === true || obj.is_vehicle === true) {
        return true;
    }
    const identity = obj.world_builder_identity;
    if (typeof identity !== "string" || identity === "") {
        return false;
    }
    if (!Object.prototype.hasOwnProperty.call(OBJECT_REGISTRY, identity)) {
        return true;
    }
    return is_troop_identity(identity);
}

export function get_squad_map_objects(squad_name: any, world_coords: any = null): any[] {
    // get a list of map objects that make up a squad
    // world_coords - optional spawn marker. default [0, 0] for main force.
    // use REINFORCEMENT_MAP_COORDS for reinforcement units.
    if (world_coords === null) {
        world_coords = [0, 0];
    }

    let members: string[] = [];
    if (dict_has(squad_data, squad_name)) {
        members = [];
        const parts = String(squad_data[squad_name]["members"]).split(",");
        for (let i = 0; i < parts.length; i++) {
            members.push(parts[i].trim());
        }
    } else {
        py_print("squad data", squad_data);
        log.add_data(
            "error",
            "worldbuilder.get_squad_map_objects squad_name "
            + squad_name
            + " not recognized",
            true,
        );
    }

    // convert each member to a map_object
    const map_objects = [];
    const coords = world_coords.slice();
    for (let i = 0; i < members.length; i++) {
        map_objects.push(new MapObject(members[i], "none", coords.slice(), 0, []));
    }

    return map_objects;
}

export function squad_unit_cost(name: any): number {
    // Point cost of one squad. Unknown names cost nothing.

    const info = dict_get(squad_data, name, null);
    if (info === null) {
        return 0;
    }
    try {
        const raw = dict_get(info, "cost", 0);
        return py_int(py_bool(raw) ? raw : 0);
    } catch (err) {
        if (py_catch(err, ["TypeError", "ValueError"])) {
            return 0;
        }
        throw err;
    }
}

export function squad_counts_from_names(names: any): any[] {
    // Collapse a squad name list into first-seen order and counts

    const order: any[] = [];
    const counts: Record<string, number> = {};
    if (names === null) {
        return [order, counts];
    }
    for (let i = 0; i < names.length; i++) {
        let name = names[i];
        if (name === null) {
            continue;
        }
        name = py_str(name).trim();
        if (name === "") {
            continue;
        }
        if (!dict_has(counts, name)) {
            order.push(name);
            counts[name] = 0;
        }
        counts[name] += 1;
    }
    return [order, counts];
}

export function squad_force_cost(order: any, counts: any): number {
    // Point total for a counted squad list

    let total = 0;
    if (order === null || counts === null) {
        return total;
    }
    for (let i = 0; i < order.length; i++) {
        const name = order[i];
        let count: number;
        try {
            count = py_int(py_mapping_get(counts, name, 0));
        } catch (err) {
            if (py_catch(err, ["TypeError", "ValueError"])) {
                continue;
            }
            throw err;
        }
        if (count < 1) {
            continue;
        }
        total += squad_unit_cost(name) * count;
    }
    return total;
}

export function expand_squad_counts(order: any, counts: any): any[] {
    // Expand counted squads into the name list the map loader expects

    const squads: any[] = [];
    if (order === null || counts === null) {
        return squads;
    }
    for (let i = 0; i < order.length; i++) {
        const name = order[i];
        let count: number;
        try {
            count = py_int(py_mapping_get(counts, name, 0));
        } catch (err) {
            if (py_catch(err, ["TypeError", "ValueError"])) {
                continue;
            }
            throw err;
        }
        if (count < 1) {
            continue;
        }
        if (!dict_has(squad_data, name)) {
            log.add_data(
                "error", "expand_squad_counts unknown squad: " + py_str(name), true
            );
            continue;
        }
        for (let n = 0; n < count; n++) {
            squads.push(name);
        }
    }
    return squads;
}

export function custom_scenario_budget_range(points: any, year: any): number[] {
    // German budget and the low and high soviet budgets. No roll.

    let german_budget: number;
    try {
        german_budget = py_int(points);
    } catch (err) {
        if (py_catch(err, ["TypeError", "ValueError"])) {
            german_budget = 0;
        } else {
            throw err;
        }
    }
    if (german_budget < 0) {
        german_budget = 0;
    }
    const range = battlegroup_generator.soviet_advantage_percent_range(year);
    const low = range[0];
    const high = range[1];
    const soviet_low = py_int(german_budget * (100 + low) / 100);
    const soviet_high = py_int(german_budget * (100 + high) / 100);
    return [german_budget, soviet_low, soviet_high];
}

export function custom_scenario_budgets(points: any, year: any = 1944): number[] {
    // German budget and a soviet budget rolled like a quick battle

    const ranged = custom_scenario_budget_range(points, year);
    const german_budget = ranged[0];
    const soviet_budget = battlegroup_generator.roll_soviet_budget(
        german_budget, year
    );
    return [german_budget, soviet_budget];
}

export function custom_scenario_squad_choices(faction: any, year: any): string[] {
    // Base squads a faction can field in this year. Camo skins are left out.

    // the generator rolls a camo skin from the base squad. the editor adds
    // the base name, and a skin already in the rolled list stays as its own row.
    try {
        year = py_int(year);
    } catch (err) {
        if (py_catch(err, ["TypeError", "ValueError"])) {
            year = 1944;
        } else {
            throw err;
        }
    }
    const year_key = "chance_" + py_str(year);
    const names: string[] = [];
    const squad_names = Object.keys(squad_data);
    for (let i = 0; i < squad_names.length; i++) {
        const name = squad_names[i];
        const info = squad_data[name];
        if (dict_get(info, "faction", null) !== faction) {
            continue;
        }
        let chance: number;
        try {
            const raw = dict_get(info, year_key, 0);
            chance = py_int(py_bool(raw) ? raw : 0);
        } catch (err) {
            if (py_catch(err, ["TypeError", "ValueError"])) {
                chance = 0;
            } else {
                throw err;
            }
        }
        if (chance <= 0) {
            continue;
        }
        const base = battlegroup_generator.get_camo_base_name(name);
        if (py_bool(base) && dict_has(squad_data, base)) {
            continue;
        }
        names.push(name);
    }
    py_sort_inplace(names, (squad_name: string) => [
        py_str(dict_get(squad_data[squad_name], "type", "")),
        squad_name,
    ]);
    return names;
}

export function generate_custom_scenario_forces(points: any, year: any): any {
    // Roll a german and soviet squad list the way a quick battle does.
    //
    // No reinforcement roll. The editor that follows is the whole force.

    try {
        year = py_int(year);
    } catch (err) {
        if (py_catch(err, ["TypeError", "ValueError"])) {
            year = 1944;
        } else {
            throw err;
        }
    }
    const budgets = custom_scenario_budgets(points, year);
    const german_budget = budgets[0];
    const soviet_budget = budgets[1];
    const german = battlegroup_generator.create_random_battlegroup(
        "german", german_budget, squad_data, year
    );
    const soviet = battlegroup_generator.create_random_battlegroup(
        "soviet", soviet_budget, squad_data, year
    );
    return {
        "german": german,
        "soviet": soviet,
        "german_budget": german_budget,
        "soviet_budget": soviet_budget,
        "year": year,
    };
}

// share of each side's squads held back to arrive as reinforcements.
// counted in squads, not points, so a tank is as likely as a rifle squad
// of the same count. the old 10% point roll could buy rifles only.
export const QUICK_BATTLE_REINFORCEMENT_FRACTION = 0.1;

export function pull_reinforcements(squad_names: any, fraction: any = QUICK_BATTLE_REINFORCEMENT_FRACTION): any[] {
    // Hold back a random share of a battlegroup as reinforcements.
    //
    // Squads keep their relative order. The held-back squads are a sample of
    // the full list, so the reinforcement mix matches the force.

    if (!py_bool(squad_names)) {
        return [[], []];
    }
    try {
        fraction = py_float(fraction);
    } catch (err) {
        if (py_catch(err, ["TypeError", "ValueError"])) {
            fraction = QUICK_BATTLE_REINFORCEMENT_FRACTION;
        } else {
            throw err;
        }
    }
    if (fraction <= 0) {
        return [squad_names.slice(), []];
    }
    let count = py_int(squad_names.length * fraction + 0.5);
    if (count < 1) {
        return [squad_names.slice(), []];
    }
    // the side that is already on the map keeps at least one squad
    if (count >= squad_names.length) {
        count = squad_names.length - 1;
    }
    if (count < 1) {
        return [squad_names.slice(), []];
    }
    const picked_list = random.sample(py_range(0, squad_names.length), count);
    const picked: Record<string, boolean> = {};
    for (let i = 0; i < picked_list.length; i++) {
        picked[String(picked_list[i])] = true;
    }
    const main = [];
    const reinforcements = [];
    for (let index = 0; index < squad_names.length; index++) {
        const name = squad_names[index];
        if (picked[String(index)]) {
            reinforcements.push(name);
        } else {
            main.push(name);
        }
    }
    return [main, reinforcements];
}

export function split_reinforcements_by_faction(
    squad_names: any, fraction: any = QUICK_BATTLE_REINFORCEMENT_FRACTION
): any[] {
    // Pull reinforcements from each faction's own squads.

    const grouped: Record<string, any[]> = {};
    const order: string[] = [];
    for (let i = 0; i < squad_names.length; i++) {
        const name = squad_names[i];
        const faction = squad_summary_faction(name);
        if (!dict_has(grouped, faction)) {
            grouped[faction] = [];
            order.push(faction);
        }
        grouped[faction].push(name);
    }
    const main = [];
    const reinforcements = [];
    for (let i = 0; i < order.length; i++) {
        const faction = order[i];
        const split = pull_reinforcements(grouped[faction], fraction);
        const faction_main = split[0];
        const faction_rein = split[1];
        for (let j = 0; j < faction_main.length; j++) {
            main.push(faction_main[j]);
        }
        for (let j = 0; j < faction_rein.length; j++) {
            reinforcements.push(faction_rein[j]);
        }
    }
    return [main, reinforcements];
}

export function roll_quick_battle_forces(battle_option: any): any {
    // Roll the quick battle year, map, defender, and squad lists.
    //
    // Does not build the map. The menu shows this roll before the battle
    // starts. --quick-battle and --ai-test skip that screen and load at once.

    // normalize - game menu passes string keys; --ai-test / --quick-battle pass ints
    battle_option = py_str(battle_option);

    const world_area_options = [];
    world_area_options.push(["town", "town", "town"]);
    world_area_options.push(["airport"]);
    const map_areas = random.choice(world_area_options);

    const year = random.choice([1944, 1945]);
    const battle_weather = weather.roll_weather();

    // -- initial troops --
    let squads: any[] = [];
    let reinforcement_squads: any[] = [];
    let points = 0;
    if (battle_option === "1") {
        points = 2500;
    } else if (battle_option === "2") {
        points = 5000;
    } else if (battle_option === "3") {
        points = 10000;
    }

    // testing
    else if (battle_option === "4") {

        for (let n = 0; n < 20; n++) {
            squads.push("Soviet T-70");
            squads.push("Soviet 1944 Rifle");
            squads.push("Soviet 1944 Rifle Motorized");

            squads.push("German Sd.kfz.251/9");
            squads.push("German Sd.kfz.251/2");
            squads.push("German 1944 Rifle");
        }

    // bench mark
    } else if (battle_option === "5") {
        for (let n = 0; n < 100; n++) {
            squads.push("Soviet T34-76 Model 1943");
            squads.push("German Panzer IV Ausf G");
        }
    }

    // reinforcements are a sample of the full selection, not a second
    // purchase. a small extra point roll could only afford rifle squads.
    let soviet_budget = 0;
    if (points > 0) {
        soviet_budget = battlegroup_generator.roll_soviet_budget(
            points, year
        );
        py_print(
            "soviet advantage: " + py_str(soviet_budget - points) + " "
            + "(year " + py_str(year) + ", german " + py_str(points) + ")"
        );
        const german_groups = battlegroup_generator.create_random_battlegroup(
            "german", points, squad_data, year
        );
        const soviet_groups = battlegroup_generator.create_random_battlegroup(
            "soviet", soviet_budget, squad_data, year
        );
        for (let i = 0; i < german_groups.length; i++) {
            squads.push(german_groups[i]);
        }
        for (let i = 0; i < soviet_groups.length; i++) {
            squads.push(soviet_groups[i]);
        }
        const split = split_reinforcements_by_faction(squads);
        squads = split[0];
        reinforcement_squads = split[1];
    } else {
        soviet_budget = 0;
    }

    const defending_faction = random.choice(CAMPAIGN_DEFENDING_FACTIONS);
    return {
        "battle_option": battle_option,
        "year": year,
        "german_budget": points,
        "soviet_budget": soviet_budget,
        "map_areas": map_areas,
        "defending_faction": defending_faction,
        "squads": squads,
        "reinforcement_squads": reinforcement_squads,
        "month": battle_weather.month,
        "temperature_c": battle_weather.temperature_c,
        "wind_direction_deg": battle_weather.wind_direction_deg,
        "wind_speed_kmh": battle_weather.wind_speed_kmh,
    };
}

// print order for the battle squad summary. follows the battlegroup
// buckets (command, infantry, tanks, antitank, support, artillery),
// then anything else alphabetically.
export const quick_battle_summary_type_order = [
    "command",
    "infantry",
    "motorized_infantry",
    "mechanized_infantry",
    "tank",
    "antitank_vehicle",
    "antitank_infantry",
    "towed_antitank",
    "medic",
    "mechanic",
    "sniper",
    "infantry radio",
    "mg",
    "fire_support_vehicle",
    "towed_antiair",
    "recon",
    "utility",
    "air",
    "artillery",
    "civilian",
];
export const quick_battle_summary_type_rank: Record<string, number> = {};
for (let index = 0; index < quick_battle_summary_type_order.length; index++) {
    quick_battle_summary_type_rank[quick_battle_summary_type_order[index]] = index;
}

// factions the pre-battle screen and the terminal summary list, in order.
// anything else with a known faction is appended after these.
export const quick_battle_summary_factions = [
    ["german", "GERMAN"],
    ["soviet", "SOVIET"],
    ["american", "AMERICAN"],
];

export function squad_summary_faction(squad_name: any): string {
    // Faction key for a squad name. Unknown names stay unknown.

    if (dict_has(squad_data, squad_name)) {
        return dict_get(squad_data[squad_name], "faction", "unknown");
    }
    const lower = py_str(squad_name).toLowerCase();
    if (lower.startsWith("german")) {
        return "german";
    }
    if (lower.startsWith("soviet")) {
        return "soviet";
    }
    if (lower.startsWith("american")) {
        return "american";
    }
    return "unknown";
}

export function squad_summary_type(squad_name: any): string {
    // Squad type for the battle summary. Camo names use the base squad.

    let info = dict_get(squad_data, squad_name, null);
    if (info === null) {
        const base = battlegroup_generator.get_camo_base_name(py_str(squad_name));
        if (py_bool(base)) {
            info = dict_get(squad_data, base, null);
        }
    }
    if (info === null) {
        return "unknown";
    }
    const unit_type = dict_get(info, "type", "");
    if (unit_type === null || py_str(unit_type).trim() === "") {
        return "unknown";
    }
    return py_str(unit_type);
}

export function squad_summary_type_sort_key(unit_type: any): any[] {
    // Known types keep the summary order. Anything else sorts after them.

    const rank = dict_get(quick_battle_summary_type_rank, unit_type, null);
    if (rank === null) {
        return [1, unit_type];
    }
    return [0, rank];
}

export function count_squad_names(squad_list: any): Record<string, number> {
    // Count squad names. Missing lists count as empty.

    const counts: Record<string, number> = {};
    if (!py_bool(squad_list)) {
        return counts;
    }
    for (let i = 0; i < squad_list.length; i++) {
        const squad_name = squad_list[i];
        counts[squad_name] = py_mapping_get(counts, squad_name, 0) + 1;
    }
    return counts;
}

export function group_squad_counts(counts: any): any[] {
    // Group counted squads by type, summary order, then count and name.

    const by_type: Record<string, any[]> = {};
    if (!py_bool(counts)) {
        return [];
    }
    const count_names = Object.keys(counts);
    for (let i = 0; i < count_names.length; i++) {
        const name = count_names[i];
        const count = counts[name];
        const unit_type = squad_summary_type(name);
        if (!dict_has(by_type, unit_type)) {
            by_type[unit_type] = [];
        }
        by_type[unit_type].push([name, count]);
    }
    const grouped = [];
    const type_order = py_sort_keys(Object.keys(by_type));
    for (let i = 0; i < type_order.length; i++) {
        const unit_type = type_order[i];
        const rows = by_type[unit_type];
        py_sort_inplace(rows, (row: any) => [-row[1], row[0]]);
        grouped.push([unit_type, rows]);
    }
    return grouped;
}

export function filter_squad_counts(counts: any, faction: any): Record<string, number> {
    // Keep the squads that belong to one faction.

    if (!py_bool(counts)) {
        return {};
    }
    const kept: Record<string, number> = {};
    const names = Object.keys(counts);
    for (let i = 0; i < names.length; i++) {
        const name = names[i];
        if (squad_summary_faction(name) === faction) {
            kept[name] = counts[name];
        }
    }
    return kept;
}

export function print_quick_battle_squad_summary(
    year: any, squads: any, reinforcement_squads: any, title: any = "QUICK BATTLE SUMMARY"
): void {
    // print a clean terminal summary of battle forces by faction and type

    function print_force_block(label: any, counts: any): void {
        if (!py_bool(counts)) {
            return;
        }
        let total = 0;
        const count_names = Object.keys(counts);
        for (let i = 0; i < count_names.length; i++) {
            total += counts[count_names[i]];
        }
        py_print("  " + label + "  (" + total + " squad" + (total !== 1 ? "s" : "") + ")");
        py_print();
        const grouped = group_squad_counts(counts);
        for (let gi = 0; gi < grouped.length; gi++) {
            const unit_type = grouped[gi][0];
            const rows = grouped[gi][1];
            let type_total = 0;
            for (let ri = 0; ri < rows.length; ri++) {
                type_total += rows[ri][1];
            }
            const type_word = type_total === 1 ? "squad" : "squads";
            py_print("    " + py_str(unit_type).split("_").join(" ") + "  (" + type_total + " " + type_word + ")");
            for (let ri = 0; ri < rows.length; ri++) {
                const name = rows[ri][0];
                const count = rows[ri][1];
                py_print("    " + py_str(count).padStart(4, " ") + "  " + name);
            }
            py_print();
        }
    }

    const main_counts = count_squad_names(squads);
    const rein_counts = count_squad_names(reinforcement_squads);
    const width = 62;

    py_print();
    py_print("=".repeat(width));
    py_print("  " + title + "  |  Year " + year);
    py_print("=".repeat(width));

    for (let fi = 0; fi < quick_battle_summary_factions.length; fi++) {
        const faction = quick_battle_summary_factions[fi][0];
        const label = quick_battle_summary_factions[fi][1];
        const main_f = filter_squad_counts(main_counts, faction);
        const rein_f = filter_squad_counts(rein_counts, faction);
        if (!py_bool(main_f) && !py_bool(rein_f)) {
            continue;
        }

        let main_total = 0;
        let rein_total = 0;
        const main_names = Object.keys(main_f);
        for (let i = 0; i < main_names.length; i++) {
            main_total += main_f[main_names[i]];
        }
        const rein_names = Object.keys(rein_f);
        for (let i = 0; i < rein_names.length; i++) {
            rein_total += rein_f[rein_names[i]];
        }
        const force_total = main_total + rein_total;

        py_print();
        py_print("  " + label);
        py_print("  " + "-".repeat(width - 2));
        py_print(
            "  Total: " + force_total + " squads"
            + "  (main " + main_total + ", reinforcements " + rein_total + ")"
        );
        py_print();
        print_force_block("Main Force", main_f);
        print_force_block("Reinforcements", rein_f);
    }

    py_print("=".repeat(width));
    py_print();
}

function py_sort_keys(keys: string[]): string[] {
    return py_sort_inplace_return(keys, squad_summary_type_sort_key);
}

function py_sort_inplace_return(arr: any[], keyFn: any): any[] {
    py_sort_inplace(arr, keyFn);
    return arr;
}

export function load_sqlite_squad_data(): void {
    // builds a squad_data dictionary from game_data.ts rows
    squad_data = {};

    const rows = select_squad_rows();
    for (let r = 0; r < rows.length; r++) {
        const row = rows[r];
        const row_dict: Record<string, any> = {};
        const columns = Object.keys(row);
        for (let i = 0; i < columns.length; i++) {
            const column = columns[i];
            if (column !== "id") {
                row_dict[column] = row[column];
            }
        }
        const key = row_dict["name"];
        delete row_dict["name"];
        squad_data[key] = row_dict;
    }
}

export function load_sqlite_scenario_data(): void {
    // load scenario_data from game_data.ts. the game does not write this table
    scenario_data = [];

    // game_data.ts is the query-only export. sort_order, then original row
    // order, matches ORDER BY sort_order, id when the export is rowid order.
    const rows = select_scenario_rows().slice();
    const indexed = [];
    for (let i = 0; i < rows.length; i++) {
        indexed.push({ row: rows[i], index: i });
    }
    indexed.sort((a, b) => {
        const ao = a.row.sort_order;
        const bo = b.row.sort_order;
        if (ao < bo) {
            return -1;
        }
        if (ao > bo) {
            return 1;
        }
        return a.index - b.index;
    });
    for (let r = 0; r < indexed.length; r++) {
        const row = indexed[r].row;
        const row_dict: Record<string, any> = {};
        const columns = Object.keys(row);
        for (let i = 0; i < columns.length; i++) {
            row_dict[columns[i]] = row[columns[i]];
        }
        scenario_data.push(row_dict);
    }
}

load_sqlite_squad_data();
load_sqlite_scenario_data();

export function load_magazine(world: any, magazine: any, projectile_type: any = null, tracers: boolean = false): void {
    // loads a magazine with bullets
    // wipe whatever is in there
    magazine.ai.projectiles = [];

    // gives the option to specify the projectile to load
    if (projectile_type === null) {
        projectile_type = magazine.ai.compatible_projectiles[0];
    }

    if (magazine.ai.compatible_projectiles.indexOf(projectile_type) === -1) {
        log.add_data(
            "Error",
            "world_builder.load_magazine incompatible projectile type: "
            + projectile_type,
            true,
        );
        magazine.ai.use_antitank = false;
        magazine.ai.use_antipersonnel = false;
        return;
    }

    const projectile_row = penetration_calculator.projectile_data[projectile_type];
    if (projectile_row == null) {
        log.add_data(
            "Error",
            "world_builder.load_magazine unknown projectile type: "
            + projectile_type,
            true,
        );
        magazine.ai.use_antitank = false;
        magazine.ai.use_antipersonnel = false;
        return;
    }

    let count = magazine.ai.projectiles.length;
    const tracer_interval = 5;
    let projectile_count = 0;
    while (count < magazine.ai.capacity) {
        projectile_count += 1;
        const z = spawn_object(world, [0, 0], "projectile", false);
        z.ai.projectile_type = projectile_type;

        // change to a bigger projectile image. might make a couple more
        if (projectile_row["diameter"] > 14) {
            z.image_list = ["projectile_mid"];
        }

        if (tracers && projectile_count % tracer_interval === 0) {
            z.image_list = ["tracer_green"];
        }
        magazine.ai.projectiles.push(z);

        count += 1;
    }

    // set use case. first reset defaults as this function can be called multiple times
    magazine.ai.use_antitank = false;
    magazine.ai.use_antipersonnel = false;
    if (projectile_row["use"] === "at") {
        magazine.ai.use_antitank = true;
    } else if (projectile_row["use"] === "ap") {
        magazine.ai.use_antipersonnel = true;
    } else if (projectile_row["use"] === "both") {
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

export function explosion_visual_tier(explosion_radius: any, visual_caliber: any = 0): string {
    // grenades and create_fire pass caliber 0 and stay compact even when
    // their blast radius overlaps a larger shell. 15-37 mm HE stays small,
    // 45-85 mm HE and 80-82 mm mortars read medium, and 88-122 mm HE is large.
    // 122 mm HE still reads large from radius alone when caliber is omitted.
    const caliber = Number(visual_caliber) || 0;
    const radius = Number(explosion_radius) || 0;
    if (caliber >= 88 || (caliber <= 0 && radius >= 160)) {
        return "large";
    }
    if (caliber > 37) {
        return "medium";
    }
    return "small";
}

function spawn_offset_effect(
    world: any,
    world_coords: any,
    object_type: string,
    spread: number,
    heading: any,
    speed_min: number,
    speed_max: number,
    rotation_min: number,
    rotation_max: number,
    rotate_time_max: number,
    move_time_max: number,
    alive_time_max: number,
): any {
    const coords = [
        world_coords[0] + random.randint(-spread, spread),
        world_coords[1] + random.randint(-spread, spread),
    ];
    const z = spawn_object(world, coords, object_type, true);
    z.heading = copy(heading);
    z.ai.speed = random.uniform(speed_min, speed_max);
    z.ai.rotation_speed = random.randint(rotation_min, rotation_max);
    z.ai.rotate_time_max = rotate_time_max;
    z.ai.move_time_max = move_time_max;
    z.ai.alive_time_max = alive_time_max;
    return z;
}

export function spawn_explosion_and_fire(
    world: any,
    world_coords: any,
    fire_duration: any,
    smoke_duration: any,
    explosion_radius: any = 0,
    visual_caliber: any = 0,
): void {
    // spawn explosion and fire effects. compact by default so grenades,
    // 15-37 mm HE, and flame patches stay small. medium/large HE scale up.
    // every tier mixes light, medium, and dark smoke so the plume has depth.
    const heading = [0, 0];
    const tier = explosion_visual_tier(explosion_radius, visual_caliber);

    let light_smoke_count = random.randint(4, 5);
    let smoke_count = random.randint(4, 5);
    let dark_smoke_count = random.randint(0, 1);
    let fire_count = random.randint(1, 2);
    let flash_count = 5;
    let explosion_count = 1;
    let spark_count = random.randint(1, 2);
    let smoke_spread = random.randint(3, 6);
    let fire_spread = random.randint(3, 5);
    let explosion_spread = 3;
    let explosion_life_min = 0.09;
    let explosion_life_max = 0.1;
    let smoke_life = smoke_duration;
    let light_smoke_life_min = Number(smoke_duration) || 0.8;
    let light_smoke_life_max = Number(smoke_duration) || 1.0;
    let dark_smoke_life_min = 3;
    let dark_smoke_life_max = 4;

    if (tier === "medium") {
        light_smoke_count = random.randint(5, 6);
        smoke_count = random.randint(4, 5);
        dark_smoke_count = random.randint(2, 3);
        fire_count = 2;
        flash_count = random.randint(5, 6);
        explosion_count = random.randint(2, 3);
        spark_count = random.randint(3, 4);
        smoke_spread = random.randint(6, 14);
        fire_spread = random.randint(5, 8);
        explosion_spread = fire_spread;
        explosion_life_min = 0.18;
        explosion_life_max = 0.24;
        smoke_life = Math.max(Number(smoke_duration) || 0, random.uniform(3, 4));
        light_smoke_life_min = Math.max(Number(smoke_duration) || 0, 2.2);
        light_smoke_life_max = Math.max(Number(smoke_duration) || 0, 3.2);
        dark_smoke_life_min = 3.2;
        dark_smoke_life_max = 4.4;
    } else if (tier === "large") {
        light_smoke_count = random.randint(6, 8);
        smoke_count = random.randint(5, 6);
        dark_smoke_count = random.randint(4, 5);
        fire_count = 3;
        flash_count = random.randint(6, 8);
        explosion_count = random.randint(3, 4);
        spark_count = random.randint(5, 6);
        smoke_spread = random.randint(10, 24);
        fire_spread = random.randint(8, 14);
        explosion_spread = fire_spread;
        explosion_life_min = 0.22;
        explosion_life_max = 0.3;
        smoke_life = Math.max(Number(smoke_duration) || 0, random.uniform(3.5, 5));
        light_smoke_life_min = Math.max(Number(smoke_duration) || 0, 2.6);
        light_smoke_life_max = Math.max(Number(smoke_duration) || 0, 3.8);
        dark_smoke_life_min = 4;
        dark_smoke_life_max = 5.2;
    }

    for (let x = 0; x < light_smoke_count; x++) {
        spawn_offset_effect(
            world, world_coords, "light_smoke", smoke_spread, heading,
            1, 3, 30, 40, 60, 3, random.uniform(light_smoke_life_min, light_smoke_life_max),
        );
    }

    for (let x = 0; x < smoke_count; x++) {
        spawn_offset_effect(
            world, world_coords, "small_smoke", smoke_spread, heading,
            1, 2, 30, 40, 60, 3, smoke_life,
        );
    }

    for (let x = 0; x < dark_smoke_count; x++) {
        spawn_offset_effect(
            world, world_coords, "dark_smoke", smoke_spread, heading,
            1, 3, 20, 40, 60, 4, random.uniform(dark_smoke_life_min, dark_smoke_life_max),
        );
    }

    for (let x = 0; x < fire_count; x++) {
        spawn_offset_effect(
            world, world_coords, "small_fire", fire_spread, heading,
            1, 2, 80, 90, 5, 5, fire_duration,
        );
    }

    for (let x = 0; x < flash_count; x++) {
        spawn_offset_effect(
            world, world_coords, "small_flash", fire_spread, heading,
            1, 2, 400, 500, 1.8, 3, random.uniform(0.1, 0.4),
        );
    }

    for (let x = 0; x < explosion_count; x++) {
        spawn_offset_effect(
            world, world_coords, "small_explosion", explosion_spread, heading,
            1, 2, 400, 500, 1.8, 3, random.uniform(explosion_life_min, explosion_life_max),
        );
    }

    for (let x = 0; x < spark_count; x++) {
        spawn_offset_effect(
            world, world_coords, "spark", fire_spread, heading,
            8, 14, 0, 0, 0, 0.9, random.uniform(0.8, 1.2),
        );
    }
}

export function spawn_scorch_marks(world: any, world_coords: any, amount: number = 2): void {
    // lasting crater/scorch under a large blast. dirt already waits until
    // the mark is off-screen before it is removed.
    for (let x = 0; x < amount; x++) {
        const coords = [
            world_coords[0] + random.randint(-4, 4),
            world_coords[1] + random.randint(-4, 4),
        ];
        const z = spawn_object(world, coords, "dirt", true);
        z.image_list = ["dirt"];
        z.ai.alive_time_max = 90;
        z.ai.only_remove_when_not_visible = true;
        z.ai.self_remove = true;
    }
}

export function spawn_dark_smoke_cloud(
    world: any, world_coords: any, heading: any, amount: number = 4, life_min: number = 4, life_max: number = 6,
): void {
    for (let x = 0; x < amount; x++) {
        spawn_offset_effect(
            world, world_coords, "dark_smoke", 3, heading,
            2, 4, 20, 40, 4, 5, random.uniform(life_min, life_max),
        );
    }
}

export function spawn_mixed_smoke_cloud(
    world: any, world_coords: any, heading: any, amount: number = 4, life_min: number = 3, life_max: number = 5,
): void {
    // burning vehicles and engine fires: light cordite/dust mixed with
    // medium ash and dark oil soot, without flooding extra particles.
    for (let x = 0; x < amount; x++) {
        const roll = random.randint(0, 2);
        let smoke_type = "dark_smoke";
        if (roll === 0) {
            smoke_type = "light_smoke";
        } else if (roll === 1) {
            smoke_type = "small_smoke";
        }
        spawn_offset_effect(
            world, world_coords, smoke_type, 3, heading,
            2, 4, 20, 40, 4, 5, random.uniform(life_min, life_max),
        );
    }
}

export function spawn_ammo_cookoff(world: any, world_coords: any): void {
    // ammo-rack detonation: several offset fireballs, flashes, dark smoke, sparks
    const heading = [0, 0];
    const explosion_count = random.randint(3, 5);
    for (let x = 0; x < explosion_count; x++) {
        spawn_offset_effect(
            world, world_coords, "small_explosion", 8, heading,
            1, 3, 400, 500, 1.8, 3, random.uniform(0.22, 0.32),
        );
    }
    const flash_count = random.randint(6, 8);
    for (let x = 0; x < flash_count; x++) {
        spawn_offset_effect(
            world, world_coords, "small_flash", 6, heading,
            1, 2, 400, 500, 1.8, 3, random.uniform(0.12, 0.4),
        );
    }
    spawn_dark_smoke_cloud(world, world_coords, heading, random.randint(4, 6), 4, 6);
    spawn_mixed_smoke_cloud(world, world_coords, heading, random.randint(2, 3), 3, 5);
    spawn_object(world, world_coords, "small_fire", true);
    spawn_sparks(world, world_coords, random.randint(15, 25));
}

export function spark_amount_for_diameter(diameter: number): number {
    if (diameter <= 15) {
        return random.randint(1, 2);
    }
    if (diameter <= 50) {
        return random.randint(4, 6);
    }
    if (diameter < 100) {
        return random.randint(8, 12);
    }
    return random.randint(12, 16);
}

export function spawn_caliber_hit_feedback(world: any, world_coords: any, diameter: number): void {
    spawn_sparks(world, world_coords, spark_amount_for_diameter(diameter));
    if (diameter > 20) {
        spawn_flash(world, world_coords, [0, 0], random.randint(1, 2));
    }
}

export function spawn_bounce_puff(world: any, world_coords: any): void {
    if (random.randint(0, 1) === 0) {
        const z = spawn_object(world, world_coords, "small_smoke", true);
        z.ai.speed = random.uniform(1, 2);
        z.ai.alive_time_max = random.uniform(0.8, 1.4);
        z.ai.move_time_max = 1.2;
    } else {
        spawn_object(world, world_coords, "dirt", true);
    }
}

export function spawn_internal_burst_visual(world: any, world_coords: any): void {
    spawn_flash(world, world_coords, [0, 0], random.randint(1, 2));
    const dark = spawn_object(world, world_coords, "dark_smoke", true);
    dark.ai.speed = random.uniform(1, 2);
    dark.ai.alive_time_max = random.uniform(1.6, 2.4);
    const smoke = spawn_object(world, world_coords, "small_smoke", true);
    smoke.ai.speed = random.uniform(1, 2);
    smoke.ai.alive_time_max = random.uniform(1.2, 2.0);
    const light = spawn_object(world, world_coords, "light_smoke", true);
    light.ai.speed = random.uniform(1, 2);
    light.ai.alive_time_max = random.uniform(1.0, 1.8);
}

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

// regular gun projectiles fly at muzzle_velocity 1000. keep every
// fragment strictly slower so a burst cannot outrun a bullet.
const SHRAPNEL_SPEED_MIN = 500;
const SHRAPNEL_SPEED_MAX = 900;
const HEAT_JET_SHRAPNEL_SPEED = 300;

function shrapnel_speed(speed: any = null): number {
    let fragment_speed = speed;
    if (fragment_speed === null || fragment_speed === undefined) {
        fragment_speed = random.uniform(SHRAPNEL_SPEED_MIN, SHRAPNEL_SPEED_MAX);
    }
    fragment_speed = Number(fragment_speed);
    if (fragment_speed >= 1000) {
        fragment_speed = SHRAPNEL_SPEED_MAX;
    }
    return fragment_speed;
}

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
    fragment_pen_scale: any = 1,
    speed: any = null,
): void {
    // ORIGINATOR - the world object (human?) that is ultimately responsible for throwing/shooting the object that created the shrapnel
    // MOUSE_AIM bool as to whether to use mouse aim for calculations
    // min_time / max_time - flight lifetime. callers that care about reach
    // pass distance / speed. omitted speed draws 500-900 units/s.
    const z = new WorldObject(world, ["shrapnel"], AIProjectile);
    z.name = "shrapnel";
    z.world_coords = copy(world_coords);
    z.ai.starting_coords = copy(world_coords);
    z.ai.speed = shrapnel_speed(speed);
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
    z.ai.fragment_pen_scale = fragment_pen_scale;
    z.wo_start();
}

export function spawn_shrapnel_cloud(
    world: any, world_coords: any, amount: any, originator: any, weapon: any, fragment_range: any = null, he_filler_grams: any = 0
): void {
    // creates a shrapnel starburst pattern. used for grenades
    // ORIGINATOR - the world object (human?) that is ultimately responsible for throwing/shooting the object that created the shrapnel
    // fragment_range - game units a splinter can travel. None keeps the old
    // short cloud (30-120 units, previously 0.1-0.4 s at 300 units/s).
    // he_filler_grams - TNT-equivalent filler. 0 keeps grenade splinters.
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

    // each fragment gets its own speed and travel distance. lifetime is
    // distance / speed so the configured fragment_range still sets reach.
    let min_distance = 30;
    let max_distance = 120;
    if (fragment_range !== null && fragment_range > 0) {
        max_distance = fragment_range;
        // some pieces are light and fall short. the far ones make the radius.
        min_distance = max_distance * 0.4;
    }

    const fragment_pen_scale = he_fragment_pen_scale(he_filler_grams);

    for (let x = 0; x < amount; x++) {
        const spawn_coords = [
            world_coords[0] + random.uniform(-4, 4),
            world_coords[1] + random.uniform(-4, 4),
        ];
        const target_coords = [
            Number(random.randint(-150, 150)) + world_coords[0],
            Number(random.randint(-150, 150)) + world_coords[1],
        ];
        const speed = random.uniform(SHRAPNEL_SPEED_MIN, SHRAPNEL_SPEED_MAX);
        const distance = random.uniform(min_distance, max_distance);
        const flight_time = distance / speed;
        spawn_shrapnel(
            world,
            spawn_coords,
            target_coords,
            ignore_list,
            "shrapnel",
            flight_time,
            flight_time,
            originator,
            weapon,
            fragment_pen_scale,
            speed,
        );
    }
}

export function spawn_smoke_cloud(world: any, world_coords: any, heading: any, amount: number = 30): void {
    // spawn smoke cloud
    // ORIGINATOR - the world object (human?) that is ultimately responsible for throwing/shooting the object that created the shrapnel
    // TODO: drift smoke with world.wind_direction_deg and world.wind_speed_kmh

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

export function spawn_heat_jet(
    world: any, world_coords: any, target_coords: any, AMOUNT: any, heat_projectile_type: any, originator: any, weapon: any
): void {
    // creates a cone/line of shrapnel. used for panzerfaust
    // ORIGINATOR - the world object (human?) that is ultimately responsible for throwing/shooting the object that created the shrapnel
    // heat_projectile_type - a heat name from the projectile database that corresponds to the correct heat jet for the weapon
    // scatter each fragment around the original aim point so the cone stays on target
    for (let x = 0; x < AMOUNT; x++) {
        const aim = [
            Number(random.randint(-5, 5)) + target_coords[0],
            Number(random.randint(-5, 5)) + target_coords[1],
        ];
        spawn_shrapnel(
            world,
            world_coords,
            aim,
            [],
            heat_projectile_type,
            0.1,
            0.3,
            originator,
            weapon,
            1,
            HEAT_JET_SHRAPNEL_SPEED,
        );
    }
}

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

// Chunk 4A vehicle lists. The vehicle definitions read these by name.
export const list_medical = ["bandage", "german_officer_first_aid_kit"];
export const list_german_military_equipment = ["german_folding_shovel", "german_field_shovel"];

// Defenders a campaign or quick battle may roll. load_world handles each one.
// german / soviet / american hold every area. none and contested are meeting
// engagements: neither side starts in control, matching the scenario text.
// american is accepted by load_world but is not rolled; the campaign front
// is german / soviet.
export const CAMPAIGN_DEFENDING_FACTIONS = ["german", "soviet", "none", "contested"];

function saved_rotation(obj: any): number {
    // World objects store rotation_angle. A missing or null rotation saves as 0.
    const rotation = obj.rotation_angle !== undefined ? obj.rotation_angle : obj.rotation;
    if (rotation === null || rotation === undefined) {
        return 0;
    }
    return rotation;
}

function py_hasattr(obj: any, name: string): boolean {
    try {
        if (obj == null) {
            return false;
        }
        return name in obj;
    } catch (err) {
        return false;
    }
}

function as_list(value: any): any[] {
    // Python list(x) copies a list and expands a string into characters.
    if (typeof value === "string") {
        return value.split("");
    }
    return Array.prototype.slice.call(value);
}

export function _load_object_definitions(): void {
    // Object definitions register when their modules load.
    // Those imports are the static import lines at the top of this file
    // and in register_humans.ts / register_vehicles.ts. Calling this again
    // does not re-run them.
}

export function convert_map_objects_to_world_objects(world: any, map_objects: any): void {
    // handles converting map_objects to world_objects and spawns them

    for (let i = 0; i < map_objects.length; i++) {
        const map_object = map_objects[i];
        // world_area_ is a special case object
        if (py_str(map_object.world_builder_identity).startsWith("world_area")) {
            // make the corresponding WorldArea object
            const w = new WorldArea(world);
            w.world_coords = copy(map_object.world_coords);
            w.name = map_object.name;
            w.area_type = py_str(map_object.world_builder_identity).split("world_area_")[1];
            if (w.area_type === "airport") {
                // Several airfield points sit closer than the default 3000
                // radius, so each one covers its own hangar, pen, or post.
                w.size = 1500;
            }

            // register with world
            world.world_areas.push(w);
        } else {
            const wo = spawn_object(
                world, map_object.world_coords, map_object.world_builder_identity, true
            );

            if (wo === null) {
                // this means the world_builder_identity was not recognized by spawn_object
                log.add_data(
                    "error",
                    "world_builder.convert_map_objects_to_world_objects could not convert "
                    + map_object.world_builder_identity,
                    true,
                );
            } else {
                wo.rotation_angle = map_object.rotation;

                if (map_object.name !== "none" && map_object.name !== "") {
                    wo.name = map_object.name;
                }

                // Saved inventory is authoritative. Spawn-time fills, such as
                // belts in an ammo can, must not come back after the can was
                // emptied and saved. A newly generated map object also has an
                // empty inventory list, and that still means "use the default".
                if (
                    wo.is_container
                    && map_object.inventory_saved === true
                    && Array.isArray(map_object.inventory)
                ) {
                    wo.ai.inventory = [];
                    for (let ai = 0; ai < map_object.inventory.length; ai++) {
                        wo.ai.inventory.push(
                            spawn_object(world, [0, 0], map_object.inventory[ai], false)
                        );
                    }
                    wo.ai.inventory_version = (wo.ai.inventory_version ?? 0) + 1;
                } else if (map_object.inventory.length > 0) {
                    // need to prevent duplicates. this could be better
                    for (let ai = 0; ai < map_object.inventory.length; ai++) {
                        const a = map_object.inventory[ai];
                        let already_exists = false;
                        for (let bi = 0; bi < wo.ai.inventory.length; bi++) {
                            const b = wo.ai.inventory[bi];
                            if (b.world_builder_identity === a) {
                                already_exists = true;
                                break;
                            }
                        }
                        if (already_exists === false) {
                            wo.ai.inventory.push(
                                spawn_object(world, [0, 0], a, false)
                            );
                            wo.ai.inventory_version = (wo.ai.inventory_version ?? 0) + 1;
                        }
                    }
                }
            }
        }
    }

    // this is needed to flush all the new objects out of the queue and into the world
    world.process_add_remove_queue();
}

export function convert_world_objects_to_map_objects(world: any, map_square: any): void {
    // converts all world objects to map objects

    // clear old map objects
    map_square.map_objects = [];

    // convert world areas to map objects
    for (let i = 0; i < world.world_areas.length; i++) {
        const b = world.world_areas[i];
        // we don't save the dynamic ones, they are generated each time
        if (b.area_type !== "dynamic") {
            const temp = new MapObject("world_area_" + b.area_type, b.name, b.world_coords, saved_rotation(b), []);
            map_square.map_objects.push(temp);
        }
    }

    // convert world objects to map objects
    const objects = world.grid_manager.get_all_objects();
    for (let i = 0; i < objects.length; i++) {
        const b = objects[i];
        // a couple objects we don't want to save
        if (b.no_save === false) {
            // assemble inventory name list
            const inventory = [];
            if (py_hasattr(b.ai, "inventory")) {
                for (let ii = 0; ii < b.ai.inventory.length; ii++) {
                    inventory.push(b.ai.inventory[ii].world_builder_identity);
                }
            }
            const temp = new MapObject(
                b.world_builder_identity, b.name, b.world_coords, saved_rotation(b), inventory
            );
            temp.inventory_saved = true;
            map_square.map_objects.push(temp);
        }
    }

    // TBD - handle objects that exited the map
}

export function generate_dynamic_world_areas(world: any): void {
    // generates dynamic world areas
    // create some world areas after the world loaded
    // combat ai needs arount 5 or so world_areas to be interesting

    // first some directional ones

    let w = new WorldArea(world);
    w.world_coords = [-5000, 0];
    w.name = "west";
    w.area_type = "dynamic";
    world.world_areas.push(w);

    w = new WorldArea(world);
    w.world_coords = [5000, 0];
    w.name = "east";
    w.area_type = "dynamic";
    world.world_areas.push(w);

    w = new WorldArea(world);
    w.world_coords = [0, -5000];
    w.name = "north";
    w.area_type = "dynamic";
    world.world_areas.push(w);

    w = new WorldArea(world);
    w.world_coords = [0, 5000];
    w.name = "south";
    w.area_type = "dynamic";
    world.world_areas.push(w);
}

export function parse_squad_list(text: any): any[] {
    // Parse 'Squad Name:3, Other Squad:1' into a list of squad names

    const squads = [];
    if (text === null || text === undefined) {
        return squads;
    }
    text = py_str(text).trim();
    if (text === "") {
        return squads;
    }
    const entries = text.split(",");
    for (let i = 0; i < entries.length; i++) {
        let entry = entries[i].trim();
        if (entry === "") {
            continue;
        }
        let name;
        let count;
        if (entry.indexOf(":") !== -1) {
            const split_at = entry.lastIndexOf(":");
            name = entry.slice(0, split_at).trim();
            const count_text = entry.slice(split_at + 1).trim();
            try {
                count = py_int(count_text);
            } catch (err) {
                if (!py_catch(err, ["ValueError"])) {
                    throw err;
                }
                log.add_data(
                    "error", "parse_squad_list bad count in: " + entry, true
                );
                count = 1;
            }
        } else {
            name = entry;
            count = 1;
        }
        if (!dict_has(squad_data, name)) {
            log.add_data(
                "error", "parse_squad_list unknown squad: " + name, true
            );
            continue;
        }
        if (count < 1) {
            continue;
        }
        for (let _i = 0; _i < count; _i++) {
            squads.push(name);
        }
    }
    return squads;
}

export function parse_map_areas(text: any): string[] {
    // Parse a comma list of map area types

    const valid = ["town", "airport", "rail_yard"];
    let areas = [];
    if (text === null || text === undefined) {
        return ["town"];
    }
    const parts = py_str(text).split(",");
    for (let i = 0; i < parts.length; i++) {
        let area = parts[i].trim().toLowerCase();
        if (area === "") {
            continue;
        }
        if (valid.indexOf(area) === -1) {
            log.add_data(
                "warn", "unknown map area '" + area + "', using town", true
            );
            area = "town";
        }
        areas.push(area);
    }
    if (!py_bool(areas)) {
        areas = ["town"];
    }
    return areas;
}

export function assemble_battle_map_objects(
    map_areas: any, squads: any, reinforcement_squads: any, defending_faction: any, name: any, year: any,
    battle_weather: any = null
): any {
    // Build map objects and a result dict shared by quick battle and scenarios

    if (!py_bool(map_areas)) {
        map_areas = ["town"];
    }
    const rolled = weather.roll_weather(battle_weather);
    const map_objects = map_generator.generate_map(map_areas, defending_faction, null, rolled);

    // main force: [0, 0]. reinforcements: REINFORCEMENT_MAP_COORDS marker
    for (let i = 0; i < squads.length; i++) {
        const added = get_squad_map_objects(squads[i]);
        for (let j = 0; j < added.length; j++) {
            map_objects.push(added[j]);
        }
    }
    for (let i = 0; i < reinforcement_squads.length; i++) {
        const added = get_squad_map_objects(reinforcement_squads[i], REINFORCEMENT_MAP_COORDS);
        for (let j = 0; j < added.length; j++) {
            map_objects.push(added[j]);
        }
    }

    log.add_data("note", py_str(name) + " year: " + py_str(year), true);
    print_quick_battle_squad_summary(
        year, squads, reinforcement_squads, name
    );

    return {
        "map_objects": map_objects,
        "defending_faction": defending_faction,
        "name": name,
        "year": year,
        "month": rolled.month,
        "temperature_c": rolled.temperature_c,
        "wind_direction_deg": rolled.wind_direction_deg,
        "wind_speed_kmh": rolled.wind_speed_kmh,
    };
}

export function load_quick_battle_from_forces(forces: any, result_container: any): void {
    // Build the map from a quick battle roll the menu already showed

    // called in a thread by graphics_2d_pygame.load_quick_battle_forces
    if (forces === null) {
        forces = {};
    }
    let year = dict_get(forces, "year", 1944);
    year = py_try_int(year, 1944);
    let map_areas = dict_get(forces, "map_areas", null);
    if (!py_bool(map_areas)) {
        map_areas = ["town"];
    }
    result_container[0] = assemble_battle_map_objects(
        map_areas,
        as_list(py_or(dict_get(forces, "squads", null), [])),
        as_list(py_or(dict_get(forces, "reinforcement_squads", null), [])),
        dict_get(forces, "defending_faction", "none"),
        "Quick battle",
        year,
        forces,
    );
}

export function load_quick_battle_map_objects(battle_option: any, result_container: any): void {
    // load quick battle map objects without the pre-battle squad screen

    // this is called in a thread by graphics_2d_pygame.load_quick_battle
    // --quick-battle and --ai-test use it. the menu rolls first, shows the
    // forces, then calls load_quick_battle_from_forces with that same roll.
    const forces = roll_quick_battle_forces(battle_option);
    load_quick_battle_from_forces(forces, result_container);
}

export function load_scenario_map_objects(scenario: any, result_container: any): void {
    // load a predefined scenario plus a small random battlegroup attachment

    // this is called in a thread by graphics_2d_pygame.load_scenario

    const year = py_int(dict_get(scenario, "year", 1944));
    const name = dict_get(scenario, "name", "Scenario");
    const defending_faction = dict_get(scenario, "defending_faction", "none");
    const attacking_faction = dict_get(scenario, "attacking_faction", "none");

    const german_squads = parse_squad_list(dict_get(scenario, "german_squads", ""));
    const soviet_squads = parse_squad_list(dict_get(scenario, "soviet_squads", ""));

    const german_random = py_int(py_or(dict_get(scenario, "german_random_points", 0), 0));
    const soviet_random = py_int(py_or(dict_get(scenario, "soviet_random_points", 0), 0));
    if (german_random > 0) {
        const extra = battlegroup_generator.create_random_battlegroup(
            "german", german_random, squad_data, year
        );
        for (let i = 0; i < extra.length; i++) {
            german_squads.push(extra[i]);
        }
    }
    if (soviet_random > 0) {
        const extra = battlegroup_generator.create_random_battlegroup(
            "soviet", soviet_random, squad_data, year
        );
        for (let i = 0; i < extra.length; i++) {
            soviet_squads.push(extra[i]);
        }
    }

    const squads = german_squads.concat(soviet_squads);
    const map_areas = parse_map_areas(dict_get(scenario, "map_areas", "town"));

    log.add_data(
        "note",
        "Scenario '" + name + "': " + attacking_faction + " attacking, "
        + defending_faction + " defending",
        true,
    );

    result_container[0] = assemble_battle_map_objects(
        map_areas, squads, [], defending_faction, name, year, scenario
    );
}

export function load_custom_scenario_map_objects(
    year: any, german_squads: any, soviet_squads: any, result_container: any
): void {
    // load a custom scenario from the edited squad lists

    // called in a thread by graphics_2d_pygame.load_custom_scenario
    // map and who is defending are picked the same way as a quick battle
    try {
        year = py_int(year);
    } catch (err) {
        if (!py_catch(err, ["TypeError", "ValueError"])) {
            throw err;
        }
        year = 1944;
    }
    if (german_squads === null) {
        german_squads = [];
    }
    if (soviet_squads === null) {
        soviet_squads = [];
    }
    const squads = as_list(german_squads).concat(as_list(soviet_squads));

    const world_area_options = [];
    world_area_options.push(["town", "town", "town"]);
    world_area_options.push(["airport"]);
    const map_areas = random.choice(world_area_options);
    const defending_faction = random.choice(CAMPAIGN_DEFENDING_FACTIONS);

    result_container[0] = assemble_battle_map_objects(
        map_areas,
        squads,
        [],
        defending_faction,
        "Custom scenario",
        year,
        null,
    );
}

export function load_world(world: any, map_objects: any, defending_faction: any): void {
    // coverts map_objects to world_objects and does everything necessary to load the world

    // this is called in a thread by graphics_2d_pygame.load_world()

    // convert map_objects to world_objects
    // note - this also spawns them and creates the world_area objects
    convert_map_objects_to_world_objects(world, map_objects);

    // windsocks and the landing T follow the weather chosen for this battle
    weather.apply_weather_objects(world);

    // this should be done before we create the dynamic areas as they are not interesting
    const available_areas = world.world_areas.slice();
    py_print(
        "available areas count " + available_areas.length + ", defending faction: " + py_str(defending_faction)
    );
    if (defending_faction === "german" || defending_faction === "soviet" || defending_faction === "american") {
        if (py_bool(available_areas)) {
            log.add_data("note", py_str(defending_faction) + " is defending.", true);
            world.tactical_ai[
                defending_faction
            ].initial_controlled_world_areas = available_areas;
        }
    } else if (defending_faction === "none") {
        // Meeting engagement. Nobody has a prepared defense, so the areas
        // stay off every faction's initial_controlled_world_areas list.
        log.add_data("note", "none: no faction is defending.", true);
    } else if (defending_faction === "contested") {
        // Neither side holds the ground. Same assignment as none, called out
        // on its own so a contested roll is not a missed faction.
        log.add_data("note", "contested: neither faction starts in control.", true);
    } else if (defending_faction === "mixed") {
        py_print("mixed defending faction not implemented");
    } else {
        log.add_data(
            "warn",
            "world_builder.load_world: unhandled defending faction " + py_str(defending_faction),
            true,
        );
    }

    // generate some minor world areas for battle flow
    generate_dynamic_world_areas(world);

    // perform all world start tasks
    world.start();
}

export function spawn_map_pointer(world: any, TARGET_COORDS: any, TYPE: any): void {
    // snapshot so the pin does not share a live object world_coords list
    const pin_coords = copy(TARGET_COORDS);
    if (TYPE === "normal") {
        const z = new WorldObject(world, ["map_pointer_green"], AIMapPointer);
        z.ai.target_coords = pin_coords;
        z.render_level = 4;
        z.is_map_pointer = true;
        z.wo_start();
    }
    if (TYPE === "blue") {
        const z = new WorldObject(world, ["map_pointer_blue"], AIMapPointer);
        z.ai.target_coords = pin_coords;
        z.render_level = 4;
        z.is_map_pointer = true;
        z.wo_start();
    }
    if (TYPE === "orange") {
        const z = new WorldObject(world, ["map_pointer_orange"], AIMapPointer);
        z.ai.target_coords = pin_coords;
        z.render_level = 4;
        z.is_map_pointer = true;
        z.wo_start();
    }
}

// populate the new per-file object registry (supports subfolders under object_defs/)
_load_object_definitions();
