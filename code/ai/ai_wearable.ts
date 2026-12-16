/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes : a wearable is a piece of clothing armor, etc. something you can wear
 */

export class AIWearable {
    owner: any;
    wearable_region: string;
    armor: Record<string, number[]>;

    constructor(owner: any) {
        this.owner = owner;
        // head / whatever
        this.wearable_region = "none";
        // [side][armor thickness,armor slope,spaced_armor_thickness]
        // slope 0 degrees is vertical, 90 degrees is horizontal
        this.armor = {};
        this.armor['top'] = [0, 0, 0];
        this.armor['bottom'] = [0, 0, 0];
        this.armor['left'] = [0, 0, 0];
        this.armor['right'] = [0, 0, 0];
        this.armor['front'] = [0, 0, 0];
        this.armor['rear'] = [0, 0, 0];
    }

    // ---------------------------------------------------------------------------
    update(): void {
        // overrides base update
    }
}
