/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes :
 */

import { py_bool, py_eq, py_format, py_get, py_getattr, py_in, py_is_float_field, py_items, py_iter, py_len, py_list, py_list_pop, py_mapping_get, py_set, py_slice, py_sorted, py_str, py_str_num } from "../ts_compat/py_runtime.js";

import { copy, deepcopy } from "../ts_compat/copy.js";
import * as math_2d from "./math_2d.js";

export class VehicleDiagnostics {
    vehicle: any;
    screen_center: any;
    image_objects: any;
    exit: any;
    text_queue: any;
    text_black: any;
    text_red: any;
    menu_string: any;
    max_display_hits: any;

    constructor() {
        this.vehicle = null;
        this.screen_center = null;

        // array of VehicleDiagnosticObject
        this.image_objects = [];

        // tells graphic_engine to switch mode back to tactical
        this.exit = false;

        // [['test,[0,0]],]
        this.text_queue = [];

        this.text_black = "#000000";
        this.text_red = "#FF2121";

        this.menu_string = "[Esc to Exit]  [1 Main]  [2 Turrets]  [3 Crew]  [4 Engine]  [5 Wheels]";
        this.max_display_hits = 10;
    }

    handle_keydown(translated_key: any) {

        // ---------------------------------------------------------------------------
        if (py_bool(py_eq(translated_key, "esc"))) {
            this.exit = true;
            return;
        }
        if (py_bool(py_eq(translated_key, "1"))) {
            this.load_main_screen();
        }
        if (py_bool(py_eq(translated_key, "2"))) {
            this.load_turret_screen();
        }
        if (py_bool(py_eq(translated_key, "3"))) {
            this.load_crew_screen();
        }
        if (py_bool(py_eq(translated_key, "4"))) {
            this.load_engine_screen();
        }
        if (py_bool(py_eq(translated_key, "5"))) {
            this.load_wheels_screen();
        }
    }

    load(vehicle: any, screen_center: any) {

        // ---------------------------------------------------------------------------
        this.vehicle = vehicle;
        this.screen_center = screen_center;
        this.load_main_screen();
    }

    load_crew_screen() {
        // load main screen text and image
        let v: any;
        let spacing: any;
        let coord: any;
        let role: any;
        let text: any;

        // ---------------------------------------------------------------------------
        this.image_objects = [];
        // add the main object
        v = new VehicleDiagnosticObject();
        v.image_list = this.vehicle.image_list;
        v.world_coords = copy(this.vehicle.world_coords);
        this.image_objects.push(v);

        this.text_queue = [];
        spacing = 15;
        coord = [40, 15];

        this.text_queue.push([this.menu_string, copy(coord), this.text_black]);
        py_set(coord, 1, (py_get(coord, 1) + spacing));
        py_set(coord, 1, (py_get(coord, 1) + spacing));

        coord = [40, 100];
        this.text_queue.push(["crew role | crew member (blood pressure) | current task", copy(coord), this.text_black]);
        py_set(coord, 1, (py_get(coord, 1) + spacing));
        for (role of py_iter(this.vehicle.ai.vehicle_crew)) {
            text = `${py_str(role.role_name)}: `;
            if (py_bool(role.role_occupied)) {
                text += `${py_str(role.human.name)} (${py_str_num(role.human.ai.blood_pressure, py_is_float_field(role.human.ai, "blood_pressure"))})`;
                text += `: ${py_str(py_get(py_get(role.human.ai.memory, "task_vehicle_crew"), "current_action"))}`;
            } else {
                text += "unoccupied";
            }
            this.text_queue.push([text, copy(coord), this.text_black]);
            py_set(coord, 1, (py_get(coord, 1) + spacing));
        }
    }

    queue_line(coord: any, spacing: any, text: any, color: any = null) {
        // append one diagnostics line and advance the y coordinate

        // ---------------------------------------------------------------------------
        if (py_bool((color === null))) {
            color = this.text_black;
        }
        this.text_queue.push([text, copy(coord), color]);
        py_set(coord, 1, (py_get(coord, 1) + spacing));
    }

