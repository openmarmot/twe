/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes : AI that controls all a factions squads on the tactical map
 */

import * as random from "../ts_compat/random.js";
import { copy } from "../ts_compat/copy.js";
import { PyError, dict_has, py_bool } from "../ts_compat/python_semantics.js";
import { py_eq, py_mapping_get, py_print } from "../ts_compat/py_runtime.js";

import * as squad_builder from "../engine/squad_builder.js";
import * as math_2d from "../engine/math_2d.js";
import { AISquad } from "./ai_squad.js";
import * as world_builder from "../engine/world_builder.js";
import { TacticalOrder } from "../engine/tactical_order.js";
import { VehicleOrder } from "../engine/vehicle_order.js";
import { FireMission } from "../engine/fire_mission.js";

function cycle(iterable: any[]): { next: () => any } {
    // itertools.cycle. An empty iterable raises StopIteration on next().
    const saved = [];
    for (let i = 0; i < iterable.length; i++) {
        saved.push(iterable[i]);
    }
    let index = 0;
    return {
        next(): any {
            if (saved.length === 0) {
                throw new PyError("StopIteration", "");
            }
            const value = saved[index];
            index += 1;
            if (index >= saved.length) {
                index = 0;
            }
            return value;
        },
    };
}

function py_or(a: any, b: any): any {
    return py_bool(a) ? a : b;
}

export class AIFactionTactical {
    squads: any[];
    spawn_location: number[];
    world: any;
    time_since_update: number;
    think_rate: number;
    faction: any;
    allied_factions: any;
    hostile_factions: any;
    hostile_factions_set: Set<any>;
    radio_frequency: any;
    radio: any;
    initial_fire_missions: number;
    indirect_fire_vehicles: any[];
    initial_fire_missions_deadline: number;
    allied_humans: any[];
    hostile_humans: any[];
    allied_crewed_vehicles: any[];
    initial_controlled_world_areas: any[];

    constructor(
        world: any, faction: any, allied_factions: any, hostile_factions: any, radio_frequency: any
    ) {

        // squads in the faction who are present on this map
        this.squads = [];

        this.spawn_location = [0, 0];

        // general map goal (attack/defend/scout ?)

        this.world = world;

        // should be higher than think_rate to get an immediate think
        this.time_since_update = 70;

        // how often you the class thinks
        // before they get re-tasked by faction_tactical
        this.think_rate = 3;

        // faction - german/soviet/american/civilian
        this.faction = faction;

        // allied faction list [string,string]
        this.allied_factions = allied_factions;

        // hostile faction list [string,string]
        this.hostile_factions = hostile_factions;
        this.hostile_factions_set = new Set(hostile_factions);

        // radio frequency
        this.radio_frequency = radio_frequency;

        // radio - needed to get and send radio transmissions
        this.radio = world_builder.spawn_object(
            world, [0, 0], "radio_feldfu_b", false
        );
        this.radio.ai.current_frequency = this.radio_frequency;
        this.radio.ai.turn_power_on();
        // no need to radio.update at the moment.

        this.initial_fire_missions = 0;
        this.indirect_fire_vehicles = [];
        // world.world_seconds deadline for handing out bootstrap fire missions
        this.initial_fire_missions_deadline = 0;

        this.allied_humans = [];
        this.hostile_humans = [];
        this.allied_crewed_vehicles = [];

        // world areas under control at the start of the scenario
        this.initial_controlled_world_areas = [];
    }

