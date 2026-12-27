/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes :
 * A multi-barrel mount that the rest of the game treats as one gun.
 * The turret holds this object as primary_weapon. Each barrel is a normal
 * AIGun with its own magazine, cooldown, and projectile spawn.
 *
 * fire_mode "simultaneous":
 *     one fire() discharges every barrel that can fire.
 *     rate_of_fire is the pause between salvos.
 *     each barrel still will not fire faster than its own rate_of_fire.
 *     The Drilling uses this. Three guns, one trigger, one salvo per cycle.
 *
 * fire_mode "sequential":
 *     one fire() discharges the next barrel that can fire.
 *     rate_of_fire is the pause between those shots.
 *     a barrel still will not fire faster than its own rate_of_fire.
 *     To run every barrel at its own cyclic rate, set the mount
 *     rate_of_fire to barrel_rate / barrel_count.
 *
 * The gunner is unchanged. check_if_can_fire() and fire() are the normal
 * single-gun calls. magazine is the barrel the gunner should judge ammo
 * type from. reload_weapon() in ai_human sees multi_barrel and fills
 * every barrel from one reload.
 */

import { copy } from "../ts_compat/copy.js";
import * as log from "../engine/log.js";
import { AIGun } from "./ai_gun.js";

export class AIGunMulti extends AIGun {
    barrels: any[];
    multi_barrel: boolean;
    fire_mode: string;
    next_barrel: number;
    _fire_mode_warned: boolean;

    constructor(owner: any) {
        // Python sets barrels before AIGun.__init__ so the magazine and
        // round-counter assignments hit the properties below and no-op on an
        // empty barrel list. JS cannot read this before super(). The setters
        // treat a missing barrels list the same as that empty list.
        super(owner);
        this.barrels = [];
        this.multi_barrel = true;
        // "sequential" or "simultaneous"
        this.fire_mode = "sequential";
        this.next_barrel = 0;
        this._fire_mode_warned = false;
    }

    // ---------------------------------------------------------------------------
    adopt_barrels(barrels: any): void {
        // take ownership of the barrel guns and copy the gunner-facing stats.
        this.barrels = Array.from(barrels);
        this.next_barrel = 0;
        if (this.barrels.length === 0) {
            log.add_data(
                "error", "ai_gun_multi " + this.owner.name + " has no barrels", true
            );
            return;
        }
        const first = this.barrels[0].ai;
        this.muzzle_velocity = first.muzzle_velocity;
        this.mechanical_accuracy = first.mechanical_accuracy;
        this.mechanical_accuracy_deg = first.mechanical_accuracy_deg;
        this.range = first.range;
        this.indirect_range = first.indirect_range;
        this.minimum_range = first.minimum_range;
        this.type = first.type;
        this.use_antitank = first.use_antitank;
        this.use_antipersonnel = first.use_antipersonnel;
        this.direct_fire = first.direct_fire;
        this.indirect_fire = first.indirect_fire;
        this.reload_speed = first.reload_speed;
    }

    // ---------------------------------------------------------------------------
    rounds_loaded(): number {
        // rounds currently in all barrels
        let total = 0;
        for (const barrel of this.barrels) {
            const mag = barrel.ai.magazine;
            if (mag !== null) {
                total += mag.ai.projectiles.length;
            }
        }
        return total;
    }

    // ---------------------------------------------------------------------------
    check_if_can_fire(): boolean {
        // bool as to whether the mount can fire
        if (this.damaged || this.action_jammed) {
            return false;
        }
        if (this.barrels.length === 0) {
            return false;
        }
        if (this._interval_elapsed() === false) {
            return false;
        }
        if (this._mode() === "simultaneous") {
            for (const barrel of this.barrels) {
                if (barrel.ai.check_if_can_fire()) {
                    return true;
                }
            }
            return false;
        }
        return this._next_ready_barrel() !== null;
    }