    load_engine_screen() {
        // load engine screen text and image
        let v: any;
        let spacing: any;
        let coord: any;
        let ai: any;
        let side: any;
        let total_engine_force: any;
        let eng: any;
        let drive_force: any;
        let mount: any;
        let gear_ratio: any;
        let leak_color: any;
        let disabled_color: any;
        let b: any;
        let output_force: any;
        let horsepower: any;
        let fuels: any;
        let loaded_per_min: any;
        let idle_per_min: any;
        let on_color: any;
        let current_volume: any;
        let max_volume: any;
        let tank: any;
        let item: any;
        let first: any;
        let rejects: any;
        let electrical_color: any;
        let battery: any;
        let charge_color: any;

        // ---------------------------------------------------------------------------
        this.image_objects = [];
        // add the main object
        v = new VehicleDiagnosticObject();
        v.image_list = this.vehicle.image_list;
        v.screen_coords = this.screen_center;
        this.image_objects.push(v);

        this.text_queue = [];
        spacing = 15;
        coord = [40, 15];
        ai = this.vehicle.ai;

        this.queue_line(coord, spacing, this.menu_string);
        py_set(coord, 1, (py_get(coord, 1) + spacing));

        // fuel and electrical sit in a second column when the window is wide
        // enough that the lines clear the vehicle sprite
        if (py_bool((py_get(this.screen_center, 0) >= 520))) {
            side = [(py_get(this.screen_center, 0) + 180), py_get(coord, 1)];
        } else {
            side = null;
        }

        // - drivetrain -
        // drive force matches ai_vehicle.update_physics: each running engine
        // contributes max_engine_force * throttle_control, then that sum is
        // multiplied by the vehicle throttle again
        total_engine_force = 0.0;
        for (eng of py_iter(ai.engines)) {
            if (py_bool((((_t: any) => py_bool(_t) ? ((eng.ai.damaged === false)) : _t)(eng.ai.engine_on)))) {
                total_engine_force += (eng.ai.max_engine_force * eng.ai.throttle_control);
            }
        }
        drive_force = (total_engine_force * ai.throttle);

        if (py_bool(ai.engine_at_front)) {
            mount = "front";
        } else {
            mount = "rear";
        }
        gear_ratio = py_get(py_mapping_get(ai.transmission, ai.current_gear, ["?"]), 0);

        this.queue_line(coord, spacing, "-- drivetrain --");
        this.queue_line(coord, spacing, `engines on: ${py_str(ai.engines_on)}   engine mount: ${py_str(mount)}`);
        this.queue_line(coord, spacing, `throttle: ${py_format(ai.throttle, ".2f")}   returns to zero: ${py_str(ai.throttle_zero)}`);
        this.queue_line(coord, spacing, `brake: ${py_format(ai.brake_power, ".2f")}   strength: ${py_str(ai.brake_strength)}   returns to zero: ${py_str(ai.brake_zero)}`);
        this.queue_line(coord, spacing, `steering: ${py_format(ai.wheel_steering, ".2f")}   hull rotation: ${py_str(ai.rotation_speed)}`);
        this.queue_line(coord, spacing, `gear: ${py_str(ai.current_gear)} (${py_str(gear_ratio)})`);
        this.queue_line(coord, spacing, `speed: ${py_format(ai.current_speed, ".1f")}   acceleration: ${py_format(ai.acceleration, ".2f")}`);
        this.queue_line(coord, spacing, `max road: ${py_format(ai.max_speed, ".1f")}   offroad: ${py_format(ai.max_offroad_speed, ".1f")}   dynamic: ${py_format(ai.max_dynamic_speed, ".1f")}`);
        this.queue_line(coord, spacing, `rolling resistance: ${py_format(ai.rolling_resistance_coeff, ".3f")}`);
        this.queue_line(coord, spacing, `weight: ${py_str(this.vehicle.weight)} kg   drag: ${py_str(this.vehicle.drag_coefficient)}   frontal area: ${py_str(this.vehicle.frontal_area)}`);
        this.queue_line(coord, spacing, `engine force: ${py_format(total_engine_force, ".0f")} N   drive force: ${py_format(drive_force, ".0f")} N`);
        leak_color = this.text_black;
        if (py_bool(ai.fuel_leak)) {
            leak_color = this.text_red;
        }
        this.queue_line(coord, spacing, `fuel leak: ${py_str(ai.fuel_leak)}`, leak_color);
        disabled_color = this.text_black;
        if (py_bool(ai.vehicle_disabled)) {
            disabled_color = this.text_red;
        }
        this.queue_line(coord, spacing, `disabled: ${py_str(ai.vehicle_disabled)}`, disabled_color);

        // - engines -
        py_set(coord, 1, (py_get(coord, 1) + spacing));
        this.queue_line(coord, spacing, "-- engines --");
        if (py_bool(py_eq(py_len(ai.engines), 0))) {
            this.queue_line(coord, spacing, "no engines");
        }
        for (b of py_iter(ai.engines)) {
            if (py_bool((((_t: any) => py_bool(_t) ? ((b.ai.damaged === false)) : _t)(b.ai.engine_on)))) {
                output_force = (b.ai.max_engine_force * b.ai.throttle_control);
            } else {
                output_force = 0.0;
            }
            // max_engine_force = (horsepower * 745.7) / 0.7375
            horsepower = ((b.ai.max_engine_force * 0.7375) / 745.7);
            if (py_bool(b.ai.fuel_type)) {
                fuels = py_list(b.ai.fuel_type).map((x) => py_str(x)).join(", ");
            } else {
                fuels = "none";
            }
            loaded_per_min = (b.ai.fuel_consumption_rate * 60);
            idle_per_min = (b.ai.idle_fuel_consumption_rate * 60);

            this.queue_line(coord, spacing, b.name);
            on_color = this.text_black;
            if (py_bool(b.ai.damaged)) {
                on_color = this.text_red;
            }
            this.queue_line(coord, spacing, `-> on: ${py_str(b.ai.engine_on)}   damaged: ${py_str(b.ai.damaged)}   combustion: ${py_str(b.ai.internal_combustion)}`, on_color);
            this.queue_line(coord, spacing, `-> fuel: ${py_str(fuels)}`);
            this.queue_line(coord, spacing, `-> burn: ${py_format(b.ai.fuel_consumption_rate, ".4f")} L/s (${py_format(loaded_per_min, ".2f")} L/min)   idle: ${py_format(b.ai.idle_fuel_consumption_rate, ".4f")} L/s (${py_format(idle_per_min, ".2f")} L/min)`);
            this.queue_line(coord, spacing, `-> reservoir: ${py_format(b.ai.fuel_reservoir, ".3f")} L   pending: ${py_format(b.ai.fuel_consumed, ".3f")} L`);
            this.queue_line(coord, spacing, `-> throttle control: ${py_format(b.ai.throttle_control, ".2f")}   output: ${py_format(output_force, ".0f")} N`);
            this.queue_line(coord, spacing, `-> max force: ${py_format(b.ai.max_engine_force, ".0f")} N   (${py_format(horsepower, ".0f")} hp)   weight: ${py_str(b.weight)} kg`);
            this.queue_line(coord, spacing, `-> exhaust offset: ${py_str(b.ai.exhaust_position_offset)}`);
        }

        // - fuel -
        // narrow windows continue down the left column
        if (py_bool((side === null))) {
            py_set(coord, 1, (py_get(coord, 1) + spacing));
            side = coord;
        }
        this.queue_line(side, spacing, "-- fuel --");
        const _unpack = ai.read_fuel_gauge();
        current_volume = _unpack[0];
        max_volume = _unpack[1];
        this.queue_line(side, spacing, `total: ${py_format(current_volume, ".1f")} / ${py_format(max_volume, ".1f")} L`);
        if (py_bool(py_eq(py_len(ai.fuel_tanks), 0))) {
            this.queue_line(side, spacing, "no fuel tanks");
        }
        for (tank of py_iter(ai.fuel_tanks)) {
            this.queue_line(side, spacing, `Fuel Tank: ${py_str(tank.name)}`);
            this.queue_line(side, spacing, `-> capacity: ${py_str(tank.volume)} L`);
            if (py_bool(py_eq(py_len(tank.ai.inventory), 0))) {
                this.queue_line(side, spacing, "-> contents: empty", this.text_red);
            } else {
                for (item of py_iter(tank.ai.inventory)) {
                    if (py_bool(item.is_liquid)) {
                        this.queue_line(side, spacing, `-> ${py_str(item.name)}: ${py_format(item.volume, ".2f")} L`);
                    } else {
                        this.queue_line(side, spacing, `-> ${py_str(item.name)} (not liquid)`, this.text_red);
                    }
                }
            }
            if (py_bool(tank.ai.punctured)) {
                this.queue_line(side, spacing, `-> punctured   integrity: ${py_format(tank.ai.container_integrity, ".2f")}`, this.text_red);
            } else {
                this.queue_line(side, spacing, `-> integrity: ${py_format(tank.ai.container_integrity, ".2f")}`);
            }
            if (py_bool(tank.ai.contaminated)) {
                this.queue_line(side, spacing, "-> contaminated", this.text_red);
            }
            this.queue_line(side, spacing, `-> self sealing: ${py_str(tank.ai.self_sealing)}`);
            // update_fuel_system only drinks inventory[0], and only when the
            // name is in the engine fuel_type list
            if (py_bool((py_len(tank.ai.inventory) > 0))) {
                first = py_get(tank.ai.inventory, 0);
                for (eng of py_iter(ai.engines)) {
                    rejects = (((_t: any) => py_bool(_t) ? _t : (!(py_in(eng.ai.fuel_type, first.name))))((first.is_liquid === false)));
                    if (py_bool(rejects)) {
                        this.queue_line(side, spacing, `-> ${py_str(eng.name)} rejects ${py_str(first.name)}`, this.text_red);
                    }
                }
            }
        }

        // - electrical -
        // engines charge the batteries, and an internal-combustion start
        // requires a functioning electrical system
        py_set(side, 1, (py_get(side, 1) + spacing));
        this.queue_line(side, spacing, "-- electrical --");
        electrical_color = this.text_black;
        if (py_bool((ai.electrical_system_functioning === false))) {
            electrical_color = this.text_red;
        }
        this.queue_line(side, spacing, `electrical system: ${py_str(ai.electrical_system_functioning)}`, electrical_color);
        this.queue_line(side, spacing, `alternator: ${py_str(ai.alternator_amps)} A`);
        if (py_bool(py_eq(py_len(ai.batteries), 0))) {
            this.queue_line(side, spacing, "no batteries");
        }
        for (battery of py_iter(ai.batteries)) {
            charge_color = this.text_black;
            if (py_bool((battery.ai.state_of_charge <= 0))) {
                charge_color = this.text_red;
            }
            this.queue_line(side, spacing, `${py_str(battery.name)}: ${py_format(battery.ai.state_of_charge, ".1f")}/${py_format(battery.ai.max_capacity, ".0f")} Ah   ${py_str(battery.ai.voltage)} V ${py_str(battery.ai.type)}   health ${py_format(battery.ai.health, ".2f")}`, charge_color);
        }
    }

