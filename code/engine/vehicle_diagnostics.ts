/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes : vehicle diagnostics overlay state, input, and sprite placement
 */

import { copy } from "../ts_compat/copy.js";
import * as math_2d from "./math_2d.js";
import * as penetration_calculator from "./penetration_calculator.js";
import {
    armor_table_rows,
    clamp_scroll,
    collapse_hit_rows,
    filter_hit_rows,
    format_fuel_readout,
    fuel_fill_ratio,
    format_traverse_arc,
    format_traverse_speed,
    format_traverse_summary,
    layout_diagnostics,
    layout_turrets_tab,
    projectile_diameter_label,
    compact_crew_action,
    diagram_sprite_area,
    format_crew_role,
    sprite_opaque_center_shift,
    turret_armor_callouts,
    summarize_hits,
    turret_hits_for,
    turret_status,
    vehicle_faction_label,
    weapon_ready_label,
} from "./vehicle_diagnostics_ui.js";

function format_crew_action(action: any): string {
    if (action == null || action === "") {
        return "—";
    }
    if (typeof action === "object") {
        if (action.value) {
            return String(action.value);
        }
        if (action.name) {
            return String(action.name);
        }
    }
    const text = String(action);
    if (text.indexOf("VehicleCrewAction.") === 0) {
        return text.slice("VehicleCrewAction.".length).toLowerCase().replace(/_/g, " ");
    }
    return text;
}

export class VehicleDiagnostics {
    vehicle: any;
    screen_center: any;
    image_objects: any;
    exit: any;
    text_queue: any;
    current_tab: string;
    hit_scroll: number;
    content_scroll: number;
    penetrations_only: boolean;
    screen_size: number[];
    diagram_center: number[];
    diagram_scale: number;
    last_hit_count: number;
    hit_viewport_height: number;
    hit_content_height: number;
    content_viewport_height: number;
    content_height: number;

    constructor() {
        this.vehicle = null;
        this.screen_center = null;
        this.image_objects = [];
        this.exit = false;
        this.text_queue = [];
        this.current_tab = "main";
        this.hit_scroll = 0;
        this.content_scroll = 0;
        this.penetrations_only = false;
        this.screen_size = [1280, 720];
        this.diagram_center = [640, 280];
        this.diagram_scale = 1;
        this.last_hit_count = -1;
        this.hit_viewport_height = 160;
        this.hit_content_height = 0;
        this.content_viewport_height = 400;
        this.content_height = 0;
    }

    reset_session() {
        this.hit_scroll = 0;
        this.content_scroll = 0;
        this.penetrations_only = false;
        this.current_tab = "main";
        this.last_hit_count = -1;
        this.exit = false;
        this.text_queue = [];
    }

    handle_keydown(translated_key: any) {
        if (translated_key === "esc") {
            this.reset_session();
            this.exit = true;
            return;
        }
        if (translated_key === "1") {
            this.current_tab = "main";
            this.content_scroll = 0;
            this.load_main_screen();
            return;
        }
        if (translated_key === "2") {
            this.current_tab = "turrets";
            this.content_scroll = 0;
            this.load_turret_screen();
            return;
        }
        if (translated_key === "3") {
            this.current_tab = "crew";
            this.content_scroll = 0;
            this.load_crew_screen();
            return;
        }
        if (translated_key === "4") {
            this.current_tab = "engine";
            this.content_scroll = 0;
            this.load_engine_screen();
            return;
        }
        if (translated_key === "5") {
            this.current_tab = "wheels";
            this.content_scroll = 0;
            this.load_wheels_screen();
            return;
        }
        if (translated_key === "p" && this.current_tab === "main") {
            this.penetrations_only = !this.penetrations_only;
            this.hit_scroll = 0;
            return;
        }
        if (translated_key === "up") {
            this.scroll_by(-24);
            return;
        }
        if (translated_key === "down") {
            this.scroll_by(24);
            return;
        }
        if (translated_key === "pageup") {
            this.scroll_by(-this.active_viewport());
            return;
        }
        if (translated_key === "pagedown") {
            this.scroll_by(this.active_viewport());
        }
    }

    handle_wheel(direction: number) {
        // direction > 0 means wheel up / toward the top of the list
        if (direction > 0) {
            this.scroll_by(-36);
        } else if (direction < 0) {
            this.scroll_by(36);
        }
    }

    active_viewport(): number {
        if (this.current_tab === "main") {
            return Math.max(24, this.hit_viewport_height);
        }
        return Math.max(24, this.content_viewport_height);
    }