    assign_initial_fire_missions(): void {
        // assign initial fire missons

        // this is kind of awful but we don't really have a better way of assigning these
        // as we don't know who ends up being a indirect gunner
        // only assign targets already in range so vehicles do not drive into enemy fire
        // trying to get into position for the mission

        // stop retrying after the deadline - commander can still create missions later
        if (this.world.world_seconds >= this.initial_fire_missions_deadline) {
            this.initial_fire_missions = 0;
            this.indirect_fire_vehicles = [];
            this.think_rate = 30;
            return;
        }

        const hostile_world_areas = [];
        for (let i = 0; i < this.world.world_areas.length; i++) {
            const b = this.world.world_areas[i];
            if (this.faction === "german") {
                if (b.faction === "soviet") {
                    hostile_world_areas.push(b);
                }
            } else if (this.faction === "soviet") {
                if (b.faction === "german") {
                    hostile_world_areas.push(b);
                }
            }
        }

        if (py_bool(hostile_world_areas)) {
            const still_waiting = [];
            for (let v = 0; v < this.indirect_fire_vehicles.length; v++) {
                const vehicle = this.indirect_fire_vehicles[v];
                let assigned = false;
                for (let r = 0; r < vehicle.ai.vehicle_crew.length; r++) {
                    const role = vehicle.ai.vehicle_crew[r];
                    if (role.role_occupied && role.is_gunner) {
                        if (role.turret.ai.primary_weapon.ai.indirect_fire) {
                            if (!dict_has(role.human.ai.memory, "task_vehicle_crew")) {
                                continue;
                            }

                            const weapon = role.turret.ai.primary_weapon;
                            const max_range = py_or(py_or(weapon.ai.indirect_range, weapon.ai.range), 2000);
                            const min_range = py_or(weapon.ai.minimum_range, 0);

                            const in_range_areas = [];
                            for (let a = 0; a < hostile_world_areas.length; a++) {
                                const area = hostile_world_areas[a];
                                const distance = math_2d.get_distance(
                                    vehicle.world_coords, area.get_location()
                                );
                                if (min_range <= distance && distance <= max_range) {
                                    in_range_areas.push(area);
                                }
                            }

                            if (!py_bool(in_range_areas)) {
                                continue;
                            }

                            const fire_missions = role.human.ai.memory["task_vehicle_crew"][
                                "fire_missions"
                            ];
                            const random_world_area = random.choice(in_range_areas);
                            for (let n = 0; n < 3; n++) {
                                const f = new FireMission(
                                    random_world_area.get_location(),
                                    this.world.world_seconds + 300,
                                    null,
                                );
                                f.rounds_requested = 5;
                                fire_missions.push(f);
                            }
                            assigned = true;
                            this.initial_fire_missions -= 1;
                            break;
                        }
                    }
                }

                if (!assigned) {
                    still_waiting.push(vehicle);
                }
            }

            this.indirect_fire_vehicles = still_waiting;
        }

        if (this.initial_fire_missions < 1) {
            // reset think rate to normal
            this.think_rate = 30;
        }
    }

    create_squads(): void {
        // sort a list of humans into squads and initialize them

        // split main force vs reinforcements before squad_builder so composition
        // matching does not mix the two pools. reinforcement units are marked with
        // REINFORCEMENT_MAP_COORDS at map load (main force stays at [0, 0]).
        const main_objects = [];
        const reinforcement_objects = [];
        const rein_marker = world_builder.REINFORCEMENT_MAP_COORDS;
        const everyone = this.world.grid_manager.get_objects_from_all_grid_squares(true, true);
        for (let i = 0; i < everyone.length; i++) {
            const b = everyone[i];
            if (b.world_builder_identity.startsWith(this.faction)) {
                if (b.is_human || b.is_vehicle) {
                    if (py_eq(b.world_coords, rein_marker)) {
                        reinforcement_objects.push(b);
                    } else {
                        main_objects.push(b);
                    }
                }
            }
        }

        let squad_number = 0;
        const pools: any[] = [
            [main_objects, false],
            [reinforcement_objects, true],
        ];
        for (let p = 0; p < pools.length; p++) {
            const object_list = pools[p][0];
            const is_reinforcement = pools[p][1];
            const squad_lists = squad_builder.create_squads(object_list);
            for (let b = 0; b < squad_lists.length; b++) {
                const members = squad_lists[b];
                const squad = new AISquad(this.world);
                squad.faction = this.faction;
                squad.faction_tactical = this;
                squad.is_reinforcement = is_reinforcement;
                if (is_reinforcement) {
                    squad.name = "reinforcement_squad" + String(squad_number);
                } else {
                    squad.name = "squad" + String(squad_number);
                }
                squad_number += 1;
                for (let c = 0; c < members.length; c++) {
                    squad.add_to_squad(members[c]);
                }

                // set the initial squad leader. a field commander leads his
                // own group even when he is not the first member listed
                if (squad.members.length > 0) {
                    squad.squad_leader = squad.members[0];
                    for (let m = 0; m < squad.members.length; m++) {
                        const member = squad.members[m];
                        if (member.is_human && member.ai.is_field_commander) {
                            squad.squad_leader = member;
                            break;
                        }
                    }
                } else {
                    // some squads end up vehicle only due to the current squad creation algo.
                    // set the spawn location so the vehicles end up in the right area
                    if (is_reinforcement) {
                        this.set_squad_starting_position(
                            squad, this.get_reinforcement_spawn_location()
                        );
                    } else {
                        this.set_squad_starting_position(squad, this.spawn_location);
                    }

                    // skip adding vehicle-only squads to ai tactical so the squad isn't saved
                    // they will just be extra vehicles that the ai can use if it wants
                    continue;
                }

                this.squads.push(squad);
            }
        }
    }

