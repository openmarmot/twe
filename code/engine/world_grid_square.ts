/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes :
 */

//import built in modules

//import custom packages
import * as log from "./log.js";
import { py_int, PyError } from "../ts_compat/python_semantics.js";
import {
    heading_from_rotation,
    is_road_identity,
    road_kind_for_identity,
    road_stamp_half,
    road_type_for_identity,
    ROAD_SEGMENT_LENGTH,
} from "./road_types.js";
import { is_tree_identity, tree_terrain_radius } from "./tree_identities.js";
import {
    ground_vegetation_radius,
    is_ground_decor_identity,
} from "./ground_identities.js";

function list_remove(arr: any[], item: any): void {
    const idx = arr.indexOf(item);
    if (idx === -1) {
        throw new PyError("ValueError", "list.remove(x): x not in list");
    }
    arr.splice(idx, 1);
}

export class WorldGridSquare {
    // Represents a grid square in the 2D game world.
    i: number;
    j: number;
    top_left: number[];
    bottom_right: number[];
    grid_size: number;
    center: number[];
    terrain_grid_resolution: number;
    terrain_types: Uint8Array;
    visible: boolean;
    wo_objects: any[];
    wo_objects_update: any[];
    wo_objects_human: any[];
    wo_objects_building: any[];
    wo_objects_vehicle: any[];
    wo_objects_gun_magazine: any[];
    wo_objects_gun: any[];
    wo_objects_container: any[];
    wo_objects_radio: any[];
    wo_objects_furniture: any[];
    wo_objects_projectile_collision: any[];
    overhanging_buildings: any[];
    projectile_collision_cache: any[] | null;
    last_gun_fired: number;
    grid_manager: any;

    constructor(i: number, j: number, top_left: number[], bottom_right: number[], grid_size: number) {
        // Initialize a grid square.
        //
        // Args:
        //     i: Row index in the grid.
        //     j: Column index in the grid.
        //     top_left: (x, y) coordinates of top-left corner.
        //     bottom_right: (x, y) coordinates of bottom-right corner.
        //     grid_size: Size of the grid square in units. normally 1000

        this.i = i;
        this.j = j;
        this.top_left = top_left;
        this.bottom_right = bottom_right;
        this.grid_size = grid_size;
        this.center = [
            (top_left[0] + bottom_right[0]) / 2,
            (top_left[1] + bottom_right[1]) / 2,
        ];

        // - terrain sub grid -
        // this was 100 originally. idk what a good number is
        this.terrain_grid_resolution = 75;
        // 0=default (grass), 1=road, etc.
        // bytearray: assignment truncates to 0..255
        this.terrain_types = new Uint8Array(this.terrain_grid_resolution * this.terrain_grid_resolution);

        // set by graphic engine - whether the square is visible to the player
        this.visible = true;

        this.wo_objects = [];
        this.wo_objects_update = []; //objects with no_update=False
        this.wo_objects_human = [];
        this.wo_objects_building = [];
        this.wo_objects_vehicle = [];
        this.wo_objects_gun_magazine = [];
        this.wo_objects_gun = [];
        this.wo_objects_container = [];
        this.wo_objects_radio = [];
        this.wo_objects_furniture = [];

        // special selection for projectile collision. used by ai_projectile
        this.wo_objects_projectile_collision = [];
        // buildings whose center is in another square but whose footprint
        // overlaps this one. maintained by WorldGridManager.
        this.overhanging_buildings = [];
        // concat of the two lists above, rebuilt only when either changes
        this.projectile_collision_cache = null;

        // set by ai_gun.fire. world.world_seconds when a fun was last fired
        // starts negative so no one immediately prones
        this.last_gun_fired = -100;

        // set by WorldGridManager so add/remove can dirty the cached update list
        this.grid_manager = null;
    }

