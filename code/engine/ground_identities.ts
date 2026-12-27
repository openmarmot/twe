/**
 * Shared Eastern Front steppe ground, plate, and cover identities.
 *
 * repo : https://github.com/openmarmot/twe
 */

export const STEPPE_TILE_SIZE = 512;
export const STEPPE_GROUND_IMAGE = "steppe_ground";
export const STEPPE_GROUND_COLOR = [128, 102, 77];

export const FOREST_FLOOR_SIZE = 292;
export const FOREST_DUFF_SIZE = 236;
export const MEADOW_PATCH_SIZE = 318;
export const GRASS_TUFT_SIZE = 46;
export const LOW_SCRUB_SIZE = 58;

export const GROUND_PLATE_IDENTITIES = [
    "forest_floor",
    "forest_duff",
    "meadow_patch",
];

export const GROUND_COVER_IDENTITIES = [
    "grass_tuft",
    "low_scrub",
];

export const GROUND_DECOR_IDENTITIES = [
    "forest_floor",
    "forest_duff",
    "meadow_patch",
    "grass_tuft",
    "low_scrub",
];

export const GROUND_PLATE_SIZE: Record<string, number> = {
    "forest_floor": FOREST_FLOOR_SIZE,
    "forest_duff": FOREST_DUFF_SIZE,
    "meadow_patch": MEADOW_PATCH_SIZE,
};

export const GROUND_COVER_SIZE: Record<string, number> = {
    "grass_tuft": GRASS_TUFT_SIZE,
    "low_scrub": LOW_SCRUB_SIZE,
};

export const GROUND_VEGETATION_RADIUS: Record<string, number> = {
    "forest_floor": 118,
    "forest_duff": 92,
    "meadow_patch": 126,
    "grass_tuft": 16,
    "low_scrub": 22,
};

export function is_ground_plate_identity(identity: any): boolean {
    return GROUND_PLATE_IDENTITIES.indexOf(identity) !== -1;
}

export function is_ground_cover_identity(identity: any): boolean {
    return GROUND_COVER_IDENTITIES.indexOf(identity) !== -1;
}

export function is_ground_decor_identity(identity: any): boolean {
    return GROUND_DECOR_IDENTITIES.indexOf(identity) !== -1;
}

export function ground_vegetation_radius(identity: string): number {
    if (Object.prototype.hasOwnProperty.call(GROUND_VEGETATION_RADIUS, identity)) {
        return GROUND_VEGETATION_RADIUS[identity];
    }
    return 40;
}