    scroll_by(delta: number) {
        if (this.current_tab === "main") {
            this.hit_scroll = clamp_scroll(
                this.hit_scroll + delta,
                this.hit_content_height,
                this.hit_viewport_height
            );
            return;
        }
        this.content_scroll = clamp_scroll(
            this.content_scroll + delta,
            this.content_height,
            this.content_viewport_height
        );
    }

    load(vehicle: any, screen_center: any) {
        this.reset_session();
        this.vehicle = vehicle;
        this.screen_center = screen_center;
        this.load_main_screen();
    }

    set_screen_size(width: number, height: number) {
        this.screen_size = [width, height];
        const layout = layout_diagnostics(width, height);
        this.diagram_center = layout.diagram_center;
        this.hit_viewport_height = Math.max(48, layout.hit_log.h - 78);
        if (this.current_tab === "turrets") {
            const turret_count = this.vehicle && this.vehicle.ai && Array.isArray(this.vehicle.ai.turrets)
                ? this.vehicle.ai.turrets.length
                : 0;
            const turret_layout = layout_turrets_tab(width, height, turret_count);
            this.content_viewport_height = Math.max(48, turret_layout.viewport.h);
        } else {
            this.content_viewport_height = Math.max(48, layout.content.h - 16);
        }
        this.hit_scroll = clamp_scroll(
            this.hit_scroll,
            this.hit_content_height,
            this.hit_viewport_height
        );
        this.content_scroll = clamp_scroll(
            this.content_scroll,
            this.content_height,
            this.content_viewport_height
        );
    }

    refresh_images() {
        if (this.vehicle == null) {
            return;
        }
        const hit_count = this.vehicle.ai && Array.isArray(this.vehicle.ai.collision_log)
            ? this.vehicle.ai.collision_log.length
            : 0;
        if (this.current_tab === "main" && hit_count !== this.last_hit_count) {
            this.load_main_screen();
        }
    }

    load_crew_screen() {
        this.image_objects = [];
        this.last_hit_count = -1;
    }

    load_engine_screen() {
        this.image_objects = [];
        this.last_hit_count = -1;
    }

    load_wheels_screen() {
        this.image_objects = [];
        this.last_hit_count = -1;
    }

    load_main_screen() {
        this.image_objects = [];
        if (this.vehicle == null) {
            return;
        }

        const hull = new VehicleDiagnosticObject();
        hull.image_list = this.vehicle.image_list;
        hull.image_index = this.vehicle.image_index;
        hull.image_rotation_offset = [
            this.vehicle.image_rotation_offset[0],
            this.vehicle.image_rotation_offset[1],
        ];
        hull.screen_coords = copy(this.diagram_center);
        hull.world_coords = copy(this.vehicle.world_coords);
        this.image_objects.push(hull);

        this.add_turret_sprites();

        const log = this.vehicle.ai.collision_log || [];
        this.last_hit_count = log.length;
        for (const hit of log) {
            const marker = new VehicleDiagnosticObject();
            if (hit.penetrated) {
                marker.image_list = ["hit_orange"];
            } else {
                marker.image_list = ["hit_green"];
            }
            marker.rotation_angle = math_2d.get_normalized_angle(hit.rotation_offset);
            marker.world_coords = math_2d.calculate_relative_position(
                this.vehicle.world_coords, 0, hit.position_offset
            );
            marker.is_hit_arrow = true;
            marker.projectile_name = hit.projectile_name;
            marker.hit_penetrated = !!hit.penetrated;
            this.image_objects.push(marker);
        }
    }

    add_turret_sprites() {
        if (this.vehicle == null || this.vehicle.ai == null) {
            return;
        }
        for (const turret of this.vehicle.ai.turrets) {
            if (turret.render === false) {
                continue;
            }
            if (!turret.image_list || turret.image_list.length === 0) {
                continue;
            }
            const sprite = new VehicleDiagnosticObject();
            sprite.image_list = turret.image_list;
            sprite.image_index = turret.image_index;
            sprite.image_rotation_offset = [
                turret.image_rotation_offset[0],
                turret.image_rotation_offset[1],
            ];
            sprite.rotation_angle = math_2d.get_normalized_angle(
                (Number(turret.ai.heading_offset) || 0) + turret.ai.turret_rotation
            );
            sprite.world_coords = math_2d.calculate_relative_position(
                this.vehicle.world_coords, 0, turret.ai.position_offset
            );
            this.image_objects.push(sprite);
        }
    }