    load_main_screen() {
        // load main screen text and image
        let v: any;
        let hit: any;
        let spacing: any;
        let coord: any;
        let key: any;
        let value: any;
        let b: any;
        let wheel_damage: any;
        let wheel_destroyed: any;
        let engine_damaged: any;
        let total_penetrated: any;
        let total_non_penetrated: any;
        let penetrated_sorted: any;
        let non_penetrated_sorted: any;
        let hits_to_show: any;
        let remaining_slots: any;
        let pen_text: any;

        // ---------------------------------------------------------------------------
        this.image_objects = [];
        // hull at rotation 0. screen_center is the rotation origin
        v = new VehicleDiagnosticObject();
        v.image_list = this.vehicle.image_list;
        v.image_index = this.vehicle.image_index;
        v.image_rotation_offset = [py_get(this.vehicle.image_rotation_offset, 0), py_get(this.vehicle.image_rotation_offset, 1)];
        v.screen_coords = this.screen_center;
        this.image_objects.push(v);

        // turrets sit on the hull in the same frame (rotation 0), so a
        // traversed gun shows its yaw relative to the vehicle
        this.add_turret_sprites();

        // load collision markers
        for (hit of py_iter(this.vehicle.ai.collision_log)) {
            v = new VehicleDiagnosticObject();
            if (py_bool(hit.penetrated)) {
                v.image_list = ["hit_orange"];
            } else {
                v.image_list = ["hit_green"];
            }
            v.rotation_angle = math_2d.get_normalized_angle(hit.rotation_offset);
            v.world_coords = math_2d.calculate_relative_position(this.vehicle.world_coords, 0, hit.position_offset);
            this.image_objects.push(v);
        }

        this.text_queue = [];
        spacing = 15;
        coord = [40, 15];

        this.text_queue.push([this.menu_string, copy(coord), this.text_black]);
        py_set(coord, 1, (py_get(coord, 1) + spacing));
        py_set(coord, 1, (py_get(coord, 1) + spacing));

        this.text_queue.push([`vehicle: ${py_str(this.vehicle.name)}`, copy(coord), this.text_black]);
        py_set(coord, 1, (py_get(coord, 1) + spacing));
        if (py_bool(this.vehicle.ai.vehicle_disabled)) {
            this.text_queue.push(["disabled", copy(coord), this.text_red]);
            py_set(coord, 1, (py_get(coord, 1) + spacing));
        }

        // armor
        coord = [40, 150];
        this.text_queue.push(["-- armor --", copy(coord), this.text_black]);
        py_set(coord, 1, (py_get(coord, 1) + spacing));
        this.text_queue.push(["[armor, slope, spaced armor]", copy(coord), this.text_black]);
        py_set(coord, 1, (py_get(coord, 1) + spacing));
        this.text_queue.push(["vehicle body armor", copy(coord), this.text_black]);
        py_set(coord, 1, (py_get(coord, 1) + spacing));
        for (const _pair of py_iter(py_items(this.vehicle.ai.vehicle_armor))) {
            key = _pair[0];
            value = _pair[1];
            this.text_queue.push([`${py_str(key)} : ${py_str(value)}`, copy(coord), this.text_black]);
            py_set(coord, 1, (py_get(coord, 1) + spacing));
        }
        this.text_queue.push(["passenger compartment armor", copy(coord), this.text_black]);
        py_set(coord, 1, (py_get(coord, 1) + spacing));
        for (const _pair of py_iter(py_items(this.vehicle.ai.passenger_compartment_armor))) {
            key = _pair[0];
            value = _pair[1];
            this.text_queue.push([`${py_str(key)} : ${py_str(value)}`, copy(coord), this.text_black]);
            py_set(coord, 1, (py_get(coord, 1) + spacing));
        }

        // diagnostics
        coord = [40, 450];
        this.text_queue.push(["-- diagnostics --", copy(coord), this.text_black]);
        py_set(coord, 1, (py_get(coord, 1) + spacing));
        for (b of py_iter(this.vehicle.ai.turrets)) {
            if (py_bool(b.ai.turret_jammed)) {
                this.text_queue.push([`${py_str(b.name)} jammed`, copy(coord), this.text_red]);
                py_set(coord, 1, (py_get(coord, 1) + spacing));
            }
            if (py_bool(b.ai.primary_weapon.ai.damaged)) {
                this.text_queue.push([`${py_str(b.ai.primary_weapon.name)} damaged`, copy(coord), this.text_red]);
                py_set(coord, 1, (py_get(coord, 1) + spacing));
            }
        }

        wheel_damage = false;
        wheel_destroyed = false;
        for (b of py_iter(this.vehicle.ai.front_left_wheels)) {
            if (py_bool(b.ai.damaged)) {
                wheel_damage = true;
            }
            if (py_bool(b.ai.destroyed)) {
                wheel_destroyed = true;
            }
        }
        for (b of py_iter(this.vehicle.ai.front_right_wheels)) {
            if (py_bool(b.ai.damaged)) {
                wheel_damage = true;
            }
            if (py_bool(b.ai.destroyed)) {
                wheel_destroyed = true;
            }
        }
        for (b of py_iter(this.vehicle.ai.rear_left_wheels)) {
            if (py_bool(b.ai.damaged)) {
                wheel_damage = true;
            }
            if (py_bool(b.ai.destroyed)) {
                wheel_destroyed = true;
            }
        }
        for (b of py_iter(this.vehicle.ai.rear_right_wheels)) {
            if (py_bool(b.ai.damaged)) {
                wheel_damage = true;
            }
            if (py_bool(b.ai.destroyed)) {
                wheel_destroyed = true;
            }
        }
        if (py_bool(wheel_damage)) {
            this.text_queue.push(["wheel(s) damaged", copy(coord), this.text_red]);
            py_set(coord, 1, (py_get(coord, 1) + spacing));
        }
        if (py_bool(wheel_destroyed)) {
            this.text_queue.push(["wheel(s) destroyed", copy(coord), this.text_red]);
            py_set(coord, 1, (py_get(coord, 1) + spacing));
        }
        engine_damaged = false;
        for (b of py_iter(this.vehicle.ai.engines)) {
            if (py_bool(b.ai.damaged)) {
                engine_damaged = true;
            }
        }
        if (py_bool(engine_damaged)) {
            this.text_queue.push(["engine(s) damaged", copy(coord), this.text_red]);
            py_set(coord, 1, (py_get(coord, 1) + spacing));
        }

        // - fuel tank data -
        // this should move to its own page

        coord = [40, 600];
        this.text_queue.push(["-- fuel data --", copy(coord), this.text_black]);
        py_set(coord, 1, (py_get(coord, 1) + spacing));
        for (b of py_iter(this.vehicle.ai.fuel_tanks)) {
            this.text_queue.push([`Fuel Tank: ${py_str(b.name)}`, copy(coord), this.text_black]);
            py_set(coord, 1, (py_get(coord, 1) + spacing));
            if (py_bool((py_len(b.ai.inventory) > 0))) {
                if (py_bool(py_in(py_get(b.ai.inventory, 0).name, "gas"))) {
                    this.text_queue.push([`-> gas: ${py_str(py_get(b.ai.inventory, 0).volume)} liters`, copy(coord), this.text_black]);
                    py_set(coord, 1, (py_get(coord, 1) + spacing));
                }
                if (py_bool(py_in(py_get(b.ai.inventory, 0).name, "diesel"))) {
                    this.text_queue.push([`-> diesel: ${py_str(py_get(b.ai.inventory, 0).volume)} liters`, copy(coord), this.text_black]);
                    py_set(coord, 1, (py_get(coord, 1) + spacing));
                }
            }
            if (py_bool(b.ai.punctured)) {
                this.text_queue.push([`-> punctured`, copy(coord), this.text_red]);
                py_set(coord, 1, (py_get(coord, 1) + spacing));
            }
            if (py_bool(b.ai.contaminated)) {
                this.text_queue.push([`-> contaminated`, copy(coord), this.text_red]);
                py_set(coord, 1, (py_get(coord, 1) + spacing));
            }
        }

        // - hit log data -
        coord = [40, 700];
        this.text_queue.push(["-- recent hit data --", copy(coord), this.text_black]);
        py_set(coord, 1, (py_get(coord, 1) + spacing));

        total_penetrated = py_len(py_iter(this.vehicle.ai.collision_log).filter((h) => (py_bool(h.penetrated))).map((h) => (h)));
        total_non_penetrated = py_len(py_iter(this.vehicle.ai.collision_log).filter((h) => (py_bool(!(py_bool(h.penetrated))))).map((h) => (h)));
        this.text_queue.push([`Total hits - Penetrated: ${py_str(total_penetrated)}, Non-penetrated: ${py_str(total_non_penetrated)}`, copy(coord), this.text_black]);
        py_set(coord, 1, (py_get(coord, 1) + spacing));

        penetrated_sorted = py_sorted(py_iter(this.vehicle.ai.collision_log).filter((h) => (py_bool(h.penetrated))).map((h) => (h)), (x) => (x.penetration_value), true);
        non_penetrated_sorted = py_sorted(py_iter(this.vehicle.ai.collision_log).filter((h) => (py_bool(!(py_bool(h.penetrated))))).map((h) => (h)), (x) => (x.penetration_value), true);

        hits_to_show = [];
        hits_to_show.push(...py_slice(penetrated_sorted, null, this.max_display_hits));
        remaining_slots = (this.max_display_hits - py_len(hits_to_show));
        if (py_bool((((_t: any) => py_bool(_t) ? (non_penetrated_sorted) : _t)((remaining_slots > 0))))) {
            hits_to_show.push(...py_slice(non_penetrated_sorted, null, remaining_slots));
        }

        for (b of py_iter(hits_to_show)) {
            pen_text = `[penetrated: ${py_str(b.penetrated)}] [distance: ${py_str(b.distance)}] [projectile: ${py_str(b.projectile_name)}] [penetration value: ${py_str(b.penetration_value)}] [armor value: ${py_str(b.armor_value)}] [side: ${py_str(b.hit_side)}] [compartment: ${py_str(b.hit_compartment)}] [result: ${py_str(b.result)}]`;
            if (py_bool(b.penetrated)) {
                this.text_queue.push([pen_text, copy(coord), this.text_red]);
                py_set(coord, 1, (py_get(coord, 1) + spacing));
            } else {
                this.text_queue.push([pen_text, copy(coord), this.text_black]);
                py_set(coord, 1, (py_get(coord, 1) + spacing));
            }
        }
    }