    //---------------------------------------------------------------------------
    add_wo_object(wo_object: any): void {
        //  add a wo_object to the grid square
        if (this.wo_objects.indexOf(wo_object) === -1) {
            this.wo_objects.push(wo_object);

            if (wo_object.no_update === false) {
                this.wo_objects_update.push(wo_object);
                if (this.grid_manager !== null) {
                    this.grid_manager.mark_wo_update_dirty();
                }
            }

            if (wo_object.is_human) {
                this.wo_objects_human.push(wo_object);
                this.wo_objects_projectile_collision.push(wo_object);
                this.projectile_collision_cache = null;
            } else if (wo_object.is_building) {
                this.wo_objects_building.push(wo_object);
                this.wo_objects_projectile_collision.push(wo_object);
                this.projectile_collision_cache = null;
                if (this.grid_manager !== null) {
                    this.grid_manager.mark_buildings_dirty();
                }
            } else if (wo_object.is_vehicle) {
                this.wo_objects_vehicle.push(wo_object);
                this.wo_objects_projectile_collision.push(wo_object);
                this.projectile_collision_cache = null;
            } else if (wo_object.is_gun_magazine) {
                this.wo_objects_gun_magazine.push(wo_object);
            } else if (wo_object.is_gun) {
                this.wo_objects_gun.push(wo_object);
            } else if (wo_object.is_container) {
                this.wo_objects_container.push(wo_object);
            } else if (wo_object.is_radio) {
                this.wo_objects_radio.push(wo_object);
            } else if (wo_object.is_furniture) {
                this.wo_objects_furniture.push(wo_object);
            }
        } else {
            let text = "world_grid_square.add_wo_object - ";
            text += wo_object.name + " is already in the wo_objects list";
            log.add_data("error", text, true);
        }
    }

    //---------------------------------------------------------------------------
    compute_terrain_values(): void {
        // compute terrain values

        // this is a layered overwriting approach.


        // terrain types
        // 0 -(default) open ground
        // 1 - vegetation
        // 2 - tree
        // 3 - road

        const vegetation: any[] = [];
        const haystacks = [];
        const trees = [];
        const roads = [];

        for (const wo of this.wo_objects) {
            if (is_ground_decor_identity(wo.world_builder_identity)) {
                vegetation.push(wo);
            } else if (is_tree_identity(wo.world_builder_identity)) {
                trees.push(wo);
            } else if (wo.world_builder_identity === "haystack") {
                haystacks.push(wo.world_coords);
            } else if (is_road_identity(wo.world_builder_identity)) {
                roads.push(wo);
            }
        }

        for (const wo of vegetation) {
            this.set_terrain_in_radius(
                wo.world_coords,
                ground_vegetation_radius(wo.world_builder_identity),
                1,
            );
        }

        for (const coord of haystacks) {
            this.set_terrain_in_radius(coord, 42, 1);
        }

        for (const tree of trees) {
            this.set_terrain_in_radius(
                tree.world_coords,
                tree_terrain_radius(tree.world_builder_identity),
                2,
            );
        }

        for (const road of roads) {
            this.stamp_road(road);
        }
    }

    //---------------------------------------------------------------------------
    stamp_road(wo: any): void {
        const def = road_type_for_identity(wo.world_builder_identity);
        if (def === null) {
            return;
        }
        const kind = road_kind_for_identity(wo.world_builder_identity);
        const half_w = road_stamp_half(def);
        const half_l = ROAD_SEGMENT_LENGTH / 2.0;
        const rot = Number(wo.rotation_angle);
        this.set_terrain_in_oriented_rect(
            wo.world_coords, rot, half_l, half_w, 3
        );
        if (kind === "cross") {
            this.set_terrain_in_oriented_rect(
                wo.world_coords, rot + 90, half_l, half_w, 3
            );
        } else if (kind === "t") {
            this.set_terrain_in_t_branch(wo.world_coords, rot, half_l, half_w);
        }
    }