    get_area_enemy_count(area: any): number {
        // get a enemy count for a world_area
        if (this.faction === "german") {
            return area.soviet_count + area.american_count;
        }
        if (this.faction === "soviet") {
            return area.german_count + area.american_count;
        }
        if (this.faction === "american") {
            return area.german_count + area.soviet_count;
        }
        if (this.faction === "civilian") {
            return 0;
        } else {
            py_print(
                "debug: ai_faction_tactical.get_area_enemy_count - faction not handled: ",
                this.faction,
            );
            return 0;
        }
    }

    get_area_friendly_count(area: any): number {
        // get a friendly count for a world_area
        if (this.faction === "german") {
            return area.german_count;
        } else if (this.faction === "soviet") {
            return area.soviet_count;
        } else if (this.faction === "american") {
            return area.american_count;
        } else if (this.faction === "civilian") {
            return 0;
        } else {
            py_print(
                "debug: ai_faction_tactical.get_area_friendly_count - faction not handled: ",
                this.faction,
            );
            return 0;
        }
    }

    identify_indirect_fire_vehicles(): void {
        // identify friendly vehicles with indirect fire weapons
        this.indirect_fire_vehicles = [];
        this.initial_fire_missions = 0;
        // give crew time to mount up and vehicles a short window to be in range
        this.initial_fire_missions_deadline = this.world.world_seconds + 60;

        for (let s = 0; s < this.squads.length; s++) {
            const squad = this.squads[s];
            // compiles list of indirect fire vehicles
            for (let v = 0; v < squad.vehicles.length; v++) {
                const vehicle = squad.vehicles[v];
                for (let t = 0; t < vehicle.ai.turrets.length; t++) {
                    const turret = vehicle.ai.turrets[t];
                    if (turret.ai.primary_weapon.ai.indirect_fire) {
                        this.indirect_fire_vehicles.push(vehicle);
                        this.initial_fire_missions += 1;
                        break;
                    }
                }
            }

            // we want to think more often if we have fire missions that we can hand out
            if (this.initial_fire_missions > 0) {
                this.think_rate = 3;
            } else {
                this.think_rate = 30;
            }
        }
    }

    process_radio_messages(): void {
        // Process incoming radio messages from HQ

        for (let i = 0; i < this.radio.ai.receive_queue.length; i++) {
            let message = this.radio.ai.receive_queue[i];
            if (message.startsWith("HQ")) {
                message = message.split(",");
                this.radio.ai.send_message(message[1] + ",HQ,Message Received, ");
            }
        }

        // clear queue
        this.radio.ai.receive_queue = [];
    }

    send_radio_comms_check(): void {
        // Send comms check message to HQ
        this.radio.ai.send_message("HQ,ALL,Sending a comms check, ");
    }