    add_turret_sprites() {
        // draw each visible turret on the hull at its mount.
        //
        //         the hull sprite is shown at rotation 0, so position_offset is
        //         applied in that frame and the sprite uses turret_rotation instead
        //         of the world angle (vehicle rotation + turret_rotation).
        //         image_rotation_offset keeps the pivot on the mount.
        //         
        let turret: any;
        let v: any;

        // ---------------------------------------------------------------------------
        for (turret of py_iter(this.vehicle.ai.turrets)) {
            if (py_bool((turret.render === false))) {
                continue;
            }
            if (py_bool(py_eq(py_len(turret.image_list), 0))) {
                continue;
            }
            v = new VehicleDiagnosticObject();
            v.image_list = turret.image_list;
            v.image_index = turret.image_index;
            v.image_rotation_offset = [py_get(turret.image_rotation_offset, 0), py_get(turret.image_rotation_offset, 1)];
            v.rotation_angle = math_2d.get_normalized_angle(turret.ai.turret_rotation);
            v.world_coords = math_2d.calculate_relative_position(this.vehicle.world_coords, 0, turret.ai.position_offset);
            this.image_objects.push(v);
        }
    }

    get_turret_ammo_types(weapon: any, vehicle: any) {
        // get a dict of projectile types and counts for all compatible magazines
        let ammo_types: any;
        let b: any;
        let projectile: any;
        let p_type: any;

        // ---------------------------------------------------------------------------
        ammo_types = {};

        // check magazines in inventory
        for (b of py_iter(vehicle.ai.inventory)) {
            if (py_bool(b.is_gun_magazine)) {
                if (py_bool(py_in(b.ai.compatible_guns, weapon.world_builder_identity))) {
                    for (projectile of py_iter(b.ai.projectiles)) {
                        p_type = projectile.ai.projectile_type;
                        if (py_bool(py_in(ammo_types, p_type))) {
                            py_set(ammo_types, p_type, (py_get(ammo_types, p_type) + 1));
                        } else {
                            py_set(ammo_types, p_type, 1);
                        }
                    }
                }
            }
        }

        // check ammo_rack for vehicles
        if (py_bool(vehicle.is_vehicle)) {
            for (b of py_iter(vehicle.ai.ammo_rack)) {
                if (py_bool(b.is_gun_magazine)) {
                    if (py_bool(py_in(b.ai.compatible_guns, weapon.world_builder_identity))) {
                        for (projectile of py_iter(b.ai.projectiles)) {
                            p_type = projectile.ai.projectile_type;
                            if (py_bool(py_in(ammo_types, p_type))) {
                                py_set(ammo_types, p_type, (py_get(ammo_types, p_type) + 1));
                            } else {
                                py_set(ammo_types, p_type, 1);
                            }
                        }
                    }
                }
            }
        }

        return ammo_types;
    }

