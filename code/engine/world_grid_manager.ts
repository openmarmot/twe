/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes :
 *
 * Per-frame path: update_world_objects walks every square and builds a new
 * list of objects with no_update False, then calls update on each. That
 * allocation is what the Python does. It is not folded into the squares.
 *
 * Grid keys pack (i, j) into one safe integer so lookups stay allocation-free
 * and negative coordinates stay distinct:
 *   ((i + 1048576) * 2097152) + (j + 1048576)
 * That covers ±1,000,000 squares, or ±1 billion world units at size 1000.
 */

//import built in modules

//import custom packages
import { WorldGridSquare } from "./world_grid_square.js";
import * as log from "./log.js";
import { py_floordiv, py_int } from "../ts_compat/python_semantics.js";
import { is_road_identity, ROAD_SEGMENT_LENGTH } from "./road_types.js";
import * as math_2d from "./math_2d.js";

const GRID_KEY_OFFSET = 1048576;
const GRID_KEY_STRIDE = 2097152;

export function grid_square_key(i: number, j: number): number {
    return ((i + GRID_KEY_OFFSET) * GRID_KEY_STRIDE) + (j + GRID_KEY_OFFSET);
}

export class WorldGridManager {
    // (i, j) -> GridSquare. Numeric keys keep negatives distinct.
    index_map: Map<number, WorldGridSquare>;
    grid_size: number;
    min_coord: number;
    terrain_ready: boolean;

    constructor(grid_size: number = 1000) {
        this.index_map = new Map();
        this.grid_size = grid_size;
        this.min_coord = 0; // this doesn't really matter, just a way to index the array
        this.terrain_ready = false;
    }

    //---------------------------------------------------------------------------
    nearby_index_bounds(coord: number[], distance: number): number[] {
        const min_x = coord[0] - distance;
        const max_x = coord[0] + distance;
        const min_y = coord[1] - distance;
        const max_y = coord[1] + distance;
        const min_j = py_int(py_floordiv(min_x - this.min_coord, this.grid_size));
        const max_j = py_int(py_floordiv(max_x - this.min_coord, this.grid_size));
        const min_i = py_int(py_floordiv(min_y - this.min_coord, this.grid_size));
        const max_i = py_int(py_floordiv(max_y - this.min_coord, this.grid_size));
        return [min_i, max_i, min_j, max_j];
    }

    //---------------------------------------------------------------------------
    get_square(i: number, j: number): WorldGridSquare | undefined {
        // read-only lookup. missing cells stay absent
        return this.index_map.get(grid_square_key(i, j));
    }

    //---------------------------------------------------------------------------
    add_square(i: number, j: number): WorldGridSquare {
        // added a new square in the coordinates or returns the existing square
        return this.get_or_create_square(i, j);
    }

    //---------------------------------------------------------------------------
    get_or_create_square(i: number, j: number): WorldGridSquare {
        const key = grid_square_key(i, j);
        const existing = this.index_map.get(key);
        if (existing !== undefined) {
            return existing;
        }
        const top_left_x = this.min_coord + j * this.grid_size;
        const top_left_y = this.min_coord + i * this.grid_size;
        const square = new WorldGridSquare(i, j, [top_left_x, top_left_y],
            [top_left_x + this.grid_size, top_left_y + this.grid_size],
            this.grid_size);
        this.index_map.set(key, square);
        if (this.terrain_ready) {
            this.stamp_nearby_roads_onto_square(square);
        }
        return square;
    }

    //---------------------------------------------------------------------------
    stamp_nearby_roads_onto_square(square: WorldGridSquare): void {
        // A road can spill ROAD_SEGMENT_LENGTH past its own square. Search far
        // enough from this square's center to catch those segments.
        const nearby = this.get_grid_squares_near_world_coords(
            square.center, this.grid_size + ROAD_SEGMENT_LENGTH
        );
        for (let s = 0; s < nearby.length; s++) {
            const other = nearby[s];
            if (other === square) {
                continue;
            }
            for (const wo of other.wo_objects) {
                if (is_road_identity(wo.world_builder_identity)) {
                    square.stamp_road(wo);
                }
            }
        }
    }