    // ---------------------------------------------------------------------------
    fire(): void {
        // fire one barrel, or every ready barrel, depending on fire_mode
        if (this.check_if_can_fire() === false) {
            return;
        }
        let fired = false;
        if (this._mode() === "simultaneous") {
            for (const barrel of this.barrels) {
                if (barrel.ai.check_if_can_fire()) {
                    this._prepare_barrel(barrel);
                    barrel.ai.fire();
                    fired = true;
                }
            }
        } else {
            const barrel = this._next_ready_barrel();
            if (barrel !== null) {
                this._prepare_barrel(barrel);
                barrel.ai.fire();
                fired = true;
                const index = this.barrels.indexOf(barrel);
                this.next_barrel = (index + 1) % this.barrels.length;
            }
        }
        if (fired) {
            this.last_fired_time = this.owner.world.world_seconds;
        }
    }

    // ---------------------------------------------------------------------------
    reload_all(holder: any, preferred: any): boolean {
        // load every barrel from the vehicle's stores. return bool.
        //
        // preferred is the magazine the gunner or the player picked, or None.
        // Every barrel that is empty or holding a different round is filled
        // with that projectile type. Belts already of that type are left alone.
        if (this.barrels.length === 0) {
            return false;
        }
        const desired = this._projectile_type(preferred);
        let loaded_any = false;
        let used_preferred = false;
        for (const barrel of this.barrels) {
            if (this._barrel_keeps_magazine(barrel, desired)) {
                loaded_any = true;
                continue;
            }
            if (
                barrel.ai.magazine !== null
                && barrel.ai.magazine.ai.removable === false
            ) {
                continue;
            }
            let choice = null;
            if (
                used_preferred === false
                && preferred !== null
                && this._compatible(preferred)
            ) {
                choice = preferred;
                used_preferred = true;
            }
            if (choice === null) {
                choice = this._pick_stored(holder, desired);
            }
            if (choice === null) {
                continue;
            }
            this._stash(barrel, holder);
            this._take(choice, holder);
            barrel.ai.magazine = choice;
            loaded_any = true;
        }
        return loaded_any;
    }

    // ---------------------------------------------------------------------------
    _mode(): string {
        if (this.fire_mode === "simultaneous") {
            return "simultaneous";
        }
        if (this.fire_mode !== "sequential" && this._fire_mode_warned === false) {
            this._fire_mode_warned = true;
            log.add_data(
                "error",
                "ai_gun_multi unknown fire_mode " + this.fire_mode,
                true,
            );
        }
        return "sequential";
    }

    // ---------------------------------------------------------------------------
    _interval_elapsed(): boolean {
        // same comparison as AIGun: a rate of 0 still waits for a new timestamp
        return (
            this.owner.world.world_seconds - this.last_fired_time > this.rate_of_fire
        );
    }

    // ---------------------------------------------------------------------------
    _next_ready_barrel(): any {
        const count = this.barrels.length;
        for (let offset = 0; offset < count; offset++) {
            const index = (this.next_barrel + offset) % count;
            const barrel = this.barrels[index];
            if (barrel.ai.check_if_can_fire()) {
                return barrel;
            }
        }
        return null;
    }

    // ---------------------------------------------------------------------------
    _prepare_barrel(barrel: any): void {
        // copy the mount aim onto one barrel before it fires
        barrel.rotation_angle = this.owner.rotation_angle;
        barrel.ai.calculated_range = this.calculated_range;
        barrel.ai.indirect_fire_mode = this.indirect_fire_mode;
        barrel.ai.equipper = this.equipper;
    }

    // ---------------------------------------------------------------------------
    _barrel_keeps_magazine(barrel: any, desired: any): boolean {
        const mag = barrel.ai.magazine;
        if (mag === null || mag.ai.projectiles.length === 0) {
            return false;
        }
        if (desired === null) {
            return true;
        }
        return this._projectile_type(mag) === desired;
    }

    // ---------------------------------------------------------------------------
    _projectile_type(magazine: any): any {
        if (magazine === null || magazine.ai.projectiles.length === 0) {
            return null;
        }
        return magazine.ai.projectiles[0].ai.projectile_type;
    }

    // ---------------------------------------------------------------------------
    _compatible(magazine: any): boolean {
        if (magazine === null || magazine.is_gun_magazine === false) {
            return false;
        }
        if (magazine.ai.compatible_guns.indexOf(this.owner.world_builder_identity) === -1) {
            return false;
        }
        return magazine.ai.projectiles.length > 0;
    }