    load_turret_screen() {
        this.image_objects = [];
        this.last_hit_count = -1;
        if (this.vehicle == null || this.vehicle.ai == null) {
            return;
        }
        const turrets = this.vehicle.ai.turrets || [];
        for (let i = 0; i < turrets.length; i++) {
            const turret = turrets[i];
            if (turret.render === false) {
                continue;
            }
            if (!turret.image_list || turret.image_list.length === 0) {
                continue;
            }
            const sprite = new VehicleDiagnosticObject();
            sprite.image_list = turret.image_list;
            sprite.image_index = turret.image_index;
            sprite.image_rotation_offset = [
                turret.image_rotation_offset ? turret.image_rotation_offset[0] : 0,
                turret.image_rotation_offset ? turret.image_rotation_offset[1] : 0,
            ];
            sprite.rotation_angle = math_2d.get_normalized_angle(
                turret.ai
                    ? ((Number(turret.ai.heading_offset) || 0) + turret.ai.turret_rotation)
                    : 0
            );
            sprite.turret_index = i;
            this.image_objects.push(sprite);
        }
        this.place_turret_sprites();
    }

    place_turret_sprites() {
        if (this.current_tab !== "turrets") {
            return;
        }
        const turrets = this.vehicle && this.vehicle.ai ? this.vehicle.ai.turrets || [] : [];
        const layout = layout_turrets_tab(
            this.screen_size[0],
            this.screen_size[1],
            turrets.length
        );
        this.content_height = layout.content_height;
        this.content_viewport_height = Math.max(48, layout.viewport.h);
        this.content_scroll = clamp_scroll(
            this.content_scroll,
            this.content_height,
            this.content_viewport_height
        );
        for (const sprite of this.image_objects) {
            const index = Number(sprite.turret_index);
            const card = layout.cards[index];
            if (card == null) {
                continue;
            }
            const turret = turrets[index];
            if (turret && turret.ai) {
                const next_angle = math_2d.get_normalized_angle(
                    (Number(turret.ai.heading_offset) || 0) + turret.ai.turret_rotation
                );
                if (sprite.rotation_angle !== next_angle) {
                    sprite.rotation_angle = next_angle;
                    sprite.reset_image = true;
                }
            }
            const callouts = turret_armor_callouts(
                card.diagram,
                armor_table_rows(turret && turret.ai ? turret.ai.turret_armor : null)
            );
            const area = diagram_sprite_area(card.diagram, callouts);
            const scale = Number(sprite.draw_scale) || 1;
            const shift = sprite_opaque_center_shift(
                sprite.source_size,
                sprite.opaque_bounds,
                sprite.rotation_angle,
                sprite.image_rotation_offset,
                scale
            );
            sprite.screen_coords = [
                area.x + Math.round(area.w / 2) - shift[0],
                area.y + Math.round(area.h / 2) - shift[1] - this.content_scroll,
            ];
        }
    }

    get_turret_ammo_types(weapon: any, vehicle: any) {
        const ammo_types: Record<string, number> = {};
        if (weapon == null || vehicle == null || vehicle.ai == null) {
            return ammo_types;
        }

        const add_from = (magazines: any[]) => {
            if (!Array.isArray(magazines)) {
                return;
            }
            for (const magazine of magazines) {
                if (!magazine || !magazine.is_gun_magazine) {
                    continue;
                }
                if (
                    !magazine.ai
                    || !Array.isArray(magazine.ai.compatible_guns)
                    || magazine.ai.compatible_guns.indexOf(weapon.world_builder_identity) < 0
                ) {
                    continue;
                }
                for (const projectile of magazine.ai.projectiles || []) {
                    const p_type = projectile.ai.projectile_type;
                    ammo_types[p_type] = (ammo_types[p_type] || 0) + 1;
                }
            }
        };

        add_from(vehicle.ai.inventory);
        if (vehicle.is_vehicle) {
            add_from(vehicle.ai.ammo_rack);
        }
        return ammo_types;
    }

    collect_header() {
        const vehicle = this.vehicle;
        const disabled = !!(vehicle && vehicle.ai && vehicle.ai.vehicle_disabled);
        const on_fire = !!(vehicle && vehicle.ai && vehicle.ai.on_fire);
        return {
            name: vehicle && vehicle.name ? String(vehicle.name) : "Vehicle",
            faction: vehicle_faction_label(vehicle),
            disabled: disabled,
            on_fire: on_fire,
            tab: this.current_tab,
        };
    }