    load_turret_screen() {
        // load main screen text and image
        let turret_coords: any;
        let turret: any;
        let v: any;
        let spacing: any;
        let coord: any;
        let b: any;
        let ammo_gun: any;
        let ammo_inventory: any;
        let magazine_count: any;
        let fired_types: any;
        let p_type: any;
        let count: any;
        let ammo_types: any;

        // ---------------------------------------------------------------------------
        this.image_objects = [];
        turret_coords = [];
        if (py_bool(py_eq(py_len(this.vehicle.ai.turrets), 0))) {
            // pass
        } else if (py_bool(py_eq(py_len(this.vehicle.ai.turrets), 1))) {
            turret_coords = [this.screen_center];
        }
        if (py_bool(py_eq(py_len(this.vehicle.ai.turrets), 2))) {
            turret_coords = [];
            turret_coords.push([(py_get(this.screen_center, 0) + 200), py_get(this.screen_center, 1)]);
            turret_coords.push([(py_get(this.screen_center, 0) - 200), py_get(this.screen_center, 1)]);
        }

        if (py_bool(py_eq(py_len(this.vehicle.ai.turrets), 3))) {
            turret_coords = [];
            turret_coords.push([(py_get(this.screen_center, 0) + 200), py_get(this.screen_center, 1)]);
            turret_coords.push([py_get(this.screen_center, 0), py_get(this.screen_center, 1)]);
            turret_coords.push([(py_get(this.screen_center, 0) - 300), py_get(this.screen_center, 1)]);
        }

        for (turret of py_iter(this.vehicle.ai.turrets)) {
            v = new VehicleDiagnosticObject();
            v.image_list = turret.image_list;
            v.screen_coords = py_list_pop(turret_coords);
            this.image_objects.push(v);
        }

        this.text_queue = [];
        spacing = 15;
        coord = [40, 15];

        this.text_queue.push([this.menu_string, copy(coord), this.text_black]);
        py_set(coord, 1, (py_get(coord, 1) + spacing));
        py_set(coord, 1, (py_get(coord, 1) + spacing));

        // - turret data -
        // this should eventually move to its own page
        coord = [40, 150];

        for (b of py_iter(this.vehicle.ai.turrets)) {
            this.text_queue.push([`Turret: ${py_str(b.name)}`, copy(coord), this.text_black]);
            py_set(coord, 1, (py_get(coord, 1) + spacing));

            if (py_bool(b.ai.turret_jammed)) {
                this.text_queue.push([" -> Turret ring is jammed", copy(coord), this.text_red]);
                py_set(coord, 1, (py_get(coord, 1) + spacing));
            }

            if (py_bool(!(py_eq(b.ai.primary_weapon, null)))) {
                this.text_queue.push([` -> ${py_str(b.ai.primary_weapon.name)}`, copy(coord), this.text_black]);
                py_set(coord, 1, (py_get(coord, 1) + spacing));
                if (py_bool(b.ai.primary_weapon.ai.action_jammed)) {
                    this.text_queue.push([" --> action is jammed", copy(coord), this.text_red]);
                    py_set(coord, 1, (py_get(coord, 1) + spacing));
                }
                if (py_bool(b.ai.primary_weapon.ai.damaged)) {
                    this.text_queue.push([" --> weapon is damaged", copy(coord), this.text_red]);
                    py_set(coord, 1, (py_get(coord, 1) + spacing));
                }
                const _unpack = this.vehicle.world.player.ai.check_ammo(b.ai.primary_weapon, this.vehicle);
                ammo_gun = _unpack[0];
                ammo_inventory = _unpack[1];
                magazine_count = _unpack[2];
                this.text_queue.push([` --> ammo ${py_str(ammo_gun)}/${py_str(ammo_inventory)}`, copy(coord), this.text_black]);
                py_set(coord, 1, (py_get(coord, 1) + spacing));
                this.text_queue.push([` --> rounds fired: ${py_str(b.ai.primary_weapon.ai.rounds_fired)}`, copy(coord), this.text_black]);
                py_set(coord, 1, (py_get(coord, 1) + spacing));

                // display rounds fired by type
                fired_types = py_getattr(b.ai.primary_weapon.ai, "rounds_fired_type", {}, true);
                if (py_bool(fired_types)) {
                    this.text_queue.push([" --> rounds fired by type:", copy(coord), this.text_black]);
                    py_set(coord, 1, (py_get(coord, 1) + spacing));
                    for (const _pair of py_iter(py_items(fired_types))) {
                        p_type = _pair[0];
                        count = _pair[1];
                        this.text_queue.push([`     ${py_str(p_type)}: ${py_str(count)}`, copy(coord), this.text_black]);
                        py_set(coord, 1, (py_get(coord, 1) + spacing));
                    }
                }

                this.text_queue.push([` --> accuracy: ${py_str(b.ai.primary_weapon.ai.get_accuracy())}`, copy(coord), this.text_black]);
                py_set(coord, 1, (py_get(coord, 1) + spacing));

                // display ammo types breakdown
                ammo_types = this.get_turret_ammo_types(b.ai.primary_weapon, this.vehicle);
                if (py_bool(ammo_types)) {
                    this.text_queue.push([" --> ammo types:", copy(coord), this.text_black]);
                    py_set(coord, 1, (py_get(coord, 1) + spacing));
                    for (const _pair of py_iter(py_items(ammo_types))) {
                        p_type = _pair[0];
                        count = _pair[1];
                        this.text_queue.push([`     ${py_str(p_type)}: ${py_str(count)}`, copy(coord), this.text_black]);
                        py_set(coord, 1, (py_get(coord, 1) + spacing));
                    }
                }
            }

            if (py_bool(!(py_eq(b.ai.coaxial_weapon, null)))) {
                this.text_queue.push([` -> ${py_str(b.ai.coaxial_weapon.name)}`, copy(coord), this.text_black]);
                py_set(coord, 1, (py_get(coord, 1) + spacing));
                if (py_bool(b.ai.coaxial_weapon.ai.action_jammed)) {
                    this.text_queue.push([" --> action is jammed", copy(coord), this.text_red]);
                    py_set(coord, 1, (py_get(coord, 1) + spacing));
                }
                if (py_bool(b.ai.coaxial_weapon.ai.damaged)) {
                    this.text_queue.push([" --> weapon is damaged", copy(coord), this.text_red]);
                    py_set(coord, 1, (py_get(coord, 1) + spacing));
                }
                const _unpack = this.vehicle.world.player.ai.check_ammo(b.ai.coaxial_weapon, this.vehicle);
                ammo_gun = _unpack[0];
                ammo_inventory = _unpack[1];
                magazine_count = _unpack[2];
                this.text_queue.push([` --> ammo ${py_str(ammo_gun)}/${py_str(ammo_inventory)}`, copy(coord), this.text_black]);
                py_set(coord, 1, (py_get(coord, 1) + spacing));
                this.text_queue.push([` --> rounds fired: ${py_str(b.ai.coaxial_weapon.ai.rounds_fired)}`, copy(coord), this.text_black]);
                py_set(coord, 1, (py_get(coord, 1) + spacing));

                // display rounds fired by type
                fired_types = py_getattr(b.ai.coaxial_weapon.ai, "rounds_fired_type", {}, true);
                if (py_bool(fired_types)) {
                    this.text_queue.push([" --> rounds fired by type:", copy(coord), this.text_black]);
                    py_set(coord, 1, (py_get(coord, 1) + spacing));
                    for (const _pair of py_iter(py_items(fired_types))) {
                        p_type = _pair[0];
                        count = _pair[1];
                        this.text_queue.push([`     ${py_str(p_type)}: ${py_str(count)}`, copy(coord), this.text_black]);
                        py_set(coord, 1, (py_get(coord, 1) + spacing));
                    }
                }

                this.text_queue.push([` --> accuracy: ${py_str(b.ai.coaxial_weapon.ai.get_accuracy())}`, copy(coord), this.text_black]);
                py_set(coord, 1, (py_get(coord, 1) + spacing));

                // display ammo types breakdown
                ammo_types = this.get_turret_ammo_types(b.ai.coaxial_weapon, this.vehicle);
                if (py_bool(ammo_types)) {
                    this.text_queue.push([" --> ammo types:", copy(coord), this.text_black]);
                    py_set(coord, 1, (py_get(coord, 1) + spacing));
                    for (const _pair of py_iter(py_items(ammo_types))) {
                        p_type = _pair[0];
                        count = _pair[1];
                        this.text_queue.push([`     ${py_str(p_type)}: ${py_str(count)}`, copy(coord), this.text_black]);
                        py_set(coord, 1, (py_get(coord, 1) + spacing));
                    }
                }
            }

            py_set(coord, 1, (py_get(coord, 1) + spacing));
            py_set(coord, 1, (py_get(coord, 1) + spacing));
        }
    }

