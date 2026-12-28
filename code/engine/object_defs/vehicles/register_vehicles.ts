/**
 * Side-effect imports for the vehicle object definitions.
 *
 * world_builder.ts imports this module once. Each definition calls
 * register_object while it loads, the same way importlib did.
 *
 * NOT_FINISHED_VEHICLES lists identities registered from 0_not_finished/.
 * The debug menu tags those with a WIP pill and the WIP filter.
 */

export const NOT_FINISHED_VEHICLES: string[] = [
    "american_37mm_m3",
    "american_bofors_40mm",
    "american_m10_gmc",
    "american_m12_gmc",
    "american_m18_hellcat",
    "american_m22_locust",
    "american_m24_chaffee",
    "american_m26_pershing",
    "american_m36_gmc",
    "american_m3_75mm_gmc",
    "american_m43_hmc",
    "american_m4a1_76w",
    "american_m4a2",
    "american_m4a2_76w",
    "american_m4a3_76w_hvss",
    "american_m4a3e2_jumbo",
    "american_m5a1_stuart",
    "american_m8_greyhound",
    "american_m8_scott",
    "american_willys_mb",
    "british_achilles",
    "british_archer",
    "british_churchill_iv",
    "british_churchill_vii",
    "british_cmp_fat",
    "british_comet",
    "british_cromwell_iv",
    "british_humber_scout_car",
    "british_sexton",
    "british_sherman_vc_firefly",
    "british_universal_carrier",
    "british_valentine_iii",
    "german_bergepanther",
    "german_flak_18",
    "german_flakpanzer_38t",
    "german_flakzwilling_43",
    "german_grille_ausf_h",
    "german_jagdpanther",
    "german_jagdtiger",
    "german_kugelblitz",
    "german_marder_iii_m",
    "german_maus",
    "german_nashorn",
    "german_opel_blitz_ambulance",
    "german_ostwind",
    "german_pak_36",
    "german_panther_ausf_a",
    "german_panther_ausf_g",
    "german_panzer_ii_luchs",
    "german_panzer_iii_ausf_n",
    "german_panzer_iv_70_a",
    "german_sd_kfz_250",
    "german_sd_kfz_250_9",
    "german_sig_33",
    "german_stug_iv",
    "german_sturmpanzer_iv",
    "german_sturmtiger",
    "german_tiger_ii",
    "hungarian_toldi_iia",
    "hungarian_turan_ii",
    "hungarian_zrinyi_ii",
    "italian_l6_40",
    "italian_semovente_90_53",
    "japanese_type_1_ho_ni",
    "japanese_type_95_ha_go",
    "japanese_type_97_chi_ha",
    "japanese_type_97_shinhoto_chi_ha",
    "soviet_bm_13n_zis_151",
    "soviet_gaz_67",
    "soviet_gaz_aaa",
    "soviet_il_2",
    "soviet_isu_152",
    "soviet_komintern",
    "soviet_kv_85",
    "soviet_ml_20",
    "soviet_pe_2",
    "soviet_su_122",
    "soviet_su_152",
    "soviet_t44",
    "soviet_voroshilovets",
    "soviet_ya_12",
    "soviet_zis_6_bz35",
];

