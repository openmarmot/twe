/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes : this is the compressed map version of a world_object that is suitable for saving and loading
 */

export class MapObject {
    // a world object in its compressed strategic map form
    world_builder_identity: any;
    name: any;
    world_coords: any;
    rotation: any;
    inventory: any;
    // True only after the world has been saved. New map objects use []
    // because their contents are not chosen yet, and that must not look
    // like a container that was emptied and saved.
    inventory_saved: boolean;

    constructor(world_builder_identity: any, name: any, world_coords: any, rotation: any, inventory: any) {
        this.world_builder_identity = world_builder_identity; // string
        // note - if name is left as '' on initial creation of the map_object, it will get the name from world_builder.spawn_object when spawned
        this.name = name; // string
        this.world_coords = world_coords; // [x,y]
        this.rotation = rotation; // float
        this.inventory = inventory; // array of world_builder_identity strings
        this.inventory_saved = false;
    }
}