    collect_main_view() {
        const vehicle = this.vehicle;
        const ai = vehicle && vehicle.ai ? vehicle.ai : {};
        const hits = Array.isArray(ai.collision_log) ? ai.collision_log : [];
        const collapsed = collapse_hit_rows(hits, true);
        const rows = filter_hit_rows(collapsed, this.penetrations_only);
        let fuel_current = 0;
        let fuel_capacity = 0;
        if (typeof ai.read_fuel_gauge === "function") {
            const gauge = ai.read_fuel_gauge();
            fuel_current = gauge[0];
            fuel_capacity = gauge[1];
        }
        return {
            armor_sections: this.collect_armor_sections(),
            diagnostics: this.collect_diagnostics(),
            fuel: {
                current: fuel_current,
                capacity: fuel_capacity,
                text: format_fuel_readout(fuel_current, fuel_capacity),
                ratio: fuel_fill_ratio(fuel_current, fuel_capacity),
                tanks: this.collect_fuel_tanks(),
            },
            summary: summarize_hits(hits),
            rows: rows,
            penetrations_only: this.penetrations_only,
            hit_scroll: this.hit_scroll,
        };
    }

    collect_armor_sections() {
        const ai = this.vehicle && this.vehicle.ai ? this.vehicle.ai : {};
        const sections = [];
        const body = armor_table_rows(ai.vehicle_armor);
        if (body.length > 0) {
            sections.push({ title: "Vehicle Body", rows: body });
        }
        const passenger = armor_table_rows(ai.passenger_compartment_armor);
        if (passenger.length > 0) {
            sections.push({ title: "Passenger Comp.", rows: passenger });
        }
        return sections;
    }

    collect_diagnostics() {
        const issues: { text: string, tone: string }[] = [];
        const ai = this.vehicle && this.vehicle.ai ? this.vehicle.ai : {};
        if (ai.vehicle_disabled) {
            issues.push({ text: "Vehicle disabled", tone: "red" });
        }
        if (ai.on_fire) {
            issues.push({ text: "Vehicle on fire", tone: "red" });
        }
        if (ai.fuel_leak) {
            issues.push({ text: "Fuel leak", tone: "red" });
        }
        if (ai.electrical_system_functioning === false) {
            issues.push({ text: "Electrical system failed", tone: "red" });
        }
        for (const turret of ai.turrets || []) {
            if (turret.ai && turret.ai.turret_jammed) {
                issues.push({ text: String(turret.name) + " jammed", tone: "red" });
            }
            this.push_weapon_issues(issues, turret.ai ? turret.ai.primary_weapon : null);
            this.push_weapon_issues(issues, turret.ai ? turret.ai.coaxial_weapon : null);
        }
        let wheel_damage = false;
        let wheel_destroyed = false;
        for (const wheel of this.all_wheels()) {
            if (wheel.ai && wheel.ai.damaged) {
                wheel_damage = true;
            }
            if (wheel.ai && wheel.ai.destroyed) {
                wheel_destroyed = true;
            }
        }
        if (wheel_destroyed) {
            issues.push({ text: "Wheel(s) destroyed", tone: "red" });
        } else if (wheel_damage) {
            issues.push({ text: "Wheel(s) damaged", tone: "amber" });
        }
        for (const engine of ai.engines || []) {
            if (engine.ai && engine.ai.damaged) {
                issues.push({ text: String(engine.name) + " damaged", tone: "red" });
            }
        }
        for (const tank of ai.fuel_tanks || []) {
            if (tank.ai && tank.ai.punctured) {
                issues.push({ text: String(tank.name) + " punctured", tone: "red" });
            }
            if (tank.ai && tank.ai.contaminated) {
                issues.push({ text: String(tank.name) + " contaminated", tone: "amber" });
            }
        }
        if (issues.length === 0) {
            issues.push({ text: "All systems operational", tone: "green" });
        }
        return issues;
    }

    push_weapon_issues(issues: { text: string, tone: string }[], weapon: any) {
        if (weapon == null || weapon.ai == null) {
            return;
        }
        if (weapon.ai.damaged) {
            issues.push({ text: String(weapon.name) + " damaged", tone: "red" });
        }
        if (weapon.ai.action_jammed) {
            issues.push({ text: String(weapon.name) + " action jammed", tone: "amber" });
        }
    }

