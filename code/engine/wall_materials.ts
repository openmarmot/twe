/**
 * Wall materials, thickness, and armor-equivalent factors for buildings
 * and earthworks.
 *
 * wall_thickness_cm is real wall thickness in centimetres.
 * Armor-equivalent millimetres, compared with the same penetration
 * table used against vehicle armor:
 *   armor_eq_mm = wall_thickness_cm * factor[material][round_class]
 *
 * Round classes:
 *   SA   rifle and MG rounds up to 20 mm
 *   AP   37 mm and larger AP, APHE, HE, and solid shot
 *   HEAT shaped-charge jets
 *
 * Factors are millimetres of armor-equivalent per centimetre of wall.
 *
 * Typical 1944-45 Eastern European values:
 *   canvas tent          0.4 cm
 *   timber cottage/barn  16-20 cm
 *   brick house          38-50 cm
 *   stone church         70-90 cm
 *   concrete hangar      25-35 cm
 *   earth dugout         80-100 cm
 *   earth revetment      320-360 cm
 *   sandbag flak pit     90-120 cm
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../ts_compat/random.js";

export const WALL_MATERIALS = [
    "timber",
    "brick",
    "stone",
    "concrete",
    "earth",
    "canvas",
    "sandbag",
];

export type RoundClass = "SA" | "AP" | "HEAT";

// mm armor-equivalent per cm of wall, by round class
export const WALL_MATERIAL_FACTORS: Record<string, Record<RoundClass, number>> = {
    "canvas": { "SA": 0.08, "AP": 0.05, "HEAT": 0.05 },
    "timber": { "SA": 0.18, "AP": 0.20, "HEAT": 1.0 },
    "brick": { "SA": 0.60, "AP": 0.45, "HEAT": 4.0 },
    "stone": { "SA": 0.75, "AP": 0.95, "HEAT": 5.0 },
    "concrete": { "SA": 1.30, "AP": 1.10, "HEAT": 4.5 },
    "earth": { "SA": 0.11, "AP": 0.34, "HEAT": 3.5 },
    "sandbag": { "SA": 0.16, "AP": 0.40, "HEAT": 4.0 },
};

// blast remaining after one wall of this material
export const WALL_BLAST_FACTOR: Record<string, number> = {
    "canvas": 0.72,
    "timber": 0.42,
    "brick": 0.16,
    "stone": 0.08,
    "concrete": 0.10,
    "earth": 0.06,
    "sandbag": 0.12,
};

export function set_wall(obj: any, material: string, thickness_cm: number): void {
    obj.wall_material = material;
    obj.wall_thickness_cm = thickness_cm;
}

export function wall_armor_equivalent(
    material: any,
    thickness_cm: any,
    round_class_name: RoundClass = "AP",
): number {
    const row = WALL_MATERIAL_FACTORS[String(material)];
    const thickness = Number(thickness_cm) || 0;
    if (row == null || thickness <= 0) {
        return 0;
    }
    const factor = row[round_class_name];
    if (!(factor > 0)) {
        return 0;
    }
    return thickness * factor;
}

export function object_has_wall(obj: any): boolean {
    if (obj == null) {
        return false;
    }
    const thickness = Number(obj.wall_thickness_cm) || 0;
    const material = obj.wall_material;
    return thickness > 0 && typeof material === "string" && material.length > 0;
}

export function wall_blast_factor(obj: any): number {
    if (!object_has_wall(obj)) {
        return 1;
    }
    const factor = WALL_BLAST_FACTOR[String(obj.wall_material)];
    if (!(factor > 0) || factor >= 1) {
        return 1;
    }
    return factor;
}

export function wall_spread_armor(armor_eq: number): number {
    // small random spread near the threshold, about +/- 8 percent
    if (armor_eq <= 0) {
        return 0;
    }
    return armor_eq * random.uniform(0.92, 1.08);
}

export function large_he_can_breach(diameter_mm: number, wall: any): boolean {
    // Large HE can blow through thin timber or canvas and burst just inside.
    if (!object_has_wall(wall)) {
        return false;
    }
    if (diameter_mm < 50) {
        return false;
    }
    const material = String(wall.wall_material);
    if (material !== "timber" && material !== "canvas") {
        return false;
    }
    const thickness = Number(wall.wall_thickness_cm) || 0;
    return thickness > 0 && thickness <= 25;
}