    //---------------------------------------------------------------------------
    compute_terrain_values(): void {
        // sequential: pure-Python stamps + GIL make one-thread-per-square much slower
        log.add_data("note", "Computing grid square terrain values..", true);
        for (const g of this.index_map.values()) {
            g.compute_terrain_values();
        }
        // road rectangles can spill into a neighboring square
        const roads = [];
        for (const g of this.index_map.values()) {
            for (const wo of g.wo_objects) {
                if (is_road_identity(wo.world_builder_identity)) {
                    roads.push(wo);
                }
            }
        }
        for (let i = 0; i < roads.length; i++) {
            const road = roads[i];
            const nearby = this.get_grid_squares_near_world_coords(
                road.world_coords, ROAD_SEGMENT_LENGTH
            );
            for (let s = 0; s < nearby.length; s++) {
                if (nearby[s] !== road.grid_square) {
                    nearby[s].stamp_road(road);
                }
            }
        }
        this.terrain_ready = true;
    }

    //---------------------------------------------------------------------------
    get_all_objects(): any[] {
        // return a list of all world objects in the grids
        const return_objects = [];
        for (const g of this.index_map.values()) {
            for (const wo of g.wo_objects) {
                return_objects.push(wo);
            }
        }
        return return_objects;
    }

    //---------------------------------------------------------------------------
    get_all_wo_update(): any[] {
        // get all objects that have no_update=False
        const return_objects = [];
        for (const g of this.index_map.values()) {
            for (const wo of g.wo_objects_update) {
                return_objects.push(wo);
            }
        }
        return return_objects;
    }

    //---------------------------------------------------------------------------
    get_grid_square_for_world_coords(coord: number[]): WorldGridSquare {
        // get the grid square for the supplied world coordinates
        const j = py_int(py_floordiv(coord[0] - this.min_coord, this.grid_size));
        const i = py_int(py_floordiv(coord[1] - this.min_coord, this.grid_size));
        return this.add_square(i, j);
    }

    //---------------------------------------------------------------------------
    get_grid_squares_near_world_coords(coord: number[], distance: number): WorldGridSquare[] {
        // return existing grid squares within range of the supplied coordinates.
        // read-only: missing cells are skipped and never allocated.
        const squares = [];
        const bounds = this.nearby_index_bounds(coord, distance);
        const min_i = bounds[0];
        const max_i = bounds[1];
        const min_j = bounds[2];
        const max_j = bounds[3];

        for (let i = min_i; i < max_i + 1; i++) {
            for (let j = min_j; j < max_j + 1; j++) {
                const square = this.get_square(i, j);
                if (square !== undefined) {
                    squares.push(square);
                }
            }
        }
        return squares;
    }

    //---------------------------------------------------------------------------
    get_objects_from_all_grid_squares(get_humans: boolean, get_vehicles: boolean): any[] {
        // get a list of specified objects from all grid squares
        const return_objects = [];
        for (const g of this.index_map.values()) {
            if (get_humans) {
                for (const wo of g.wo_objects_human) {
                    return_objects.push(wo);
                }
            }
            if (get_vehicles) {
                for (const wo of g.wo_objects_vehicle) {
                    return_objects.push(wo);
                }
            }
        }
        return return_objects;
    }

    //---------------------------------------------------------------------------
    get_objects_from_grid_squares_near_world_coords(coord: number[], range: number, get_humans: boolean, get_vehicles: boolean): any[] {
        // get a list of the specified objects from nearby grid_squares
        const grid_square = this.get_grid_squares_near_world_coords(coord, range);
        const return_objects = [];
        for (const g of grid_square) {
            if (get_humans) {
                for (const wo of g.wo_objects_human) {
                    return_objects.push(wo);
                }
            }
            if (get_vehicles) {
                for (const wo of g.wo_objects_vehicle) {
                    return_objects.push(wo);
                }
            }
        }
        return return_objects;
    }

    //---------------------------------------------------------------------------
    remove_object_from_world_grid(wo_object: any): void {
        if (wo_object.grid_square === null) {
            // pass
        } else {
            if (wo_object.is_building) {
                this.unindex_building_overhang(wo_object);
            }
            wo_object.grid_square.remove_wo_object(wo_object);
            wo_object.grid_square = null;
        }
    }

    //---------------------------------------------------------------------------
    update_wo_object_square(wo_object: any): void {
        // update the square the wo object is in

        // this is called by world_object.update_grid_square
        // it is also called when a object is added to the world

        const new_square = this.get_grid_square_for_world_coords(wo_object.world_coords);

        if (wo_object.grid_square === null) {
            wo_object.grid_square = new_square;
            wo_object.grid_square.add_wo_object(wo_object);
            if (wo_object.is_building) {
                this.index_building_overhang(wo_object);
            }
            return;
        }

        if (wo_object.grid_square !== new_square) {
            if (wo_object.is_building) {
                this.unindex_building_overhang(wo_object);
            }
            wo_object.grid_square.remove_wo_object(wo_object);
            wo_object.grid_square = new_square;
            wo_object.grid_square.add_wo_object(wo_object);
            if (wo_object.is_building) {
                this.index_building_overhang(wo_object);
            }
        }

        // otherwise it is already in the right square
    }