    collect_fuel_tanks() {
        const tanks = [];
        const ai = this.vehicle && this.vehicle.ai ? this.vehicle.ai : {};
        for (const tank of ai.fuel_tanks || []) {
            let volume = 0;
            let fuel_name = "";
            if (tank.ai && Array.isArray(tank.ai.inventory) && tank.ai.inventory.length > 0) {
                const item = tank.ai.inventory[0];
                volume = item.volume || 0;
                fuel_name = item.name ? String(item.name) : "";
            }
            tanks.push({
                name: tank.name ? String(tank.name) : "Fuel Tank",
                text: format_fuel_readout(volume, tank.volume),
                fuel_name: fuel_name,
                punctured: !!(tank.ai && tank.ai.punctured),
                contaminated: !!(tank.ai && tank.ai.contaminated),
            });
        }
        return tanks;
    }

    collect_crew_view() {
        const rows = [];
        const crew = this.vehicle && this.vehicle.ai ? this.vehicle.ai.vehicle_crew || [] : [];
        for (const role of crew) {
            if (role.role_occupied && role.human) {
                const action = format_crew_action(
                    role.human.ai
                    && role.human.ai.memory
                    && role.human.ai.memory["task_vehicle_crew"]
                    ? role.human.ai.memory["task_vehicle_crew"]["current_action"]
                    : ""
                );
                const bp = role.human.ai ? Number(role.human.ai.blood_pressure) : 0;
                rows.push({
                    role: String(role.role_name || "crew"),
                    name: String(role.human.name || "unknown"),
                    blood: Number.isFinite(bp) ? bp.toFixed(0) : "—",
                    action: action ? String(action) : "—",
                    occupied: true,
                    wounded: Number.isFinite(bp) && bp < 80,
                });
            } else {
                rows.push({
                    role: String(role.role_name || "crew"),
                    name: "unoccupied",
                    blood: "—",
                    action: "—",
                    occupied: false,
                    wounded: false,
                });
            }
        }
        return rows;
    }

    collect_turret_view() {
        const cards = [];
        const vehicle = this.vehicle;
        const turrets = vehicle && vehicle.ai ? vehicle.ai.turrets || [] : [];
        const hits = vehicle && vehicle.ai && Array.isArray(vehicle.ai.collision_log)
            ? vehicle.ai.collision_log
            : [];
        for (let i = 0; i < turrets.length; i++) {
            const turret = turrets[i];
            const name = turret.name ? String(turret.name) : "Turret";
            const rotation_range = turret.ai && Array.isArray(turret.ai.rotation_range)
                ? turret.ai.rotation_range
                : [-20, 20];
            const rotation_speed = turret.ai ? turret.ai.rotation_speed : 0;
            const rotation = turret.ai ? turret.ai.turret_rotation : 0;
            const turret_hits = turret_hits_for(hits, name);
            const collapsed = collapse_hit_rows(turret_hits, true);
            const card: any = {
                index: i,
                name: name,
                jammed: !!(turret.ai && turret.ai.turret_jammed),
                damaged: false,
                primary: !!(turret.ai && turret.ai.primary_turret),
                small: !!(turret.ai && turret.ai.small),
                remote: !!(turret.ai && turret.ai.remote_operated),
                rotation: rotation,
                rotation_range: rotation_range,
                rotation_speed: rotation_speed,
                traverse_arc: format_traverse_arc(rotation_range),
                traverse_speed: format_traverse_speed(rotation_speed),
                traverse_summary: format_traverse_summary(rotation_range, rotation_speed, rotation),
                armor: armor_table_rows(turret.ai ? turret.ai.turret_armor : null),
                weapons: [],
                crew: this.collect_turret_crew(turret, vehicle),
                hits: turret_hits,
                hit_rows: collapsed,
                hit_summary: summarize_hits(turret_hits),
                has_sprite: !!(turret.image_list && turret.image_list.length > 0 && turret.render !== false),
            };
            this.push_weapon_card(
                card.weapons,
                turret.ai ? turret.ai.primary_weapon : null,
                vehicle,
                turret.ai ? turret.ai.primary_weapon_reload_speed : 0
            );
            this.push_weapon_card(
                card.weapons,
                turret.ai ? turret.ai.coaxial_weapon : null,
                vehicle,
                turret.ai ? turret.ai.coaxial_weapon_reload_speed : 0
            );
            for (const weapon of card.weapons) {
                if (weapon.damaged) {
                    card.damaged = true;
                }
            }
            const status = turret_status(card);
            card.status = status.label;
            card.status_tone = status.tone;
            cards.push(card);
        }
        return cards;
    }

