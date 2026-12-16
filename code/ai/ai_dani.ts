/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes : dani the cat ai - upgraded with cat behaviors
 */

import { copy } from "../ts_compat/copy.js";
import * as random from "../ts_compat/random.js";
import { py_in, py_mapping_get, py_mapping_pop } from "../ts_compat/py_runtime.js";

import * as math_2d from "../engine/math_2d.js";

export class AIDani {
    owner: any;
    task_map: Record<string, () => void>;
    memory: Record<string, any>;
    speed: number;
    last_speak: string;
    max_distance_to_interact_with_object: number;
    last_meow_time: number;
    pounce_target: any;

    constructor(owner: any) {
        this.owner = owner;

        this.task_map = {
            "task_move_to_location": () => this.update_task_move_to_location(),
            "task_think": () => this.update_task_think(),
            "task_pounce": () => this.update_task_pounce(),
            "task_sleep": () => this.update_task_sleep(),
        };

        this.memory = {};
        this.memory["current_task"] = "task_think";

        this.speed = 40;

        // used to prevent repeats
        this.last_speak = "";
        this.max_distance_to_interact_with_object = 10;
        this.last_meow_time = 0;
        this.pounce_target = null;
    }

    //---------------------------------------------------------------------------
    speak(what: any): void {
        //  cat meows and sounds
        if (what !== this.last_speak) {
            this.last_speak = what;
            const distance = math_2d.get_distance(this.owner.world_coords, this.owner.world.player.world_coords);
            if (distance < 500) {
                const cat_sounds = ["meow", "mrrp", "prrr", "hiss", "mew", "purrrr", "miao"];
                const s = "[Dani] " + random.choice(cat_sounds) + "! (" + what + ")";
                this.owner.world.text_queue.splice(0, 0, s);
            }
        }
    }

    //---------------------------------------------------------------------------
    switch_task_move_to_location(destination: any, moving_object: any): void {
        // switch task
        const task_name = "task_move_to_location";
        const task_details = {
            "destination": copy(destination),
            "moving_object": moving_object,
            "last_think_time": 0,
            "think_interval": 0.3,
        };

        this.memory[task_name] = task_details;
        this.memory["current_task"] = task_name;

        this.owner.rotation_angle = math_2d.get_rotation(this.owner.world_coords, destination);
        this.owner.reset_image = true;
    }

    switch_task_pounce(target: any): void {
        const task_name = "task_pounce";
        this.memory[task_name] = {"target": target, "start_time": this.owner.world.world_seconds};
        this.memory["current_task"] = task_name;
        this.pounce_target = target;
    }

    switch_task_sleep(): void {
        const task_name = "task_sleep";
        this.memory[task_name] = {"start_time": this.owner.world.world_seconds, "duration": random.randint(8, 20)};
        this.memory["current_task"] = task_name;
        this.speed = 0;
    }

    //---------------------------------------------------------------------------
    switch_task_think(): void {
        // switch to task_think
        const task_name = "task_think";
        if (!py_in(this.memory, task_name)) {
            this.memory[task_name] = {};
        }
        this.memory["current_task"] = task_name;
        this.speed = 40;
    }

    //---------------------------------------------------------------------------
    update(): void {
        // update
        if (py_in(this.memory, this.memory["current_task"]) && py_in(this.task_map, this.memory["current_task"])) {
            this.task_map[this.memory["current_task"]]();
        } else {
            this.switch_task_think();
        }
    }

    //---------------------------------------------------------------------------
    update_task_move_to_location(): void {
        const last_think_time = this.memory["task_move_to_location"]["last_think_time"];
        const think_interval = this.memory["task_move_to_location"]["think_interval"];

        if (this.owner.world.world_seconds - last_think_time > think_interval) {
            this.memory["task_move_to_location"]["last_think_time"] = this.owner.world.world_seconds;

            if (this.memory["task_move_to_location"]["moving_object"] !== null) {
                this.memory["task_move_to_location"]["destination"] = copy(this.memory["task_move_to_location"]["moving_object"].world_coords);
                this.owner.rotation_angle = math_2d.get_rotation(this.owner.world_coords, this.memory["task_move_to_location"]["destination"]);
                this.owner.reset_image = true;
            }

            const distance = math_2d.get_distance(this.owner.world_coords, this.memory["task_move_to_location"]["destination"]);

            if (distance < this.max_distance_to_interact_with_object) {
                py_mapping_pop(this.memory, "task_move_to_location", null, true);
                this.switch_task_think();
                // playful meow on arrival
                if (random.randint(0, 3) === 0) {
                    this.speak("arrived dramatically");
                }
            }
        } else {
            this.owner.world_coords = math_2d.moveTowardsTarget(this.speed,
                this.owner.world_coords, this.memory["task_move_to_location"]["destination"],
                this.owner.world.time_passed_seconds);
        }
    }

    //---------------------------------------------------------------------------
    update_task_pounce(): void {
        if (this.pounce_target === null || !py_in(this.owner.world.grid_square.wo_objects, this.pounce_target)) {
            this.switch_task_think();
            return;
        }
        const dist = math_2d.get_distance(this.owner.world_coords, this.pounce_target.world_coords);
        if (dist < 25) {
            this.speak("pounced!");
            // knock over small things
            if ("is_consumable" in this.pounce_target && this.pounce_target.is_consumable) {
                this.pounce_target.world_coords[0] += random.randint(-30, 30);
                this.pounce_target.world_coords[1] += random.randint(-30, 30);
            }
            this.pounce_target = null;
            this.switch_task_think();
        } else {
            this.owner.world_coords = math_2d.moveTowardsTarget(this.speed,
                this.owner.world_coords, this.pounce_target.world_coords,
                this.owner.world.time_passed_seconds);
        }
    }

    //---------------------------------------------------------------------------
    update_task_sleep(): void {
        const task = py_mapping_get(this.memory, "task_sleep", {});
        if (this.owner.world.world_seconds - py_mapping_get(task, "start_time", 0) > py_mapping_get(task, "duration", 10)) {
            this.switch_task_think();
            this.speak("woke up from epic nap");
        } else {
            this.speed = 0;
        }
    }

    //---------------------------------------------------------------------------
    update_task_think(): void {
        let action = false;
        const now = this.owner.world.world_seconds;

        // stay near player
        const dist = math_2d.get_distance(this.owner.world_coords, this.owner.world.player.world_coords);
        if (dist > 450) {
            this.switch_task_move_to_location(this.owner.world.player.world_coords, this.owner.world.player);
            action = true;
        }

        // random meow
        if (action === false && now - this.last_meow_time > random.randint(12, 35)) {
            this.last_meow_time = now;
            this.speak("random cat thought");
            action = true;
        }

        // pounce on nearby small objects
        if (action === false && random.randint(0, 4) === 0) {
            for (const obj of this.owner.grid_square.wo_objects) {
                if (obj.is_consumable || py_in(["small_flash", "spark"], obj.name)) {
                    const d = math_2d.get_distance(this.owner.world_coords, obj.world_coords);
                    if (20 < d && d < 180) {
                        this.switch_task_pounce(obj);
                        action = true;
                        break;
                    }
                }
            }
        }

        // occasional nap
        if (action === false && random.randint(0, 12) === 0 && dist < 300) {
            this.switch_task_sleep();
            this.speak("time for nap");
            action = true;
        }

        if (action === false) {
            // zoomies or wander
            const coords = [this.owner.world_coords[0] + random.randint(-900, 900), this.owner.world_coords[1] + random.randint(-900, 900)];
            this.switch_task_move_to_location(coords, null);
        }
    }
}
