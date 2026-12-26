/**
 * Shared Eastern Front farm field, fence, and haystack identities.
 *
 * repo : https://github.com/openmarmot/twe
 */

export const FIELD_TILE_SIZE = 480;
export const FIELD_FEATHER = 32;
export const FIELD_TILE_STEP = FIELD_TILE_SIZE - FIELD_FEATHER * 2;
export const FIELD_OPAQUE_HALF = FIELD_TILE_SIZE / 2 - FIELD_FEATHER;

export const HAYSTACK_SIZE = 88;
export const FENCE_LENGTH = 120;
export const FENCE_WIDTH = 22;

export const FIELD_IDENTITIES = [
    "field_plowed",
    "field_stubble",
    "field_pasture",
];

export const FARM_PROP_IDENTITIES = [
    "wooden_fence",
    "haystack",
];

export function is_field_identity(identity: any): boolean {
    return FIELD_IDENTITIES.indexOf(identity) !== -1;
}

export function is_farm_prop_identity(identity: any): boolean {
    return FARM_PROP_IDENTITIES.indexOf(identity) !== -1;
}