    //---------------------------------------------------------------------------
    circle_overlaps_square(cx: number, cy: number, radius: number, square: WorldGridSquare): boolean {
        return this.circle_overlaps_bounds(
            cx, cy, radius,
            square.top_left[0], square.top_left[1],
            square.bottom_right[0], square.bottom_right[1]
        );
    }

    //---------------------------------------------------------------------------
    circle_overlaps_cell(cx: number, cy: number, radius: number, i: number, j: number): boolean {
        const top_left_x = this.min_coord + j * this.grid_size;
        const top_left_y = this.min_coord + i * this.grid_size;
        return this.circle_overlaps_bounds(
            cx, cy, radius,
            top_left_x, top_left_y,
            top_left_x + this.grid_size, top_left_y + this.grid_size
        );
    }

    //---------------------------------------------------------------------------
    circle_overlaps_bounds(
        cx: number, cy: number, radius: number,
        left: number, top: number, right: number, bottom: number
    ): boolean {
        let closest_x = cx;
        let closest_y = cy;
        if (closest_x < left) {
            closest_x = left;
        } else if (closest_x > right) {
            closest_x = right;
        }
        if (closest_y < top) {
            closest_y = top;
        } else if (closest_y > bottom) {
            closest_y = bottom;
        }
        const dx = cx - closest_x;
        const dy = cy - closest_y;
        return (dx * dx + dy * dy) <= (radius * radius);
    }

    //---------------------------------------------------------------------------
    index_building_overhang(building: any): void {
        // Register a large building in every neighboring square its footprint
        // overlaps, so projectile collision does not scan neighbors later.
        // Overlapping neighbor cells are created here: a later projectile in
        // that cell needs the overhang list already present.
        math_2d.ensure_building_collision_cache(building);
        this.unindex_building_overhang(building);
        const radius = building.footprint_radius;
        const bounds = this.nearby_index_bounds(building.world_coords, radius);
        const min_i = bounds[0];
        const max_i = bounds[1];
        const min_j = bounds[2];
        const max_j = bounds[3];
        const overhang_squares = [];
        for (let i = min_i; i < max_i + 1; i++) {
            for (let j = min_j; j < max_j + 1; j++) {
                if (!this.circle_overlaps_cell(
                    building.world_coords[0], building.world_coords[1], radius, i, j
                )) {
                    continue;
                }
                const square = this.add_square(i, j);
                if (square === building.grid_square) {
                    continue;
                }
                if (square.overhanging_buildings.indexOf(building) === -1) {
                    square.overhanging_buildings.push(building);
                    square.projectile_collision_cache = null;
                }
                overhang_squares.push(square);
            }
        }
        building._overhang_squares = overhang_squares;
    }

    //---------------------------------------------------------------------------
    unindex_building_overhang(building: any): void {
        const squares = building._overhang_squares;
        if (squares == null) {
            return;
        }
        for (const square of squares) {
            const idx = square.overhanging_buildings.indexOf(building);
            if (idx !== -1) {
                square.overhanging_buildings.splice(idx, 1);
                square.projectile_collision_cache = null;
            }
        }
        building._overhang_squares = [];
    }

    //---------------------------------------------------------------------------
    get_buildings_near_world_coords(coord: number[], distance: number): any[] {
        // Buildings whose centers sit in nearby squares, including large
        // footprints whose center is in a neighboring square.
        const squares = this.get_grid_squares_near_world_coords(coord, distance);
        const buildings = [];
        const seen = new Set();
        for (const g of squares) {
            for (const b of g.wo_objects_building) {
                if (seen.has(b)) {
                    continue;
                }
                seen.add(b);
                buildings.push(b);
            }
        }
        return buildings;
    }

    //---------------------------------------------------------------------------
    get_projectile_collision_objects(wo_object: any): any[] {
        // Collision candidates for a projectile or throwable.
        // Overhanging buildings are pre-indexed onto the square, so this
        // does not scan neighbors or recompute footprints.
        if (wo_object.grid_square === null) {
            return [];
        }
        return wo_object.grid_square.get_projectile_collision_objects();
    }

    //---------------------------------------------------------------------------
    update_world_objects(): void {
        // update the world objects in the grid
        const objects = this.get_all_wo_update();
        for (const wo of objects) {
            wo.update();
        }
    }
}
