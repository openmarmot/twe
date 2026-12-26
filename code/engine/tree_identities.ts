/**
 * Shared Eastern Front tree identities.
 *
 * repo : https://github.com/openmarmot/twe
 */

export const TREE_IDENTITIES = new Set([
    "pinus_sylvestris",
    "betula_pendula",
    "picea_abies",
    "abies_alba",
    "quercus_robur",
    "populus_tremula",
    "quercus_robur_dead",
    "pinus_sylvestris_dead",
]);

// concealment / vehicle-resistance radius in game units.
// pine keeps the original 50. larger crowns stamp a wider patch.
export const TREE_TERRAIN_RADIUS: Record<string, number> = {
    "pinus_sylvestris": 50,
    "betula_pendula": 42,
    "picea_abies": 45,
    "abies_alba": 45,
    "quercus_robur": 72,
    "populus_tremula": 47,
    "quercus_robur_dead": 58,
    "pinus_sylvestris_dead": 38,
};

export function is_tree_identity(identity: string): boolean {
    return TREE_IDENTITIES.has(identity);
}

export function tree_terrain_radius(identity: string): number {
    if (Object.prototype.hasOwnProperty.call(TREE_TERRAIN_RADIUS, identity)) {
        return TREE_TERRAIN_RADIUS[identity];
    }
    return 50;
}