    //---------------------------------------------------------------------------
    get_terrain_type(world_coords: number[]): number {
        // Get terrain type at local coordinates within this square (0..grid_size).
        //
        // Uses integer math to avoid float precision issues.
        // Clamps to bounds.

        // convert world_coords to local grid coords
        const local_x = world_coords[0] - this.top_left[0];
        const local_y = world_coords[1] - this.top_left[1];

        // If outside square bounds, return default terrain type
        if (local_x < 0 || local_x >= this.grid_size ||
            local_y < 0 || local_y >= this.grid_size) {
            return 0;
        }

        const ix = Math.min(this.terrain_grid_resolution - 1, py_int(local_x * this.terrain_grid_resolution / this.grid_size));
        const iy = Math.min(this.terrain_grid_resolution - 1, py_int(local_y * this.terrain_grid_resolution / this.grid_size));
        const idx = iy * this.terrain_grid_resolution + ix;
        return this.terrain_types[idx];
    }

    //---------------------------------------------------------------------------
    remove_wo_object(wo_object: any): void {
        if (this.wo_objects.indexOf(wo_object) !== -1) {
            list_remove(this.wo_objects, wo_object);

            if (wo_object.no_update === false) {
                list_remove(this.wo_objects_update, wo_object);
                if (this.grid_manager !== null) {
                    this.grid_manager.mark_wo_update_dirty();
                }
            }

            if (wo_object.is_human) {
                list_remove(this.wo_objects_human, wo_object);
                list_remove(this.wo_objects_projectile_collision, wo_object);
                this.projectile_collision_cache = null;
            } else if (wo_object.is_building) {
                list_remove(this.wo_objects_building, wo_object);
                list_remove(this.wo_objects_projectile_collision, wo_object);
                this.projectile_collision_cache = null;
                if (this.grid_manager !== null) {
                    this.grid_manager.mark_buildings_dirty();
                }
            } else if (wo_object.is_vehicle) {
                list_remove(this.wo_objects_vehicle, wo_object);
                list_remove(this.wo_objects_projectile_collision, wo_object);
                this.projectile_collision_cache = null;
            } else if (wo_object.is_gun_magazine) {
                list_remove(this.wo_objects_gun_magazine, wo_object);
            } else if (wo_object.is_gun) {
                list_remove(this.wo_objects_gun, wo_object);
            } else if (wo_object.is_container) {
                list_remove(this.wo_objects_container, wo_object);
            } else if (wo_object.is_radio) {
                list_remove(this.wo_objects_radio, wo_object);
            } else if (wo_object.is_furniture) {
                list_remove(this.wo_objects_furniture, wo_object);
            }
        } else {
            let text = "world_grid_square.remove_wo_object - ";
            text += wo_object.name + " is not in the wo_objects list";
            log.add_data("error", text, true);
        }
    }

    //---------------------------------------------------------------------------
    set_terrain_in_oriented_rect(
        world_coords: number[], rotation: number,
        half_length: number, half_width: number, new_type: number
    ): void {
        const heading = heading_from_rotation(rotation);
        const local_x = world_coords[0] - this.top_left[0];
        const local_y = world_coords[1] - this.top_left[1];
        const res = this.terrain_grid_resolution;
        const cell_size = this.grid_size / res;
        const reach = half_length + half_width;
        const min_ix = Math.max(0, py_int((local_x - reach) / cell_size));
        const max_ix = Math.min(res - 1, py_int((local_x + reach) / cell_size));
        const min_iy = Math.max(0, py_int((local_y - reach) / cell_size));
        const max_iy = Math.min(res - 1, py_int((local_y + reach) / cell_size));
        for (let iy = min_iy; iy < max_iy + 1; iy++) {
            for (let ix = min_ix; ix < max_ix + 1; ix++) {
                const center_x = (ix + 0.5) * cell_size;
                const center_y = (iy + 0.5) * cell_size;
                const dx = center_x - local_x;
                const dy = center_y - local_y;
                const along = dx * heading[0] + dy * heading[1];
                const across = dx * -heading[1] + dy * heading[0];
                if (Math.abs(along) <= half_length && Math.abs(across) <= half_width) {
                    const idx = iy * res + ix;
                    this.terrain_types[idx] = new_type;
                }
            }
        }
    }

