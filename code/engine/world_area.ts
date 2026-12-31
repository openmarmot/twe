/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes : kind of a control point, a map feature that the factions will want to attack or defend
 */

//import built in modules
import * as random from "../ts_compat/random.js";
import { copy } from "../ts_compat/copy.js";
import { py_list_pop } from "../ts_compat/py_runtime.js";

//import custom packages
import * as math_2d from "./math_2d.js";

export class WorldArea {
    name: string;
    world: any;
    size: number;
    world_coords: number[];
    faction: string;
    german_count: number;
    soviet_count: number;
    american_count: number;
    civilian_count: number;
    area_type: string;
    is_contested: boolean;
    time_since_control_update: number;
    control_update_interval: number;
    locations: any[];
    used_locations: any[];

    constructor(WORLD: any) {

        // created by world_builder.generate_world_area

        this.name = "none";

        // the ever present WORLD reference
        this.world = WORLD;

        // this is used to determine the sphere of coverage for what is considered 'in' the area
        this.size = 3000;

        // center of the area
        this.world_coords = [0, 0];

        // faction : german/soviet/american/none
        //  basically who is currently in control
        this.faction = "none";

        this.german_count = 0;
        this.soviet_count = 0;
        this.american_count = 0;
        this.civilian_count = 0;

        // helps AI determine how to interact with it
        // town / fuel_dump /
        this.area_type = "none";

        // True if more than one faction is present
        this.is_contested = false;

        this.time_since_control_update = 0;

        this.control_update_interval = 0;

        // locations are used when a vehicle or squad travels to a world area
        // this keeps vehicles from all being on top of each other
        this.locations = [];
        this.used_locations = [];
    }

    compute_locations(): void {
        // compute locations, avoiding existing objects
        // note this is called by world.start and is pre-computed before the game starts

        // build a list of coordinates to avoid. avoid all objects roughly near the world area
        const coords_to_avoid = [];
        const grids = this.world.grid_manager.get_grid_squares_near_world_coords(this.world_coords, this.size);
        const r2 = this.size * this.size;
        const cx = this.world_coords[0];
        const cy = this.world_coords[1];
        for (const grid of grids) {
            for (const wo of grid.wo_objects) {
                const dx = wo.world_coords[0] - cx;
                const dy = wo.world_coords[1] - cy;
                if (dx * dx + dy * dy <= r2) {
                    coords_to_avoid.push(wo.world_coords);
                }
            }
        }

        const seperation = 100;
        const count = 100;
        const avoid = this.area_type === "airport" ? 220 : 600;

        const raw = math_2d.get_random_constrained_coords_v2(this.world_coords,
            this.size, seperation, count, coords_to_avoid, avoid);
        this.locations = [];
        for (let i = 0; i < raw.length; i++) {
            if (this.area_type === "airport" && this.point_hits_solid(raw[i])) {
                continue;
            }
            this.locations.push(raw[i]);
        }
        if (this.locations.length === 0) {
            this.locations = raw;
        }
    }

    point_hits_solid(coords: number[]): boolean {
        const grids = this.world.grid_manager.get_grid_squares_near_world_coords(coords, 700);
        for (const grid of grids) {
            for (const wo of grid.wo_objects) {
                if (!wo.collision) {
                    continue;
                }
                const radius = Number(wo.collision_radius) || 0;
                if (radius < 20) {
                    continue;
                }
                if (math_2d.get_distance(coords, wo.world_coords) < radius + 40) {
                    return true;
                }
            }
        }
        return false;
    }

    get_location(): any {
        // get a random unused location

        if (this.locations.length === 0) {
            // reset
            this.locations = this.used_locations;
            this.used_locations = [];
        }

        const location = py_list_pop(this.locations, random.randint(0, this.locations.length - 1));
        this.used_locations.push(location);
        // return a snapshot so callers (orders, spawns) do not share the pool list
        return copy(location);
    }

    update(): void {
        const time_passed = this.world.time_passed_seconds;
        this.time_since_control_update += time_passed;

        if (this.time_since_control_update > this.control_update_interval) {
            this.update_control();
            this.time_since_control_update = 0;
            this.control_update_interval = random.randint(5, 13);
        }
    }

    update_control(): void {
        //  determine who is in control of the world area
        this.german_count = 0;
        this.soviet_count = 0;
        this.american_count = 0;
        this.civilian_count = 0;

        // get the humans from the grid squares that cover the world_area bounds
        for (const b of this.world.grid_manager.get_objects_from_grid_squares_near_world_coords(this.world_coords, this.size, true, false)) {
            const d = math_2d.get_distance(this.world_coords, b.world_coords);
            if (d < this.size) {
                if (b.ai.squad.faction_tactical.faction === "german") {
                    this.german_count += 1;
                } else if (b.ai.squad.faction_tactical.faction === "soviet") {
                    this.soviet_count += 1;
                } else if (b.ai.squad.faction_tactical.faction === "american") {
                    this.american_count += 1;
                } else if (b.ai.squad.faction_tactical.faction === "civilian") {
                    this.civilian_count += 1;
                } else {
                    console.log("debug: world_area.update_control unidentified human object");
                }
            }
        }

        // determine who controls it
        // todo - need to understand if it is a free for all or if soviets and americans are allied
        if (this.german_count > this.soviet_count && this.german_count > this.american_count) {
            this.faction = "german";
        } else if (this.soviet_count > this.german_count && this.soviet_count > this.american_count) {
            this.faction = "soviet";
        } else if (this.american_count > this.german_count && this.american_count > this.soviet_count) {
            this.faction = "american";
        } else {
            this.faction = "none";
        }

        if (this.german_count > 0 && this.soviet_count > 0) {
            this.is_contested = true;
        } else if (this.german_count > 0 && this.american_count > 0) {
            this.is_contested = true;
        } else if (this.soviet_count > 0 && this.american_count > 0) {
            // need to check if they are allies or not
            this.is_contested = true;
        } else {
            this.is_contested = false;
        }
    }
}
