/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes :
 */

import { copy } from "../ts_compat/copy.js";
import { py_round } from "../ts_compat/python_semantics.js";
import * as math_2d from "./math_2d.js";

function same_coords(a: any, b: any): boolean {
    // Python compares lists by value. JS compares them by reference.
    if (a == null || b == null || a.length !== b.length) {
        return false;
    }
    for (let i = 0; i < a.length; i++) {
        if (a[i] !== b[i]) {
            return false;
        }
    }
    return true;
}

export class WorldObject {

    world: any;
    name: any;
    description: string;
    spawn_time: any;
    world_builder_identity: string;
    image_list: any;
    image_index: number;
    image: any;
    image_size: any;
    image_center: any;
    image_rotation_offset: number[];
    image_blit_offset: any;
    reset_image: boolean;
    scale_modifier: number;
    minimum_visible_scale: number;
    world_coords: number[];
    last_world_coords: number[];
    altitude: number;
    volume: number;
    weight: number;
    drag_coefficient: number;
    frontal_area: number;
    screen_coords: number[];
    rotation_angle: number;
    heading: number[];
    render: boolean;
    no_update: boolean;
    no_save: boolean;
    in_world: boolean;
    is_player: boolean;
    is_human: boolean;
    is_vehicle: boolean;
    is_airplane: boolean;
    is_gun: boolean;
    is_gun_magazine: boolean;
    is_grenade: boolean;
    is_handheld_antitank: boolean;
    is_throwable: boolean;
    is_radio: boolean;
    is_large_human_pickup: boolean;
    is_container: boolean;
    is_ammo_container: boolean;
    is_projectile: boolean;
    is_consumable: boolean;
    is_medical: boolean;
    is_particle_effect: boolean;
    is_turret: boolean;
    is_rotor: boolean;
    is_towable: boolean;
    is_building: boolean;
    is_map_pointer: boolean;
    is_furniture: boolean;
    is_ground_texture: boolean;
    is_body: boolean;
    is_vehicle_wreck: boolean;
    is_hit_marker: boolean;
    is_liquid: boolean;
    is_solid: boolean;
    is_gas: boolean;
    is_melee: boolean;
    is_gun_mag_carrier: boolean;
    is_wearable: boolean;
    large_pickup_offset: number[];
    ai: any;
    collision: boolean;
    collision_radius: number;
    bounding_circles: any[];
    render_level: any;
    static_render_level: boolean;
    id: number;
    grid_square: any;

    constructor(world: any, IMAGE_LIST: any, AI: any) {

        this.world = world;
        this.name = null;
        this.description = ""; // extra flavor text
        // this gets set every time a object is added to the world
        // in world.world_seconds
        this.spawn_time = null;

        // string that tells world_builder how to spawn this object
        // used for saving/loading objects
        this.world_builder_identity = "";

        // list of images, the AI will set image_index to the current one
        //   that should be used
        // human [default(standing?),walking,fighting,dead]
        // building [outside, inside]
        this.image_list = IMAGE_LIST;
        // the index of the image in the list that should be rendered
        this.image_index = 0;

        // the actual rotated image object. set by graphics_engine
        this.image = null;

        // image width, height. set by graphics_engine
        this.image_size = null;
        // image center. calculated by graphics_engine
        this.image_center = null;
        // offset of the sprite rotation origin from the source image
        // center, in pixels (world units at scale 1).
        // [0, 0] rotates around the image center (default)
        this.image_rotation_offset = [0, 0];
        // blit offset so the rotation origin lands on screen_coords.
        // set by the graphics engine
        this.image_blit_offset = null;

        // tell graphicsEngine to reset the image (need to rotate, etc)
        this.reset_image = true;

        // objects that fly set their own scale relative to their elevation and the global scale
        // should probably never be negative unless if we start simulating uh holes in the ground
        this.scale_modifier = 0;

        // if the object scale (world scale + scale_modifier) is under
        // this it won't be rendered.
        // Lowered from 0.1 so we can actually zoom out far for long-range
        // visibility. Small clutter still sets 0.4 explicitly and will hide itself.
        this.minimum_visible_scale = 0.005;

        // updated by the object AI
        this.world_coords = [0, 0];
        this.last_world_coords = [0, 0]; // used to check for movement

        // altitude above ground in meters
        this.altitude = 0;

        // - physics stuff -
        // for containers this is the max volume / max capacity
        // for liquids and most other things this is the current actual volume
        this.volume = 0; // liters.
        this.weight = 0; // kilograms
        this.drag_coefficient = 0.8;
        this.frontal_area = 0; // square meters

        // updated automatically by the graphic engine when
        //   the object is renderable
        this.screen_coords = [0., 0.];

        // rotation_angle - mainly used to rotate the object sprite. in degrees
        this.rotation_angle = 0.;

        // heading is a direction vector used by some objects
        // can be set with math_2d.get_heading_vector
        this.heading = [0, 0];

        // checked by graphics_2d_pygame.update_render_info
        // to determine whether to render the object or not
        // this is used RARELY for special effects like passengers of vehicles
        this.render = true;

        // ---- descriptor bools ----------------------------

        // for objects with no logic. update() will not be called
        this.no_update = false;

        // objects that should not be saved
        this.no_save = false;

        // whether the object has been added to the world with world.add_object
        // objects that are in a container are generally not in world
        // however things like humans always are
        // this is used for rendering and grid square placement
        this.in_world = false;

        // these are used by other objects to determine how this object can be interacted with
        // might just make this a string or something but bools are fast and easy to use
        this.is_player = false;
        this.is_human = false; // something that has ai_human

        // note - more specific vehicle categories done in the ai_vehicle class
        this.is_vehicle = false;
        this.is_airplane = false;
        this.is_gun = false;
        this.is_gun_magazine = false; // something that has ai_magazine
        this.is_grenade = false;
        this.is_handheld_antitank = false;
        this.is_throwable = false; // something that can be thrown
        this.is_radio = false;
        this.is_large_human_pickup = false; // fills a large pickup slot
        this.is_container = false; // object that stores other objects
        this.is_ammo_container = false; // contains ammo. note this should go away
        this.is_projectile = false;
        this.is_consumable = false;
        this.is_medical = false; // general medical objects. bandage / pain pills / etc
        this.is_particle_effect = false; // smoke/whatever. used to set a higher z level
        this.is_turret = false;
        this.is_rotor = false;
        this.is_towable = false; // indicates whether a object can be towed by a vehicle

        this.is_building = false;
        this.is_map_pointer = false;
        this.is_furniture = false;
        this.is_ground_texture = false;

        this.is_body = false; // dead human
        this.is_vehicle_wreck = false; // dead vehicle wreck

        this.is_hit_marker = false;

        // state of matter
        this.is_liquid = false;
        this.is_solid = true;
        this.is_gas = false;

        // stuff that i don't think is used at the moment
        this.is_melee = false; // melee close combat weapon like a dagger
        this.is_gun_mag_carrier = false;

        // wearables are clothing, helmets, etc
        this.is_wearable = false;

        // ---- \ descriptor bools ----------------------------

        // how this object should be offset if it is carried by a human
        this.large_pickup_offset = [10, 0];

        // AI where any unique code for the object is held
        // note that 'AI' is a class that is passed in
        this.ai = new AI(this);

        // collision (bool) - used by world class
        // true - obj will be added to collision list
        // false - obj will not be added to collision list, nothing can collide with it
        this.collision = true;
        // radius of collision circle in world coords
        this.collision_radius = 5;

        this.bounding_circles = [];
        // each is [[offset_x,offset_y],radius]

        // render level kind of a 'z' layer
        // see graphics_2d_pygame for the current list of levels
        this.render_level = null;
        this.static_render_level = false;
        // doesn't do much here, should also be called after all variables are set by the spawner
        this.reset_render_level();

        this.id = 0;

        // the world_grid_square the object is in
        this.grid_square = null;
    }