    get_reinforcement_spawn_location(): number[] {
        // spawn point further behind the faction spawn location
        // 10000-15000 further out from spawn, away from map center / enemy
        const main_offset = random.randint(10000, 15000);
        // secondary direction random offset
        const secondary_offset = random.randint(-7000, 7000);
        const sx = this.spawn_location[0];
        const sy = this.spawn_location[1];
        if (Math.abs(sx) >= Math.abs(sy)) {
            // east/west spawn - push further on X, jitter Y
            const direction = sx > 0 ? 1 : -1;
            return [sx + direction * main_offset, sy + secondary_offset];
        }
        // north/south spawn - push further on Y, jitter X
        const direction = sy > 0 ? 1 : -1;
        return [sx + secondary_offset, sy + direction * main_offset];
    }

    set_reinforcement_orders_and_positions(reinforcement_squads: any[]): void {
        // place reinforcement squads far behind spawn and send them to world areas
        if (!py_bool(reinforcement_squads)) {
            return;
        }

        // a command group stays in the rear instead of marching onto an objective
        let command_squads = [];
        const marching = [];
        for (let i = 0; i < reinforcement_squads.length; i++) {
            const s = reinforcement_squads[i];
            if (s.field_commander() !== null) {
                command_squads.push(s);
            } else {
                marching.push(s);
            }
        }
        reinforcement_squads = marching;
        if (py_bool(command_squads)) {
            this.place_command_squads(
                command_squads, this.get_reinforcement_spawn_location()
            );
        }
        if (!py_bool(reinforcement_squads)) {
            return;
        }

        const motorized_squads = [];
        const foot_squads = [];
        for (let i = 0; i < reinforcement_squads.length; i++) {
            const s = reinforcement_squads[i];
            if (s.vehicles.length > 0) {
                motorized_squads.push(s);
            }
            if (s.vehicles.length === 0) {
                foot_squads.push(s);
            }
        }
        random.shuffle(motorized_squads);
        random.shuffle(foot_squads);
        const ordered_squads = motorized_squads.concat(foot_squads);

        const rein_spawn = this.get_reinforcement_spawn_location();
        const squad_spacing = 250;
        const squad_grid = math_2d.get_grid_coords(
            rein_spawn, squad_spacing, ordered_squads.length
        );

        const areas = this.world.world_areas.slice();
        random.shuffle(areas);

        if (!py_bool(areas)) {
            // place them even if there are no world areas yet
            for (let i = 0; i < ordered_squads.length; i++) {
                const squad = ordered_squads[i];
                const spawn_location = squad_grid.pop();
                const threat_direction = this.get_threat_direction(this.spawn_location);
                this.set_squad_starting_position(
                    squad, spawn_location, threat_direction
                );
            }
            return;
        }

        const area_cycle = cycle(areas);
        for (let i = 0; i < ordered_squads.length; i++) {
            const squad = ordered_squads[i];
            const world_area = area_cycle.next();
            const spawn_location = squad_grid.pop();
            const destination = world_area.get_location();
            const threat_direction = this.get_threat_direction(destination);
            this.set_squad_defend_order(
                squad, world_area, destination, threat_direction
            );
            this.set_squad_starting_position(
                squad, spawn_location, threat_direction
            );
        }
    }