    //---------------------------------------------------------------------------
    set_terrain_in_axis_rect(
        world_coords: number[], along_x: boolean,
        half_length: number, half_width: number, new_type: number
    ): void {
        const local_x = world_coords[0] - this.top_left[0];
        const local_y = world_coords[1] - this.top_left[1];
        const res = this.terrain_grid_resolution;
        const cell_size = this.grid_size / res;
        const half_x = along_x ? half_length : half_width;
        const half_y = along_x ? half_width : half_length;
        const min_ix = Math.max(0, py_int((local_x - half_x) / cell_size));
        const max_ix = Math.min(res - 1, py_int((local_x + half_x) / cell_size));
        const min_iy = Math.max(0, py_int((local_y - half_y) / cell_size));
        const max_iy = Math.min(res - 1, py_int((local_y + half_y) / cell_size));
        for (let iy = min_iy; iy < max_iy + 1; iy++) {
            for (let ix = min_ix; ix < max_ix + 1; ix++) {
                const center_x = (ix + 0.5) * cell_size;
                const center_y = (iy + 0.5) * cell_size;
                if (Math.abs(center_x - local_x) <= half_x
                    && Math.abs(center_y - local_y) <= half_y) {
                    const idx = iy * res + ix;
                    this.terrain_types[idx] = new_type;
                }
            }
        }
    }

    //---------------------------------------------------------------------------
    set_terrain_in_t_branch(
        world_coords: number[], rotation: number,
        half_length: number, half_width: number
    ): void {
        const r = ((rotation % 360) + 360) % 360;
        let dx = 0;
        let dy = 0;
        if (r >= 315 || r < 45) {
            dx = 1;
        } else if (r >= 45 && r < 135) {
            dy = -1;
        } else if (r >= 135 && r < 225) {
            dx = -1;
        } else {
            dy = 1;
        }
        const branch_center = [
            world_coords[0] + dx * (half_length / 2.0),
            world_coords[1] + dy * (half_length / 2.0),
        ];
        const along_x = dx !== 0;
        this.set_terrain_in_axis_rect(
            branch_center, along_x, half_length / 2.0, half_width, 3
        );
    }

    //---------------------------------------------------------------------------
    set_terrain_in_radius(world_coords: number[], radius: number, new_type: number): void {
        const local_x = world_coords[0] - this.top_left[0];
        const local_y = world_coords[1] - this.top_left[1];
        const res = this.terrain_grid_resolution;
        const cell_size = this.grid_size / res;
        const min_ix = Math.max(0, py_int((local_x - radius) / cell_size));
        const max_ix = Math.min(res - 1, py_int((local_x + radius) / cell_size));
        const min_iy = Math.max(0, py_int((local_y - radius) / cell_size));
        const max_iy = Math.min(res - 1, py_int((local_y + radius) / cell_size));
        const r2 = radius * radius;
        for (let iy = min_iy; iy < max_iy + 1; iy++) {
            for (let ix = min_ix; ix < max_ix + 1; ix++) {
                const center_x = (ix + 0.5) * cell_size;
                const center_y = (iy + 0.5) * cell_size;
                const dx = center_x - local_x;
                const dy = center_y - local_y;
                if (dx * dx + dy * dy <= r2) {
                    const idx = iy * res + ix;
                    this.terrain_types[idx] = new_type;
                }
            }
        }
    }

    //---------------------------------------------------------------------------
    get_projectile_collision_objects(): any[] {
        // Hot path for bullets. Squares with no overhanging wings return the
        // live collision list. Otherwise a concat is cached until the square
        // or an overlapping building changes.
        if (this.overhanging_buildings.length === 0) {
            return this.wo_objects_projectile_collision;
        }
        if (this.projectile_collision_cache === null) {
            this.projectile_collision_cache = this.wo_objects_projectile_collision.concat(
                this.overhanging_buildings
            );
        }
        return this.projectile_collision_cache;
    }

    //---------------------------------------------------------------------------
    switch_to_visible(): void {
        // switch to visible and handle any one off visual updates

        if (!this.visible) {
            this.visible = true;

            // vehicles that don't move need one manual child position update
            // otherwise if crew joined when the grid square was not visible they will
            // have incorrect rotation and relative position
            for (const v of this.wo_objects_vehicle) {
                if (v.ai.current_speed === 0) {
                    v.ai.update_child_position_rotation();
                }
            }
        }
    }
}