import "./0_not_finished/american_37mm_m3/american_37mm_m3.js";
import "./0_not_finished/american_37mm_m3/american_37mm_m3_turret.js";
import "./0_not_finished/american_37mm_m3/american_37mm_m3_wheel.js";
import "./0_not_finished/american_bofors_40mm/american_bofors_40mm.js";
import "./0_not_finished/american_bofors_40mm/american_bofors_40mm_turret.js";
import "./0_not_finished/american_bofors_40mm/american_bofors_40mm_wheel.js";
import "./0_not_finished/american_m10_gmc/american_m10_gmc.js";
import "./0_not_finished/american_m10_gmc/m10_gmc_aa_mg.js";
import "./0_not_finished/american_m10_gmc/m10_gmc_turret.js";
import "./0_not_finished/american_m12_gmc/american_m12_gmc.js";
import "./0_not_finished/american_m12_gmc/m12_gmc_turret.js";
import "./0_not_finished/american_m22_locust/american_m22_locust.js";
import "./0_not_finished/american_m22_locust/m22_locust_turret.js";
import "./0_not_finished/american_m18_hellcat/american_m18_hellcat.js";
import "./0_not_finished/american_m18_hellcat/m18_hellcat_aa_mg.js";
import "./0_not_finished/american_m18_hellcat/m18_hellcat_turret.js";
import "./0_not_finished/american_m24_chaffee/american_m24_chaffee.js";
import "./0_not_finished/american_m24_chaffee/m24_chaffee_aa_mg.js";
import "./0_not_finished/american_m24_chaffee/m24_chaffee_hull_mg.js";
import "./0_not_finished/american_m24_chaffee/m24_chaffee_turret.js";
import "./0_not_finished/american_m26_pershing/american_m26_pershing.js";
import "./0_not_finished/american_m26_pershing/m26_pershing_hull_mg.js";
import "./0_not_finished/american_m26_pershing/m26_pershing_turret.js";
import "./0_not_finished/american_m36_gmc/american_m36_gmc.js";
import "./0_not_finished/american_m36_gmc/m36_gmc_aa_mg.js";
import "./0_not_finished/american_m36_gmc/m36_gmc_turret.js";
import "./0_not_finished/american_m3_75mm_gmc/american_m3_75mm_gmc.js";
import "./0_not_finished/american_m3_75mm_gmc/m3_75mm_gmc_turret.js";
import "./0_not_finished/american_m3_75mm_gmc/m3_halftrack_wheel.js";
import "./0_not_finished/american_m43_hmc/american_m43_hmc.js";
import "./0_not_finished/american_m43_hmc/m43_hmc_turret.js";
import "./0_not_finished/american_m4a1_76w/american_m4a1_76w.js";
import "./0_not_finished/american_m4a1_76w/m4a1_76w_aa_mg.js";
import "./0_not_finished/american_m4a1_76w/m4a1_76w_hull_mg.js";
import "./0_not_finished/american_m4a1_76w/m4a1_76w_turret.js";
import "./0_not_finished/american_m4a2/american_m4a2.js";
import "./0_not_finished/american_m4a2/m4a2_aa_mg.js";
import "./0_not_finished/american_m4a2/m4a2_hull_mg.js";
import "./0_not_finished/american_m4a2/m4a2_turret.js";
import "./0_not_finished/american_m4a2_76w/american_m4a2_76w.js";
import "./0_not_finished/american_m4a2_76w/m4a2_76w_aa_mg.js";
import "./0_not_finished/american_m4a2_76w/m4a2_76w_hull_mg.js";
import "./0_not_finished/american_m4a2_76w/m4a2_76w_turret.js";
import "./0_not_finished/american_m4a3_76w_hvss/american_m4a3_76w_hvss.js";
import "./0_not_finished/american_m4a3_76w_hvss/m4a3_76w_hvss_hull_mg.js";
import "./0_not_finished/american_m4a3_76w_hvss/m4a3_76w_hvss_turret.js";
import "./0_not_finished/american_m4a3_76w_hvss/sherman_wheel.js";
import "./0_not_finished/american_m4a3e2_jumbo/american_m4a3e2_jumbo.js";
import "./0_not_finished/american_m4a3e2_jumbo/m4a3e2_jumbo_hull_mg.js";
import "./0_not_finished/american_m4a3e2_jumbo/m4a3e2_jumbo_turret.js";
import "./0_not_finished/american_m5a1_stuart/american_m5a1_stuart.js";
import "./0_not_finished/american_m5a1_stuart/m5a1_stuart_aa_mg.js";
import "./0_not_finished/american_m5a1_stuart/m5a1_stuart_hull_mg.js";
import "./0_not_finished/american_m5a1_stuart/m5a1_stuart_turret.js";
import "./0_not_finished/american_m8_greyhound/american_m8_greyhound.js";
import "./0_not_finished/american_m8_greyhound/m8_greyhound_aa_mg.js";
import "./0_not_finished/american_m8_greyhound/m8_greyhound_turret.js";
import "./0_not_finished/american_m8_scott/american_m8_scott.js";
import "./0_not_finished/american_m8_scott/m8_scott_aa_mg.js";
import "./0_not_finished/american_m8_scott/m8_scott_turret.js";
import "./0_not_finished/american_willys_mb/american_willys_mb.js";
import "./0_not_finished/british_achilles/achilles_aa_mg.js";
import "./0_not_finished/british_achilles/achilles_turret.js";
import "./0_not_finished/british_achilles/achilles_wheel.js";
import "./0_not_finished/british_achilles/british_achilles.js";
import "./0_not_finished/british_archer/archer_turret.js";
import "./0_not_finished/british_archer/archer_wheel.js";
import "./0_not_finished/british_archer/british_archer.js";
import "./0_not_finished/british_churchill_iv/british_churchill_iv.js";
import "./0_not_finished/british_churchill_iv/churchill_iv_hull_mg.js";
import "./0_not_finished/british_churchill_iv/churchill_iv_turret.js";
import "./0_not_finished/british_churchill_iv/churchill_iv_wheel.js";
import "./0_not_finished/british_churchill_vii/british_churchill_vii.js";
import "./0_not_finished/british_churchill_vii/churchill_vii_hull_mg.js";
import "./0_not_finished/british_churchill_vii/churchill_vii_turret.js";
import "./0_not_finished/british_churchill_vii/churchill_vii_wheel.js";
import "./0_not_finished/british_cmp_fat/british_cmp_fat.js";
import "./0_not_finished/british_comet/british_comet.js";
import "./0_not_finished/british_comet/comet_hull_mg.js";
import "./0_not_finished/british_comet/comet_turret.js";
import "./0_not_finished/british_comet/comet_wheel.js";
import "./0_not_finished/british_cromwell_iv/british_cromwell_iv.js";
import "./0_not_finished/british_cromwell_iv/cromwell_iv_hull_mg.js";
import "./0_not_finished/british_cromwell_iv/cromwell_iv_turret.js";
import "./0_not_finished/british_cromwell_iv/cromwell_wheel.js";
import "./0_not_finished/british_humber_scout_car/british_humber_scout_car.js";
import "./0_not_finished/british_humber_scout_car/humber_scout_bren.js";
import "./0_not_finished/british_sexton/british_sexton.js";
import "./0_not_finished/british_sexton/sexton_aa_mg.js";
import "./0_not_finished/british_sexton/sexton_turret.js";
import "./0_not_finished/british_sexton/sexton_wheel.js";
import "./0_not_finished/british_sherman_vc_firefly/british_sherman_vc_firefly.js";
import "./0_not_finished/british_sherman_vc_firefly/firefly_vc_aa_mg.js";
import "./0_not_finished/british_sherman_vc_firefly/firefly_vc_turret.js";
import "./0_not_finished/british_sherman_vc_firefly/firefly_wheel.js";
import "./0_not_finished/british_universal_carrier/british_universal_carrier.js";
import "./0_not_finished/british_universal_carrier/universal_carrier_bren.js";
import "./0_not_finished/british_universal_carrier/universal_carrier_wheel.js";
import "./0_not_finished/british_valentine_iii/british_valentine_iii.js";
import "./0_not_finished/british_valentine_iii/valentine_iii_turret.js";
import "./0_not_finished/british_valentine_iii/valentine_iii_wheel.js";
import "./0_not_finished/hungarian_toldi_iia/hungarian_toldi_iia.js";
import "./0_not_finished/hungarian_toldi_iia/toldi_iia_turret.js";
import "./0_not_finished/hungarian_toldi_iia/toldi_iia_wheel.js";
import "./0_not_finished/hungarian_turan_ii/hungarian_turan_ii.js";
import "./0_not_finished/hungarian_turan_ii/turan_ii_hull_mg.js";
import "./0_not_finished/hungarian_turan_ii/turan_ii_turret.js";
import "./0_not_finished/hungarian_turan_ii/turan_ii_wheel.js";
import "./0_not_finished/hungarian_zrinyi_ii/hungarian_zrinyi_ii.js";
import "./0_not_finished/hungarian_zrinyi_ii/zrinyi_ii_turret.js";
import "./0_not_finished/hungarian_zrinyi_ii/zrinyi_ii_wheel.js";
import "./0_not_finished/italian_l6_40/italian_l6_40.js";
import "./0_not_finished/italian_l6_40/l6_40_turret.js";
import "./0_not_finished/italian_l6_40/l6_40_wheel.js";
import "./0_not_finished/italian_semovente_90_53/italian_semovente_90_53.js";
import "./0_not_finished/italian_semovente_90_53/semovente_90_53_turret.js";
import "./0_not_finished/italian_semovente_90_53/semovente_90_53_wheel.js";
import "./0_not_finished/japanese_type_1_ho_ni/ho_ni_turret.js";
import "./0_not_finished/japanese_type_1_ho_ni/ho_ni_wheel.js";
import "./0_not_finished/japanese_type_1_ho_ni/japanese_type_1_ho_ni.js";
import "./0_not_finished/japanese_type_95_ha_go/ha_go_hull_mg.js";
import "./0_not_finished/japanese_type_95_ha_go/ha_go_rear_mg.js";
import "./0_not_finished/japanese_type_95_ha_go/ha_go_turret.js";
import "./0_not_finished/japanese_type_95_ha_go/ha_go_wheel.js";
import "./0_not_finished/japanese_type_95_ha_go/japanese_type_95_ha_go.js";
import "./0_not_finished/japanese_type_97_chi_ha/chi_ha_hull_mg.js";
import "./0_not_finished/japanese_type_97_chi_ha/chi_ha_rear_mg.js";
import "./0_not_finished/japanese_type_97_chi_ha/chi_ha_turret.js";
import "./0_not_finished/japanese_type_97_chi_ha/chi_ha_wheel.js";
import "./0_not_finished/japanese_type_97_chi_ha/japanese_type_97_chi_ha.js";
import "./0_not_finished/japanese_type_97_shinhoto_chi_ha/japanese_type_97_shinhoto_chi_ha.js";
import "./0_not_finished/japanese_type_97_shinhoto_chi_ha/shinhoto_chi_ha_hull_mg.js";
import "./0_not_finished/japanese_type_97_shinhoto_chi_ha/shinhoto_chi_ha_rear_mg.js";
import "./0_not_finished/japanese_type_97_shinhoto_chi_ha/shinhoto_chi_ha_turret.js";