    // ---------------------------------------------------------------------------
    add_inventory(ITEM: any): void {
        this.ai.handle_event("add_inventory", ITEM);
    }

    // ---------------------------------------------------------------------------
    remove_inventory(ITEM: any): void {
        this.ai.handle_event("remove_inventory", ITEM);
    }

    // ---------------------------------------------------------------------------
    reset_render_level(): void {
        // reset render level to defaults based on object type

        if (this.static_render_level) {
            return;
        }

        if (this.is_ground_texture) {
            this.render_level = 0;
        } else if (this.is_building) {
            this.render_level = 1;
        } else if (this.is_gun) {
            this.render_level = 2;
        } else if (this.is_vehicle) {
            this.render_level = 3;
        } else if (this.is_container) {
            this.render_level = 3;
        } else if (this.is_rotor) {
            this.render_level = 4;
        } else if (this.is_particle_effect) {
            this.render_level = 4;
        } else if (this.is_turret) {
            this.render_level = 4;
        } else if (this.is_human) {
            this.render_level = 5;
        } else if (this.is_hit_marker) {
            this.render_level = 6;
        } else {
            this.render_level = 2;
        }
    }

    // ---------------------------------------------------------------------------
    update(): void {
        this.ai.update();
        this.update_scale();
        this.update_physics();
        this.update_grid_square();
    }

    // ---------------------------------------------------------------------------
    update_grid_square(): void {
        // updates the grid square if movement is detected
        // grid square controls rendering and collision, we do not want to be there if
        // we are technically not in the world
        if (this.in_world) {
            if (!same_coords(this.last_world_coords, this.world_coords)) {
                this.last_world_coords = copy(this.world_coords);
                this.world.grid_manager.update_wo_object_square(this);
            }
        }
    }

    // ---------------------------------------------------------------------------
    update_physics(): void {

        // gravity
        if (this.altitude > 0) {
            this.render_level = 6;
            this.altitude += (math_2d.GRAVITY * this.world.time_passed_seconds);
            if (this.altitude <= 0) {
                this.altitude = 0;
                this.reset_render_level();
            }
        }
    }

    // ---------------------------------------------------------------------------
    update_scale(): void {
        // update scale of object relative to world

        if (this.altitude == 0) {
            this.scale_modifier = 0;
        } else {
            const new_modifier = py_round(0.001 * this.altitude, 2);
            if (new_modifier != this.scale_modifier) {
                this.scale_modifier = new_modifier;
                this.reset_image = true;

                // if player or vehicle with player in it ..
                // theoretically also change the global scale by the amount that it changed
                // and reset every obj. otherwise the player relative scale will change
            }
        }
    }

    // ---------------------------------------------------------------------------
    wo_start(): void {
        // add object to world
        this.world.add_queue.push(this);
    }

    // ---------------------------------------------------------------------------
    wo_stop(): void {
        // remove object from world
        this.world.remove_queue.push(this);
    }
}