    collect_turret_crew(turret: any, vehicle: any) {
        const rows = [];
        const crew = vehicle && vehicle.ai ? vehicle.ai.vehicle_crew || [] : [];
        const primary = !!(turret && turret.ai && turret.ai.primary_turret);
        for (const role of crew) {
            const bound = role.turret === turret;
            const turret_support = primary
                && role.turret == null
                && (role.is_assistant_gunner || role.is_commander);
            if (!bound && !turret_support) {
                continue;
            }
            if (role.role_occupied && role.human) {
                const action = format_crew_action(
                    role.human.ai
                    && role.human.ai.memory
                    && role.human.ai.memory["task_vehicle_crew"]
                    ? role.human.ai.memory["task_vehicle_crew"]["current_action"]
                    : ""
                );
                const bp = role.human.ai ? Number(role.human.ai.blood_pressure) : 0;
                rows.push({
                    role: format_crew_role(role.role_name || "crew"),
                    name: String(role.human.name || "unknown"),
                    blood: Number.isFinite(bp) ? bp.toFixed(0) : "—",
                    action: compact_crew_action(action ? String(action) : "—"),
                    occupied: true,
                    wounded: Number.isFinite(bp) && bp < 80,
                });
            } else {
                rows.push({
                    role: format_crew_role(role.role_name || "crew"),
                    name: "unoccupied",
                    blood: "—",
                    action: "—",
                    occupied: false,
                    wounded: false,
                });
            }
        }
        return rows;
    }

    count_weapon_ammo(weapon: any, vehicle: any): number[] {
        let ammo_gun = 0;
        let ammo_inventory = 0;
        if (
            vehicle
            && vehicle.world
            && vehicle.world.player
            && vehicle.world.player.ai
            && typeof vehicle.world.player.ai.check_ammo === "function"
        ) {
            const ammo = vehicle.world.player.ai.check_ammo(weapon, vehicle);
            return [ammo[0], ammo[1]];
        }
        if (weapon && weapon.ai && weapon.ai.magazine && weapon.ai.magazine.ai) {
            ammo_gun = Array.isArray(weapon.ai.magazine.ai.projectiles)
                ? weapon.ai.magazine.ai.projectiles.length
                : 0;
        }
        const add_from = (magazines: any[]) => {
            if (!Array.isArray(magazines) || weapon == null) {
                return;
            }
            for (const magazine of magazines) {
                if (!magazine || !magazine.is_gun_magazine) {
                    continue;
                }
                if (
                    !magazine.ai
                    || !Array.isArray(magazine.ai.compatible_guns)
                    || magazine.ai.compatible_guns.indexOf(weapon.world_builder_identity) < 0
                ) {
                    continue;
                }
                ammo_inventory += Array.isArray(magazine.ai.projectiles)
                    ? magazine.ai.projectiles.length
                    : 0;
            }
        };
        if (vehicle && vehicle.ai) {
            add_from(vehicle.ai.inventory);
            if (vehicle.is_vehicle) {
                add_from(vehicle.ai.ammo_rack);
            }
        }
        return [ammo_gun, ammo_inventory];
    }

    loaded_round_label(weapon: any): string {
        if (weapon == null || weapon.ai == null) {
            return "—";
        }
        const magazine = weapon.ai.magazine;
        const projectiles = magazine && magazine.ai && Array.isArray(magazine.ai.projectiles)
            ? magazine.ai.projectiles
            : [];
        if (projectiles.length === 0) {
            return "Empty";
        }
        const next = projectiles[projectiles.length - 1];
        if (next && next.ai && next.ai.projectile_type) {
            return String(next.ai.projectile_type);
        }
        if (next && next.name) {
            return String(next.name);
        }
        return "Loaded";
    }

    push_weapon_card(weapons: any[], weapon: any, vehicle: any, reload_speed: any = 0) {
        if (weapon == null) {
            return;
        }
        const ammo = this.count_weapon_ammo(weapon, vehicle);
        const ammo_gun = ammo[0];
        const ammo_inventory = ammo[1];
        const fired_types = weapon.ai && weapon.ai.rounds_fired_type
            ? weapon.ai.rounds_fired_type
            : {};
        const card = {
            name: weapon.name ? String(weapon.name) : "Weapon",
            jammed: !!(weapon.ai && weapon.ai.action_jammed),
            damaged: !!(weapon.ai && weapon.ai.damaged),
            ammo: String(ammo_gun) + " / " + String(ammo_inventory),
            ammo_gun: ammo_gun,
            ammo_inventory: ammo_inventory,
            loaded_round: this.loaded_round_label(weapon),
            reload_speed: Number(reload_speed) || (weapon.ai ? Number(weapon.ai.reload_speed) || 0 : 0),
            rounds_fired: weapon.ai ? weapon.ai.rounds_fired : 0,
            accuracy: weapon.ai && typeof weapon.ai.get_accuracy === "function"
                ? String(weapon.ai.get_accuracy())
                : "—",
            fired_types: fired_types,
            ammo_types: this.get_turret_ammo_types(weapon, vehicle),
            ready: "",
        };
        card.ready = weapon_ready_label(card);
        weapons.push(card);
    }