import "./civilian/red_bicycle/bicycle_wheel.js";
import "./civilian/red_bicycle/red_bicycle.js";
import "./german/german_8cm_mortar/german_8cm_mortar.js";
import "./german/german_8cm_mortar/german_8cm_mortar_turret.js";
import "./german/german_fa223/fa_223_rotor.js";
import "./german/german_fa223/german_fa_223_drache.js";
import "./german/german_ig_18/german_ig_18.js";
import "./german/german_ig_18/ig18_turret.js";
import "./german/german_jagdpanzer_38t_hetzer/german_jagdpanzer_38t_hetzer.js";
import "./german/german_jagdpanzer_38t_hetzer/jagdpanzer_38t_main_gun.js";
import "./german/german_jagdpanzer_38t_hetzer/panzer38t_wheel.js";
import "./german/german_jagdpanzer_38t_hetzer/remote_mg34_turret.js";
import "./german/german_jagdpanzer_iv/german_jagdpanzer_iv.js";
import "./german/german_jagdpanzer_iv/german_jagdpanzer_iv_late.js";
import "./german/german_jagdpanzer_iv/jagdpanzer_iv_main_gun.js";
import "./german/german_jagdpanzer_iv/remote_mg42_turret.js";
import "./german/german_ju88/german_ju88.js";
import "./german/german_kubelwagen/german_kubelwagen.js";
import "./german/german_kubelwagen/german_kubelwagen_camo.js";
import "./german/german_kubelwagen/volkswagen_wheel.js";
import "./german/german_mg151_ground/german_mg151_ground.js";
import "./german/german_mg151_ground/mg151_ground_turret.js";
import "./0_not_finished/german_bergepanther/bergepanther_hull_mg.js";
import "./0_not_finished/german_bergepanther/german_bergepanther.js";
import "./0_not_finished/german_flak_18/flak18_turret.js";
import "./0_not_finished/german_flak_18/german_flak_18.js";
import "./0_not_finished/german_flakpanzer_38t/flakpanzer_38t_turret.js";
import "./0_not_finished/german_flakpanzer_38t/german_flakpanzer_38t.js";
import "./0_not_finished/german_flakzwilling_43/flakzwilling_43_turret.js";
import "./0_not_finished/german_flakzwilling_43/flakzwilling_43_wheel.js";
import "./0_not_finished/german_flakzwilling_43/german_flakzwilling_43.js";
import "./0_not_finished/german_grille_ausf_h/german_grille_ausf_h.js";
import "./0_not_finished/german_grille_ausf_h/grille_ausf_h_turret.js";
import "./0_not_finished/german_jagdpanther/german_jagdpanther.js";
import "./0_not_finished/german_jagdpanther/jagdpanther_hull_mg.js";
import "./0_not_finished/german_jagdpanther/jagdpanther_turret.js";
import "./0_not_finished/german_jagdtiger/german_jagdtiger.js";
import "./0_not_finished/german_jagdtiger/jagdtiger_hull_mg.js";
import "./0_not_finished/german_jagdtiger/jagdtiger_turret.js";
import "./0_not_finished/german_kugelblitz/german_kugelblitz.js";
import "./0_not_finished/german_kugelblitz/kugelblitz_hull_mg.js";
import "./0_not_finished/german_kugelblitz/kugelblitz_turret.js";
import "./0_not_finished/german_marder_iii_m/german_marder_iii_m.js";
import "./0_not_finished/german_marder_iii_m/marder_iii_m_turret.js";
import "./0_not_finished/german_maus/german_maus.js";
import "./0_not_finished/german_maus/maus_hull_mg.js";
import "./0_not_finished/german_maus/maus_turret.js";
import "./0_not_finished/german_nashorn/german_nashorn.js";
import "./0_not_finished/german_nashorn/nashorn_turret.js";
import "./0_not_finished/german_opel_blitz_ambulance/german_opel_blitz_ambulance.js";
import "./0_not_finished/german_ostwind/german_ostwind.js";
import "./0_not_finished/german_ostwind/ostwind_hull_mg.js";
import "./0_not_finished/german_ostwind/ostwind_turret.js";
import "./0_not_finished/german_pak_36/german_pak_36.js";
import "./0_not_finished/german_pak_36/pak36_turret.js";
import "./0_not_finished/german_panther_ausf_a/german_panther_ausf_a.js";
import "./0_not_finished/german_panther_ausf_a/panther_a_hull_mg.js";
import "./0_not_finished/german_panther_ausf_a/panther_a_turret.js";
import "./0_not_finished/german_panther_ausf_g/german_panther_ausf_g.js";
import "./0_not_finished/german_panther_ausf_g/panther_g_hull_mg.js";
import "./0_not_finished/german_panther_ausf_g/panther_g_turret.js";
import "./0_not_finished/german_panzer_ii_luchs/german_panzer_ii_luchs.js";
import "./0_not_finished/german_panzer_ii_luchs/panzer_ii_luchs_turret.js";
import "./0_not_finished/german_panzer_iii_ausf_n/german_panzer_iii_ausf_n.js";
import "./0_not_finished/german_panzer_iii_ausf_n/panzer_iii_n_hull_mg.js";
import "./0_not_finished/german_panzer_iii_ausf_n/panzer_iii_n_turret.js";
import "./0_not_finished/german_panzer_iv_70_a/german_panzer_iv_70_a.js";
import "./0_not_finished/german_panzer_iv_70_a/panzer_iv_70_a_turret.js";
import "./0_not_finished/german_sd_kfz_250/german_sd_kfz_250.js";
import "./0_not_finished/german_sd_kfz_250/sd_kfz_250_mg34_turret.js";
import "./0_not_finished/german_sd_kfz_250_9/german_sd_kfz_250_9.js";
import "./0_not_finished/german_sd_kfz_250_9/sd_kfz_250_9_turret.js";
import "./0_not_finished/german_sig_33/german_sig_33.js";
import "./0_not_finished/german_sig_33/sig33_turret.js";
import "./0_not_finished/german_stug_iv/german_stug_iv.js";
import "./0_not_finished/german_stug_iv/stug_iv_turret.js";
import "./0_not_finished/german_sturmpanzer_iv/german_sturmpanzer_iv.js";
import "./0_not_finished/german_sturmpanzer_iv/sturmpanzer_iv_hull_mg.js";
import "./0_not_finished/german_sturmpanzer_iv/sturmpanzer_iv_turret.js";
import "./0_not_finished/german_sturmtiger/german_sturmtiger.js";
import "./0_not_finished/german_sturmtiger/sturmtiger_hull_mg.js";
import "./0_not_finished/german_sturmtiger/sturmtiger_turret.js";
import "./0_not_finished/german_tiger_ii/german_tiger_ii.js";
import "./0_not_finished/german_tiger_ii/tiger_ii_hull_mg.js";
import "./0_not_finished/german_tiger_ii/tiger_ii_turret.js";
import "./0_not_finished/soviet_bm_13n_zis_151/bm_13n_zis_151_turret.js";
import "./0_not_finished/soviet_bm_13n_zis_151/soviet_bm_13n_zis_151.js";
import "./0_not_finished/soviet_gaz_67/soviet_gaz_67.js";
import "./0_not_finished/soviet_gaz_aaa/soviet_gaz_aaa.js";
import "./0_not_finished/soviet_il_2/il2_nose_guns.js";
import "./0_not_finished/soviet_il_2/il2_rear_gun.js";
import "./0_not_finished/soviet_il_2/soviet_il_2.js";
import "./0_not_finished/soviet_isu_152/isu_152_turret.js";
import "./0_not_finished/soviet_isu_152/soviet_isu_152.js";
import "./0_not_finished/soviet_komintern/komintern_wheel.js";
import "./0_not_finished/soviet_komintern/soviet_komintern.js";
import "./0_not_finished/soviet_kv_85/kv_85_turret.js";
import "./0_not_finished/soviet_kv_85/soviet_kv_85.js";
import "./0_not_finished/soviet_ml_20/soviet_ml_20.js";
import "./0_not_finished/soviet_ml_20/soviet_ml_20_turret.js";
import "./0_not_finished/soviet_ml_20/soviet_ml_20_wheel.js";
import "./0_not_finished/soviet_pe_2/pe2_dorsal_gun.js";
import "./0_not_finished/soviet_pe_2/pe2_nose_guns.js";
import "./0_not_finished/soviet_pe_2/pe2_ventral_gun.js";
import "./0_not_finished/soviet_pe_2/pe2_waist_gun.js";
import "./0_not_finished/soviet_pe_2/soviet_pe_2.js";
import "./0_not_finished/soviet_su_122/soviet_su_122.js";
import "./0_not_finished/soviet_su_122/su_122_turret.js";
import "./0_not_finished/soviet_su_152/soviet_su_152.js";
import "./0_not_finished/soviet_su_152/su_152_turret.js";
import "./0_not_finished/soviet_t44/soviet_t44.js";
import "./0_not_finished/soviet_t44/t44_turret.js";
import "./0_not_finished/soviet_voroshilovets/soviet_voroshilovets.js";
import "./0_not_finished/soviet_voroshilovets/voroshilovets_wheel.js";
import "./0_not_finished/soviet_ya_12/soviet_ya_12.js";
import "./0_not_finished/soviet_ya_12/ya_12_wheel.js";
import "./0_not_finished/soviet_zis_6_bz35/soviet_zis_6_bz35.js";
import "./german/german_military_bicycle/german_military_bicycle.js";
import "./german/german_pak40/german_pak40.js";
import "./german/german_pak40/pak40_turret.js";
import "./german/german_pak40/pak_wheel.js";
import "./german/german_panzer_iv/german_panzer_iv_ausf_g.js";
import "./german/german_panzer_iv/german_panzer_iv_ausf_h.js";
import "./german/german_panzer_iv/german_panzer_iv_ausf_j.js";
import "./german/german_panzer_iv/panzer_iv_g_turret.js";
import "./german/german_panzer_iv/panzer_iv_h_turret.js";
import "./german/german_panzer_iv/panzer_iv_hull_mg.js";
import "./german/german_panzer_iv/panzer_iv_j_turret.js";
import "./german/german_panzer_iv/panzeriv_wheel.js";
import "./german/german_panzer_vi/german_panzer_vi_ausf_e.js";
import "./german/german_panzer_vi/german_panzer_vi_ausf_e_camo1.js";
import "./german/german_panzer_vi/nahverteidigungswaffe_turret.js";
import "./german/german_panzer_vi/panzer_vi_ausf_e_hull_mg.js";
import "./german/german_panzer_vi/panzer_vi_ausf_e_turret.js";
import "./german/german_panzerjager_tiger_p/elefant_turret.js";
import "./german/german_panzerjager_tiger_p/german_panzerjager_tiger_p_elefant.js";
import "./german/german_panzerjager_tiger_p/german_panzerjager_tiger_p_elefant_camo1.js";
import "./german/german_panzerjager_tiger_p/german_panzerjager_tiger_p_elefant_camo2.js";
import "./german/german_rso/german_rso.js";
import "./german/german_rso/german_rso_pak.js";
import "./german/german_rso/rso_wheel.js";
import "./german/german_sd_kfz_10/german_sd_kfz_10.js";
import "./german/german_sd_kfz_10/german_sd_kfz_10_base.js";
import "./german/german_sd_kfz_10/german_sd_kfz_10_camo.js";
import "./german/german_sd_kfz_222/german_sd_kfz_222.js";
import "./german/german_sd_kfz_222/german_sd_kfz_222_camo.js";
import "./german/german_sd_kfz_222/sd_kfz_222_turret.js";
import "./german/german_sd_kfz_234/234_1_turret.js";
import "./german/german_sd_kfz_234/234_2_turret.js";
import "./german/german_sd_kfz_234/german_sd_kfz_234_1.js";
import "./german/german_sd_kfz_234/german_sd_kfz_234_2.js";
import "./german/german_sd_kfz_234/german_sd_kfz_234_base.js";
import "./german/german_sd_kfz_251/251_21_turret.js";
import "./german/german_sd_kfz_251/251_2_turret.js";
import "./german/german_sd_kfz_251/251_9_late_turret.js";
import "./german/german_sd_kfz_251/251_9_turret.js";
import "./german/german_sd_kfz_251/251_pak40_turret.js";
import "./german/german_sd_kfz_251/251_wheel.js";
import "./german/german_sd_kfz_251/german_sd_kfz_251_1.js";
import "./german/german_sd_kfz_251/german_sd_kfz_251_2.js";
import "./german/german_sd_kfz_251/german_sd_kfz_251_21.js";
import "./german/german_sd_kfz_251/german_sd_kfz_251_22.js";
import "./german/german_sd_kfz_251/german_sd_kfz_251_23.js";
import "./german/german_sd_kfz_251/german_sd_kfz_251_9.js";
import "./german/german_sd_kfz_251/german_sd_kfz_251_9_late.js";
import "./german/german_sd_kfz_251/german_sd_kfz_251_base.js";
import "./german/german_sd_kfz_251/sd_kfz_251_mg34_turret.js";
import "./german/german_smg42/german_smg42.js";
import "./german/german_smg42/smg42_turret.js";
import "./german/german_stug_iii/german_stug_iii_ausf_g.js";
import "./german/german_stug_iii/german_stug_iii_ausf_g_camo1.js";
import "./german/german_stug_iii/stug_iii_ausf_g_main_gun.js";
import "./german/german_stug_iii/stug_iii_wheel.js";
import "./german/german_t34_747r/german_t34_747r.js";
import "./german/german_t34_747r/german_t34_747r_camo.js";
import "./soviet/soviet_37mm/37mm_m1939_61k_turret.js";
import "./soviet/soviet_37mm/gun_carriage_wheel.js";
import "./soviet/soviet_37mm/soviet_37mm_m1939_61k_aa_gun_carriage.js";
import "./soviet/soviet_82mm_mortar/soviet_82mm_mortar.js";
import "./soviet/soviet_82mm_mortar/soviet_82mm_mortar_turret.js";
import "./soviet/soviet_ba64/ba_64_turret.js";
import "./soviet/soviet_ba64/soviet_ba_64.js";
import "./soviet/soviet_dodge_wc/g505_wheel.js";
import "./soviet/soviet_dodge_wc/soviet_dodge_g505_wc.js";
import "./soviet/soviet_gaz_61/soviet_gaz_61.js";
import "./soviet/soviet_is_2/is_2_turret.js";
import "./soviet/soviet_is_2/is_2_wheel.js";
import "./soviet/soviet_is_2/soviet_is_2.js";
import "./soviet/soviet_su_100/soviet_su_100.js";
import "./soviet/soviet_su_100/su_100_turret.js";
import "./soviet/soviet_su_76/soviet_su_76.js";
import "./soviet/soviet_su_76/su_76_turret.js";
import "./soviet/soviet_su_85/soviet_su_85.js";
import "./soviet/soviet_su_85/soviet_su_85m.js";
import "./soviet/soviet_su_85/su_85_turret.js";
import "./soviet/soviet_su_85/su_85m_turret.js";
import "./soviet/soviet_t20/soviet_t20.js";
import "./soviet/soviet_t20/t20_turret.js";
import "./soviet/soviet_t20/t20_wheel.js";
import "./soviet/soviet_t34_76/soviet_t34_76_model_1943.js";
import "./soviet/soviet_t34_76/t34_76_model_1943_turret.js";
import "./soviet/soviet_t34_76/t34_hull_mg_turret.js";
import "./soviet/soviet_t34_76/t34_wheel.js";
import "./soviet/soviet_t34_85/soviet_t34_85.js";
import "./soviet/soviet_t34_85/t34_85_turret.js";
import "./soviet/soviet_t70/soviet_t70.js";
import "./soviet/soviet_t70/t70_turret.js";
import "./soviet/soviet_zis_3_76mm_field_gun/soviet_zis_3.js";
import "./soviet/soviet_zis_3_76mm_field_gun/soviet_zis_3_turret.js";
import "./soviet/soviet_zis_5/gimp/soviet_zis_5.js";