    load_wheels_screen() {
        // load main screen text and image
        let v: any;
        let spacing: any;
        let coord: any;

        // ---------------------------------------------------------------------------
        this.image_objects = [];
        // add the main object
        v = new VehicleDiagnosticObject();
        v.image_list = this.vehicle.image_list;
        v.screen_coords = this.screen_center;
        this.image_objects.push(v);

        this.text_queue = [];
        spacing = 15;
        coord = [40, 15];

        this.text_queue.push([this.menu_string, copy(coord), this.text_black]);
        py_set(coord, 1, (py_get(coord, 1) + spacing));
        py_set(coord, 1, (py_get(coord, 1) + spacing));
    }

    update() {
        // update. called by graphics_2d_pygame

        // ---------------------------------------------------------------------------
        // pass
    }

}

export class VehicleDiagnosticObject {
    screen_coords: any;
    world_coords: any;
    scale_modifier: any;
    image: any;
    image_index: any;
    image_list: any;
    image_size: any;
    image_rotation_offset: any;
    rotation_angle: any;
    reset_image: any;

    constructor() {
        this.screen_coords = [0, 0];
        this.world_coords = [0, 0];
        this.scale_modifier = 0;
        this.image = null;
        this.image_index = 0;
        this.image_list = [];
        this.image_size = null;
        this.image_rotation_offset = [0, 0];
        this.rotation_angle = 0;
        this.reset_image = true;
    }

}