    collect_engine_view() {
        const ai = this.vehicle && this.vehicle.ai ? this.vehicle.ai : {};
        let total_engine_force = 0;
        for (const engine of ai.engines || []) {
            if (engine.ai && engine.ai.engine_on && engine.ai.damaged === false) {
                total_engine_force += engine.ai.max_engine_force * engine.ai.throttle_control;
            }
        }
        const drive_force = total_engine_force * (Number(ai.throttle) || 0);
        let gear_ratio = "?";
        if (ai.transmission && ai.current_gear != null && ai.transmission[ai.current_gear]) {
            gear_ratio = String(ai.transmission[ai.current_gear][0]);
        }
        let fuel_current = 0;
        let fuel_capacity = 0;
        if (typeof ai.read_fuel_gauge === "function") {
            const gauge = ai.read_fuel_gauge();
            fuel_current = gauge[0];
            fuel_capacity = gauge[1];
        }
        const engines = [];
        for (const engine of ai.engines || []) {
            const running = engine.ai && engine.ai.engine_on && engine.ai.damaged === false;
            const output = running ? engine.ai.max_engine_force * engine.ai.throttle_control : 0;
            const horsepower = engine.ai
                ? (engine.ai.max_engine_force * 0.7375) / 745.7
                : 0;
            engines.push({
                name: engine.name ? String(engine.name) : "Engine",
                on: !!(engine.ai && engine.ai.engine_on),
                damaged: !!(engine.ai && engine.ai.damaged),
                combustion: !!(engine.ai && engine.ai.internal_combustion),
                fuels: engine.ai && engine.ai.fuel_type
                    ? engine.ai.fuel_type.map((item: any) => String(item)).join(", ")
                    : "none",
                burn: engine.ai ? Number(engine.ai.fuel_consumption_rate).toFixed(4) : "0",
                idle: engine.ai ? Number(engine.ai.idle_fuel_consumption_rate).toFixed(4) : "0",
                reservoir: engine.ai ? Number(engine.ai.fuel_reservoir).toFixed(2) : "0",
                pending: engine.ai ? Number(engine.ai.fuel_consumed).toFixed(2) : "0",
                throttle: engine.ai ? Number(engine.ai.throttle_control).toFixed(2) : "0",
                output: output.toFixed(0),
                max_force: engine.ai ? Number(engine.ai.max_engine_force).toFixed(0) : "0",
                horsepower: horsepower.toFixed(0),
                weight: engine.weight,
            });
        }
        const tanks = [];
        for (const tank of ai.fuel_tanks || []) {
            const contents = [];
            if (tank.ai && Array.isArray(tank.ai.inventory)) {
                for (const item of tank.ai.inventory) {
                    if (item.is_liquid) {
                        contents.push(String(item.name) + ": " + Number(item.volume).toFixed(1) + " L");
                    } else {
                        contents.push(String(item.name) + " (not liquid)");
                    }
                }
            }
            tanks.push({
                name: tank.name ? String(tank.name) : "Fuel Tank",
                capacity: Number(tank.volume || 0).toFixed(1),
                contents: contents,
                punctured: !!(tank.ai && tank.ai.punctured),
                contaminated: !!(tank.ai && tank.ai.contaminated),
                integrity: tank.ai ? Number(tank.ai.container_integrity).toFixed(2) : "—",
                self_sealing: !!(tank.ai && tank.ai.self_sealing),
            });
        }
        const batteries = [];
        for (const battery of ai.batteries || []) {
            batteries.push({
                name: battery.name ? String(battery.name) : "Battery",
                charge: battery.ai ? Number(battery.ai.state_of_charge).toFixed(1) : "0",
                capacity: battery.ai ? Number(battery.ai.max_capacity).toFixed(0) : "0",
                voltage: battery.ai ? battery.ai.voltage : "—",
                type: battery.ai ? battery.ai.type : "",
                health: battery.ai ? Number(battery.ai.health).toFixed(2) : "—",
                empty: !!(battery.ai && battery.ai.state_of_charge <= 0),
            });
        }
        return {
            drivetrain: [
                ["Engines on", String(!!ai.engines_on)],
                ["Mount", ai.engine_at_front ? "front" : "rear"],
                ["Throttle", Number(ai.throttle || 0).toFixed(2)],
                ["Brake", Number(ai.brake_power || 0).toFixed(2)],
                ["Steering", Number(ai.wheel_steering || 0).toFixed(2)],
                ["Hull rotation", String(ai.rotation_speed)],
                ["Gear", String(ai.current_gear) + " (" + gear_ratio + ")"],
                ["Speed", Number(ai.current_speed || 0).toFixed(1)],
                ["Acceleration", Number(ai.acceleration || 0).toFixed(2)],
                ["Max road", Number(ai.max_speed || 0).toFixed(1)],
                ["Offroad", Number(ai.max_offroad_speed || 0).toFixed(1)],
                ["Dynamic", Number(ai.max_dynamic_speed || 0).toFixed(1)],
                ["Rolling resistance", Number(ai.rolling_resistance_coeff || 0).toFixed(3)],
                ["Weight", String(this.vehicle ? this.vehicle.weight : 0) + " kg"],
                ["Engine force", total_engine_force.toFixed(0) + " N"],
                ["Drive force", drive_force.toFixed(0) + " N"],
                ["Fuel leak", ai.fuel_leak ? "yes" : "no"],
                ["Disabled", ai.vehicle_disabled ? "yes" : "no"],
            ],
            engines: engines,
            fuel_text: format_fuel_readout(fuel_current, fuel_capacity),
            fuel_ratio: fuel_fill_ratio(fuel_current, fuel_capacity),
            tanks: tanks,
            electrical_ok: ai.electrical_system_functioning !== false,
            alternator: ai.alternator_amps,
            batteries: batteries,
        };
    }