    set_initial_orders_and_positions(): void {
        // hand out the initial tactical orders to the squad leads

        // Configuration
        const min_squads_per_area = 2;
        const max_squads_per_area = 5;

        // main force only - reinforcements are handled separately farther back
        let main_squads = [];
        for (let i = 0; i < this.squads.length; i++) {
            if (!this.squads[i].is_reinforcement) {
                main_squads.push(this.squads[i]);
            }
        }
        // command groups are placed at the spawn and hand out objectives later
        const command_squads = [];
        const non_command = [];
        for (let i = 0; i < main_squads.length; i++) {
            const s = main_squads[i];
            if (s.field_commander() !== null) {
                command_squads.push(s);
            } else {
                non_command.push(s);
            }
        }
        main_squads = non_command;

        // Sort all squads by type first
        let motorized_squads = [];
        let foot_squads = [];
        for (let i = 0; i < main_squads.length; i++) {
            const s = main_squads[i];
            if (s.vehicles.length > 0) {
                motorized_squads.push(s);
            }
            if (s.vehicles.length === 0) {
                foot_squads.push(s);
            }
        }

        // Separate towed gun squads (vehicles where vehicle.ai.is_towed_gun==True)
        const towed_gun_squads = [];
        const non_towed_motorized_squads = [];
        for (let i = 0; i < motorized_squads.length; i++) {
            const s = motorized_squads[i];
            let towed = false;
            for (let v = 0; v < s.vehicles.length; v++) {
                if (s.vehicles[v].ai.is_towed_gun) {
                    towed = true;
                    break;
                }
            }
            if (towed) {
                towed_gun_squads.push(s);
            } else {
                non_towed_motorized_squads.push(s);
            }
        }

        motorized_squads = non_towed_motorized_squads.slice();
        random.shuffle(towed_gun_squads);
        random.shuffle(motorized_squads);
        random.shuffle(foot_squads);

        // --- Handle initial controlled world areas (defending in place) ---
        if (py_bool(this.initial_controlled_world_areas)) {
            const areas = copy(this.initial_controlled_world_areas);
            random.shuffle(areas);

            for (let a = 0; a < areas.length; a++) {
                const area = areas[a];
                // Assign 1 towed gun squad if available
                if (py_bool(towed_gun_squads)) {
                    const squad = towed_gun_squads.shift();
                    const location = area.get_location();
                    const threat_direction = this.get_threat_direction(location);
                    this.set_squad_defend_order(squad, area, location, threat_direction);
                    this.set_squad_starting_position(squad, location, threat_direction);
                }

                // Assign 1 motorized squad if available
                if (py_bool(motorized_squads)) {
                    const squad = motorized_squads.shift();
                    const location = area.get_location();
                    const threat_direction = this.get_threat_direction(location);
                    this.set_squad_defend_order(squad, area, location, threat_direction);
                    this.set_squad_starting_position(squad, location, threat_direction);
                }

                // Assign up to 2 foot squads
                let count = 0;
                while (py_bool(foot_squads) && count < 2) {
                    const squad = foot_squads.shift();
                    const location = area.get_location();
                    const threat_direction = this.get_threat_direction(location);
                    this.set_squad_defend_order(squad, area, location, threat_direction);
                    this.set_squad_starting_position(squad, location, threat_direction);
                    count += 1;
                }
            }
        }

        // --- Handle remaining squads (spawn at spawn_location, travel to area) ---
        const remaining_squads = towed_gun_squads.concat(motorized_squads, foot_squads);
        if (py_bool(remaining_squads)) {
            // Re-separate for grouped assignment
            motorized_squads = [];
            foot_squads = [];
            for (let i = 0; i < remaining_squads.length; i++) {
                const s = remaining_squads[i];
                if (s.vehicles.length > 0) {
                    motorized_squads.push(s);
                }
                if (s.vehicles.length === 0) {
                    foot_squads.push(s);
                }
            }

            // Setup spawn grid
            const squad_spacing = 250;
            const squad_grid = math_2d.get_grid_coords(
                this.spawn_location, squad_spacing, remaining_squads.length
            );

            // Area setup. Airport fights send attackers at the field points
            // instead of the generic west/east/north/south markers.
            let areas = this.world.world_areas.slice();
            let airport_areas = [];
            for (let i = 0; i < areas.length; i++) {
                if (areas[i].area_type === "airport") {
                    airport_areas.push(areas[i]);
                }
            }
            if (airport_areas.length > 0 && !py_bool(this.initial_controlled_world_areas)) {
                areas = airport_areas;
            }
            random.shuffle(areas);
            // world area objects are the keys. a plain object would collapse them.
            const area_keys: any[] = [];
            const area_values: any[][] = [];
            for (let i = 0; i < areas.length; i++) {
                area_keys.push(areas[i]);
                area_values.push([]);
            }
            const assignment_of = (area: any): any[] => {
                const index = area_keys.indexOf(area);
                return area_values[index];
            };

            // Phase 1: Assign same-type squads to each area (up to min_squads_per_area)
            for (let a = 0; a < areas.length; a++) {
                const area = areas[a];
                const squad_lists = [motorized_squads, foot_squads];
                for (let s = 0; s < squad_lists.length; s++) {
                    const squad_list = squad_lists[s];
                    if (assignment_of(area).length >= min_squads_per_area) {
                        break;
                    }
                    while (
                        py_bool(squad_list) && assignment_of(area).length < min_squads_per_area
                    ) {
                        assignment_of(area).push(squad_list.shift());
                    }
                }
            }

            // Phase 2: Distribute overflow up to max_squads_per_area
            const overflow = motorized_squads.concat(foot_squads);
            if (py_bool(overflow)) {
                const area_cycle = cycle(areas);
                while (py_bool(overflow)) {
                    const area = area_cycle.next();
                    if (assignment_of(area).length < max_squads_per_area) {
                        assignment_of(area).push(overflow.shift());
                    } else {
                        let all_full = true;
                        for (let a = 0; a < areas.length; a++) {
                            if (assignment_of(areas[a]).length < max_squads_per_area) {
                                all_full = false;
                                break;
                            }
                        }
                        if (all_full) {
                            // All areas at max - just assign to random (no hard limit)
                            assignment_of(random.choice(areas)).push(overflow.shift());
                        }
                    }
                }
            }

            // Issue orders and set positions
            for (let a = 0; a < area_keys.length; a++) {
                const world_area = area_keys[a];
                const squads = area_values[a];
                for (let s = 0; s < squads.length; s++) {
                    const squad = squads[s];
                    const spawn_location = squad_grid.pop();
                    const destination = world_area.get_location();
                    const threat_direction = this.get_threat_direction(destination);
                    this.set_squad_defend_order(
                        squad, world_area, destination, threat_direction
                    );
                    this.set_squad_starting_position(
                        squad, spawn_location, threat_direction
                    );
                }
            }
        }

        // command groups hold at the spawn. their men follow the field commander
        this.place_command_squads(command_squads, this.spawn_location);

        // --- Reinforcements: far behind spawn, march to world areas ---
        const reinforcement_squads = [];
        for (let i = 0; i < this.squads.length; i++) {
            if (this.squads[i].is_reinforcement) {
                reinforcement_squads.push(this.squads[i]);
            }
        }
        this.set_reinforcement_orders_and_positions(reinforcement_squads);
    }

