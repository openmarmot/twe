/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes : A (gun) magazine is a object that holds projectiles
 */

export class AIMagazine {
    owner: any;
    compatible_guns: any[];
    compatible_projectiles: any[];
    capacity: number;
    removable: boolean;
    projectiles: any[];
    disintegrating: boolean;
    use_antitank: boolean;
    use_antipersonnel: boolean;

    constructor(owner: any) {
        this.owner = owner;
        // list of compatible gun names
        this.compatible_guns = [];

        // list of compatible projectiles
        // from projectile_data dict in penetration_calculator.py
        this.compatible_projectiles = [];

        // int max number of projectiles
        this.capacity = 0;

        // whether the magazine is integrated into the gun or not
        this.removable = true;

        // list of projectiles (world_object)
        this.projectiles = [];

        // disentegrating magazines dissapear from the world when they are emptied
        // done by the ai_human reloading code
        this.disintegrating = false;

        // gives the AI hints on how to use this weapon
        // set by worldbuilder.load_magazine
        this.use_antitank = false;
        this.use_antipersonnel = false;
    }

    // ---------------------------------------------------------------------------
    update(): void {
        // overrides base update
    }
}