    collect_wheels_view() {
        const groups = [
            ["Front left", this.vehicle.ai.front_left_wheels],
            ["Front right", this.vehicle.ai.front_right_wheels],
            ["Rear left", this.vehicle.ai.rear_left_wheels],
            ["Rear right", this.vehicle.ai.rear_right_wheels],
            ["Spare", this.vehicle.ai.spare_wheels],
        ];
        const cards = [];
        for (const group of groups) {
            const wheels = [];
            for (const wheel of group[1] || []) {
                let status = "operational";
                let tone = "green";
                if (wheel.ai && wheel.ai.destroyed) {
                    status = "destroyed";
                    tone = "red";
                } else if (wheel.ai && wheel.ai.damaged) {
                    status = "damaged";
                    tone = "amber";
                } else if (wheel.ai && wheel.ai.tire_destroyed) {
                    status = "tire destroyed";
                    tone = "red";
                } else if (wheel.ai && wheel.ai.tire_damaged) {
                    status = "tire damaged";
                    tone = "amber";
                }
                wheels.push({
                    name: wheel.name ? String(wheel.name) : "Wheel",
                    status: status,
                    tone: tone,
                    armor: wheel.ai ? wheel.ai.armor : null,
                });
            }
            cards.push({ title: group[0], wheels: wheels });
        }
        return cards;
    }

    all_wheels() {
        const ai = this.vehicle && this.vehicle.ai ? this.vehicle.ai : {};
        return []
            .concat(ai.front_left_wheels || [])
            .concat(ai.front_right_wheels || [])
            .concat(ai.rear_left_wheels || [])
            .concat(ai.rear_right_wheels || [])
            .concat(ai.spare_wheels || []);
    }

    diameter_label_for(projectile_name: any): string {
        return projectile_diameter_label(
            projectile_name,
            penetration_calculator.projectile_data
        );
    }

    update() {
        this.refresh_images();
        if (this.current_tab === "turrets") {
            this.place_turret_sprites();
        }
        this.hit_scroll = clamp_scroll(
            this.hit_scroll,
            this.hit_content_height,
            this.hit_viewport_height
        );
        this.content_scroll = clamp_scroll(
            this.content_scroll,
            this.content_height,
            this.content_viewport_height
        );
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
    is_hit_arrow: any;
    projectile_name: any;
    hit_penetrated: any;
    turret_index: any;
    source_size: any;
    opaque_bounds: any;
    draw_scale: any;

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
        this.is_hit_arrow = false;
        this.projectile_name = "";
        this.hit_penetrated = false;
        this.turret_index = -1;
        this.source_size = [1, 1];
        this.opaque_bounds = [0, 0, 1, 1];
        this.draw_scale = 1;
    }
}