    get_threat_direction(from_coords: any): any {
        // calculate the direction enemies are expected to come from
        // returns rotation angle in degrees toward nearest hostile spawn
        let enemy_spawn = null;
        if (this.faction === "german") {
            if (dict_has(this.world.tactical_ai, "soviet")) {
                enemy_spawn = this.world.tactical_ai["soviet"].spawn_location;
            }
        } else if (this.faction === "soviet") {
            if (dict_has(this.world.tactical_ai, "german")) {
                enemy_spawn = this.world.tactical_ai["german"].spawn_location;
            }
        }

        if (enemy_spawn) {
            return math_2d.get_rotation(from_coords, enemy_spawn);
        }
        return null;
    }

    place_command_squads(command_squads: any[], origin: any): void {
        // put command groups on a grid and start their command task

        if (command_squads.length === 0) {
            return;
        }

        const squad_grid = math_2d.get_grid_coords(origin, 250, command_squads.length);
        for (let i = 0; i < command_squads.length; i++) {
            const squad = command_squads[i];
            const position = squad_grid.pop();
            const threat_direction = this.get_threat_direction(position);
            this.set_squad_starting_position(squad, position, threat_direction);
            const commander = squad.field_commander();
            if (commander !== null) {
                commander.ai.switch_task_command();
            }
        }
    }

    set_squad_defend_order(
        squad: any, world_area: any, world_area_location: any, threat_direction: any = null
    ): void {
        // Set squad defend order to specified location

        if (py_bool(squad.squad_leader)) {
            const order = new TacticalOrder();
            order.order_defend_area = true;
            order.world_area = world_area;
            order.world_coords = copy(world_area_location);
            order.threat_direction = threat_direction;
            squad.squad_leader.ai.switch_task_squad_leader(order);
        }
    }

