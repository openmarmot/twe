/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes : anything that is.. a wheel
 */

export class AIWheel {
    owner: any;
    compatible_vehicles: any[];
    damaged: boolean;
    destroyed: boolean;
    has_tire: boolean;
    tire_damaged: boolean;
    tire_destroyed: boolean;
    armor: number[];

    constructor(owner: any) {
        this.owner = owner;

        // note as of 8/5/2025 this isn't used for anything yet
        this.compatible_vehicles = []; // list of compatibile world_builder_identity (vehicles)

        this.damaged = false; // can be repaired
        this.destroyed = false; // cannot be repaired

        // some wheels like tank wheels don't have a inflated tire
        this.has_tire = true;
        this.tire_damaged = false;
        this.tire_destroyed = false;

        // [armor thickness,armor slope,spaced_armor_thickness]
        this.armor = [1, 0, 0];
    }

    // ---------------------------------------------------------------------------
    update(): void {
        // overrides base update
    }
}