    // ---------------------------------------------------------------------------
    _stored_magazines(holder: any): any[] {
        const found = [];
        const containers = [holder.ai.inventory];
        if (holder.is_vehicle) {
            containers.push(holder.ai.ammo_rack);
        }
        for (const container of containers) {
            for (const magazine of container) {
                if (this._compatible(magazine)) {
                    found.push(magazine);
                }
            }
        }
        return found;
    }

    // ---------------------------------------------------------------------------
    _pick_stored(holder: any, desired: any): any {
        let best = null;
        let best_count = -1;
        for (const magazine of this._stored_magazines(holder)) {
            if (desired !== null && this._projectile_type(magazine) !== desired) {
                continue;
            }
            const count = magazine.ai.projectiles.length;
            if (count > best_count) {
                best = magazine;
                best_count = count;
            }
        }
        return best;
    }

    // ---------------------------------------------------------------------------
    _stash(barrel: any, holder: any): void {
        const old = barrel.ai.magazine;
        if (old === null) {
            return;
        }
        if (old.ai.removable === false) {
            return;
        }
        barrel.ai.magazine = null;
        if (old.ai.disintegrating && old.ai.projectiles.length === 0) {
            return;
        }
        holder.ai.event_add_inventory(old);
    }

    // ---------------------------------------------------------------------------
    _take(magazine: any, holder: any): void {
        if (holder.ai.inventory.indexOf(magazine) !== -1) {
            holder.ai.event_remove_inventory(magazine);
            return;
        }
        if (holder.is_vehicle && holder.ai.ammo_rack.indexOf(magazine) !== -1) {
            // event_remove_inventory only removes from the loose inventory.
            // a rack belt has to come off the rack or two barrels can share it.
            const index = holder.ai.ammo_rack.indexOf(magazine);
            holder.ai.ammo_rack.splice(index, 1);
            holder.ai.inventory_version = (holder.ai.inventory_version ?? 0) + 1;
            magazine.world_coords = copy(holder.world_coords);
            return;
        }
        log.add_data(
            "error",
            "ai_gun_multi.reload_all magazine not in inventory or ammo rack",
            true,
        );
    }
}

// Python @property. Defined on the prototype so they are not own fields
// (vars() / Object.keys omit them) and so they override AIGun's assignments.
Object.defineProperty(AIGunMulti.prototype, "magazine", {
    configurable: true,
    enumerable: false,
    get: function(): any {
        // the barrel magazine the gunner and penetration checks should read.
        //
        // A loaded belt is preferred, so the mount is not treated as empty
        // while another barrel still has rounds.
        if (this.barrels == null || this.barrels.length === 0) {
            return null;
        }
        for (const barrel of this.barrels) {
            const mag = barrel.ai.magazine;
            if (mag !== null && mag.ai.projectiles.length > 0) {
                return mag;
            }
        }
        return this.barrels[0].ai.magazine;
    },
    set: function(new_magazine: any): void {
        // put one magazine on the first empty barrel.
        //
        // A full reload of every barrel goes through reload_all(). This setter
        // only covers a direct assignment.
        if (this.barrels == null || this.barrels.length === 0) {
            return;
        }
        for (const barrel of this.barrels) {
            const mag = barrel.ai.magazine;
            if (mag === null || mag.ai.projectiles.length === 0) {
                barrel.ai.magazine = new_magazine;
                return;
            }
        }
        this.barrels[0].ai.magazine = new_magazine;
    },
});

Object.defineProperty(AIGunMulti.prototype, "rounds_fired", {
    configurable: true,
    enumerable: false,
    get: function(): number {
        let total = 0;
        const barrels = this.barrels;
        if (barrels == null) {
            return 0;
        }
        for (const barrel of barrels) {
            total += barrel.ai.rounds_fired;
        }
        return total;
    },
    set: function(_value: number): void {
        // AIGun.__init__ assigns 0. the live total is the sum of the barrels.
    },
});

Object.defineProperty(AIGunMulti.prototype, "rounds_hit", {
    configurable: true,
    enumerable: false,
    get: function(): number {
        let total = 0;
        const barrels = this.barrels;
        if (barrels == null) {
            return 0;
        }
        for (const barrel of barrels) {
            total += barrel.ai.rounds_hit;
        }
        return total;
    },
    set: function(_value: number): void {
    },
});