    clear_vehicle_spawn(vehicle: any): void {
        // Airport maps put drums and trees close to the fighting. A vehicle
        // dropped on one of those cannot drive off cleanly.
        let airport = false;
        for (let i = 0; i < this.world.world_areas.length; i++) {
            if (this.world.world_areas[i].area_type === "airport") {
                airport = true;
                break;
            }
        }
        if (!airport) {
            return;
        }
        // Use a rotation-independent radius. The hull is longer than the
        // collision circle, and the final heading is applied after this check.
        const vehicle_radius = Math.max(Number(vehicle.collision_radius) || 80, 160);
        for (let attempt = 0; attempt < 16; attempt++) {
            let blocked = false;
            const grids = this.world.grid_manager.get_grid_squares_near_world_coords(
                vehicle.world_coords, 500
            );
            for (const grid of grids) {
                for (const wo of grid.wo_objects) {
                    if (wo === vehicle) {
                        continue;
                    }
                    const id = wo.world_builder_identity;
                    const tree = id === "pinus_sylvestris" || id === "betula_pendula"
                        || id === "picea_abies" || id === "abies_alba";
                    const drum = id === "55_gallon_drum" || id === "german_fuel_can"
                        || id === "vehicle_fuel_tank";
                    const fence = id === "barbed_wire_fence";
                    if (!tree && !drum && !fence && !wo.collision) {
                        continue;
                    }
                    let radius = Number(wo.collision_radius) || 0;
                    if (tree) {
                        radius = 80;
                    } else if (drum) {
                        radius = Math.max(radius, 16);
                    } else if (fence) {
                        radius = Math.max(radius, 70);
                    } else if (radius < 20) {
                        continue;
                    }
                    if (math_2d.get_distance(vehicle.world_coords, wo.world_coords)
                        < vehicle_radius + radius + 20) {
                        blocked = true;
                        break;
                    }
                }
                if (blocked) {
                    break;
                }
            }
            if (!blocked) {
                return;
            }
            vehicle.world_coords = [
                vehicle.world_coords[0] + random.randint(-180, 180),
                vehicle.world_coords[1] + random.randint(-180, 180),
            ];
        }
    }

    set_squad_starting_position(squad: any, position: any, threat_direction: any = null): void {
        // Set squad starting positions on the battlefield

        // set the member positions
        const member_grid = math_2d.get_grid_coords(position, 20, squad.members.length);
        const member_vehicle_assignments = [];
        for (let c = 0; c < squad.members.length; c++) {
            const member = squad.members[c];
            member.world_coords = member_grid.pop();
            member_vehicle_assignments.push(member);
            // set infantry facing toward threat if known
            if (threat_direction !== null) {
                member.rotation_angle = threat_direction;
                member.reset_image = true;
            }
        }

        // - handle squad attached vehicles -

        // set an initial vehicle order. after this vehicle orders will be
        // created by ai_human dynamically based on what the ai is trying to do.
        // a command-group leader is on task_command and has no squad-leader
        // order, so his vehicles stay where they were placed.
        let vehicle_order = null;
        if (py_bool(squad.squad_leader)) {
            const task_mem = py_mapping_get(squad.squad_leader.ai.memory, "task_squad_leader", null);
            let orders: any[] = [];
            if (task_mem !== null) {
                orders = py_or(py_mapping_get(task_mem, "orders", null), []);
            }
            if (py_bool(orders)) {
                vehicle_order = new VehicleOrder();
                vehicle_order.order_drive_to_coords = true;
                vehicle_order.world_coords = copy(orders[0].world_coords);
            }
        }

        for (let v = 0; v < squad.vehicles.length; v++) {
            const vehicle = squad.vehicles[v];
            // each vehicle needs its own list; sharing position aliases them all
            vehicle.world_coords = copy(position);
            // set initial rotation toward threat direction if known
            if (threat_direction !== null) {
                vehicle.rotation_angle = threat_direction;
                vehicle.reset_image = true;
            } else if (this.faction === "german") {
                vehicle.rotation_angle = 270;
            } else if (this.faction === "soviet") {
                vehicle.rotation_angle = 90;
            }
            this.clear_vehicle_spawn(vehicle);

            // assign vehicle crew
            let crew_count = vehicle.ai.vehicle_crew.length;
            while (member_vehicle_assignments.length > 0 && crew_count > 0) {
                crew_count -= 1;
                member_vehicle_assignments.pop().ai.switch_task_enter_vehicle(
                    vehicle, vehicle_order
                );
            }
        }
    }

