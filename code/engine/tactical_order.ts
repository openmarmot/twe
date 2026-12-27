/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes : describes a tactical role
 */

export class TacticalOrder {

    order_move_towed_object: boolean;
    order_defend_area: boolean;
    order_move_to_location: boolean;
    world_area: any;
    world_coords: any;
    target_object: any;
    was_contested: boolean;
    uncontested_hold_start: any;
    threat_direction: any;
    order_text: any;
    is_retreat: boolean;

    constructor() {

        // - order type : should be exactly one of these -
        // not in use yet
        this.order_move_towed_object = false;

        // ai will move to area and stay until world_area.is_contested==False
        this.order_defend_area = false;
        this.order_move_to_location = false;

        // additional details
        this.world_area = null;
        this.world_coords = null; // [0,0]
        this.target_object = null; // a world_object

        // defend order state tracking
        // True once the area has been contested at least once
        // defend order completes when was_contested=True AND is_contested=False,
        // or after an uncontested hold at the defend point
        this.was_contested = false;
        // world_seconds when an uncontested hold at the defend point began.
        // reset when the area becomes contested.
        this.uncontested_hold_start = null;

        // direction enemies are expected from (rotation angle in degrees)
        // used so defenders can face the right direction
        this.threat_direction = null;

        // short player-facing line, set when a field commander writes the order.
        // "defend east", "fall back to west". squad leaders leave this empty.
        this.order_text = null;

        // commander-ordered fallback: infantry and vehicles disengage instead of
        // re-locking onto nearby enemies or ducking into local cover
        this.is_retreat = false;
    }
}