    split_squad(members: any[]): void {
        // removes members from their current squad and puts them in a new squad
        if (members.length > 0) {
            // members - list of humans that you want to put in a new squad.
            const squad = new AISquad(this.world);
            squad.faction = this.faction;
            squad.faction_tactical = this;
            const squad_number = this.squads.length;
            squad.name = (
                "squad_split_" + String(squad_number) // for now just to keep track of these
            );

            for (let i = 0; i < members.length; i++) {
                // note! this will remove the members from their old squad if they had one
                squad.add_to_squad(members[i]);
            }

            // add to the list of squads we are keeping track of
            this.squads.push(squad);
        } else {
            py_print("debug : attempt to split a squad with zero new members");
        }
    }

    start(): void {
        // do all ai_faction_tactical starting tasks needed after world creation
        // controlled_world_areas : list of world_areas controlled by your team
        this.create_squads();

        // tune radios to the correct channel
        this.tune_radios();

        // civilians get positions set by map gen
        if (this.faction !== "civilian") {
            // create initial tactical orders
            // also sets squad spawn positions
            this.set_initial_orders_and_positions();

            // build indirect fire data
            this.identify_indirect_fire_vehicles();
        }

        // update human lists and give out tactical orders right away
        this.update_human_lists();
    }

    tune_radios(): void {
        // tune any radios that squad members or squad vehicles have to the faction radio_frequency
        for (let s = 0; s < this.squads.length; s++) {
            const squad = this.squads[s];
            // tune radios in squad members' inventories
            for (let m = 0; m < squad.members.length; m++) {
                const member = squad.members[m];
                if (member.ai.large_pickup !== null) {
                    if (member.ai.large_pickup.is_radio) {
                        member.ai.large_pickup.ai.current_frequency = (
                            this.radio_frequency
                        );
                    }
                }
            }
            // tune radios in squad vehicles
            for (let v = 0; v < squad.vehicles.length; v++) {
                const vehicle = squad.vehicles[v];
                // check dedicated radio slot
                if (vehicle.ai.radio !== null) {
                    vehicle.ai.radio.ai.current_frequency = this.radio_frequency;
                }
            }
        }
    }

    update(): void {
        // Update tactical AI faction processing

        const time_passed = this.world.time_passed_seconds;
        this.time_since_update += time_passed;

        this.process_radio_messages();

        if (this.time_since_update > this.think_rate) {
            this.time_since_update = 0;
            // randomize think_rate a bit

            this.update_human_lists();

            if (this.initial_fire_missions > 0) {
                this.assign_initial_fire_missions();
            }
        }
    }

    update_human_lists(): void {
        // updates lists of humans that ai_faction_tactical keeps
        this.allied_humans = [];
        this.hostile_humans = [];
        this.allied_crewed_vehicles = [];

        const humans = this.world.grid_manager.get_objects_from_all_grid_squares(true, false);
        for (let i = 0; i < humans.length; i++) {
            const b = humans[i];
            if (b.ai.squad != null) {
                if (
                    b.ai.squad.faction === this.faction
                    || this.allied_factions.indexOf(b.ai.squad.faction) !== -1
                ) {
                    this.allied_humans.push(b);

                    // if they are in a vehicle add it to the list
                    if (dict_has(b.ai.memory, "task_vehicle_crew")) {
                        const vehicle = b.ai.memory["task_vehicle_crew"]["vehicle_role"].vehicle;
                        if (this.allied_crewed_vehicles.indexOf(vehicle) === -1) {
                            this.allied_crewed_vehicles.push(vehicle);
                        }
                    }
                } else {
                    if (this.hostile_factions.indexOf(b.ai.squad.faction) !== -1) {
                        this.hostile_humans.push(b);
                    }
                }
            }
        }
    }
}
