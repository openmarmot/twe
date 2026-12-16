"""Behavior fixtures for World.

Runs the Python world against ported object definitions and writes
test/fixtures/chunk_5a.json. test/chunk_5a.test.ts repeats the same
seed, spawns, and calls.

threading.Thread is replaced with a thread that runs its target to
completion inside start(). The TypeScript port does the same, because
the threads share one random stream and a real interleaving would not
be reproducible. Join still waits, and a target exception is swallowed.
"""

import json
import os
import random
import sys
import threading
import traceback
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "code"))
os.chdir(ROOT / "code")

import engine.math_2d as math_2d
import engine.name_gen as name_gen
import engine.world_builder as world_builder
from ai.ai_human_vehicle_crew_action import VehicleCrewAction
from ai.ai_squad import AISquad
from engine.world import World
from engine.world import explosion_power
from engine.world_area import WorldArea


class SyncThread(object):
    def __init__(self, target=None, args=(), kwargs=None):
        self.target = target
        self.args = args
        self.kwargs = kwargs or {}
        self._started = False

    def start(self):
        if self._started:
            raise RuntimeError("threads can only be started once")
        self._started = True
        try:
            self.target(*self.args, **self.kwargs)
        except Exception:
            traceback.print_exc()

    def join(self):
        if not self._started:
            raise RuntimeError("cannot join thread before it is started")


threading.Thread = SyncThread

SCENARIO_SEED = 51501
NAME_SEED = 77001


def reset_names():
    random.seed(NAME_SEED)
    del name_gen.german_draw[:]
    del name_gen.soviet_draw[:]
    del name_gen.polish_draw[:]
    name_gen.refill(name_gen.german_draw, name_gen.german_names)
    name_gen.refill(name_gen.soviet_draw, name_gen.soviet_names)
    name_gen.refill(name_gen.polish_draw, name_gen.polish_names)


def num(value):
    if isinstance(value, bool) or value is None:
        return value
    if isinstance(value, (int, float)):
        return value
    return value


def tag(obj):
    if obj is None:
        return None
    coords = obj.world_coords
    row = {
        "id": obj.world_builder_identity,
        "name": obj.name,
        "x": coords[0],
        "y": coords[1],
        "rot": obj.rotation_angle,
        "in_world": bool(obj.in_world),
        "player": bool(obj.is_player),
        "reset_image": bool(obj.reset_image),
        "spawn_time": obj.spawn_time,
    }
    if obj.is_human:
        row["kind"] = "human"
        row["blood"] = obj.ai.blood_pressure
        row["prone"] = bool(obj.ai.prone)
        row["fatigue"] = obj.ai.fatigue
        row["task"] = obj.ai.memory.get("current_task")
        row["morale"] = obj.ai.morale
        row["squad"] = None if obj.ai.squad is None else obj.ai.squad.faction
    elif obj.is_vehicle:
        row["kind"] = "vehicle"
        row["speed"] = obj.ai.current_speed
        row["throttle"] = obj.ai.throttle
        row["brake"] = obj.ai.brake_power
        row["steer"] = obj.ai.wheel_steering
        row["accel"] = obj.ai.acceleration
        row["heading"] = [obj.heading[0], obj.heading[1]]
    elif obj.is_projectile:
        row["kind"] = "projectile"
        row["flight"] = obj.ai.flightTime
        row["ptype"] = obj.ai.projectile_type
        row["heading"] = [obj.heading[0], obj.heading[1]]
    else:
        row["kind"] = "other"
    return row


def tags(objects):
    return [tag(obj) for obj in objects]


def grid_snap(world):
    squares = []
    for square in world.grid_manager.index_map.values():
        squares.append({
            "i": square.i,
            "j": square.j,
            "wo": tags(square.wo_objects),
            "update": [obj.name for obj in square.wo_objects_update],
            "human": [obj.name for obj in square.wo_objects_human],
            "vehicle": [obj.name for obj in square.wo_objects_vehicle],
            "collision": [obj.name for obj in square.wo_objects_projectile_collision],
        })
    return squares


def world_snap(world):
    areas = []
    for area in world.world_areas:
        areas.append({
            "name": area.name,
            "faction": area.faction,
            "coords": [area.world_coords[0], area.world_coords[1]],
            "g": area.german_count,
            "s": area.soviet_count,
            "a": area.american_count,
            "c": area.civilian_count,
            "locations": len(area.locations),
            "first": None if len(area.locations) == 0 else [area.locations[0][0], area.locations[0][1]],
            "last": None if len(area.locations) == 0 else [area.locations[-1][0], area.locations[-1][1]],
            "contested": bool(area.is_contested),
        })
    spawns = {}
    for name, ai in world.tactical_ai.items():
        spawns[name] = {
            "spawn": [ai.spawn_location[0], ai.spawn_location[1]],
            "humans": len(ai.allied_humans),
            "hostiles": len(ai.hostile_humans),
            "vehicles": len(ai.allied_crewed_vehicles),
            "squads": len(ai.squads),
        }
    player = None
    if world.player is not None:
        player = world.player.name
    return {
        "seconds": world.world_seconds,
        "dt": world.time_passed_seconds,
        "fps": world.fps,
        "paused": world.is_paused,
        "scale": world.scale,
        "scale_limit": [world.scale_limit[0], world.scale_limit[1]],
        "map_enabled": world.map_enabled,
        "hit_markers": world.hit_markers,
        "display_weapon_range": world.display_weapon_range,
        "debug": world.debug_mode,
        "vehicle_text_on": world.display_vehicle_text,
        "exited": world.exited_object_count,
        "map_check_interval": world.map_check_interval,
        "last_map_check": world.last_map_check,
        "text_clear": world.time_since_last_text_clear,
        "helmet_bounces": world.helmet_bounces,
        "body_armor_bounces": world.body_armor_bounces,
        "medic_heals": world.medic_heals,
        "mechanic_fixes": world.mechanic_fixes,
        "weapon_use": dict(world.weapon_use),
        "friendly_fire": world.friendly_fire,
        "friendly_fire_squad": world.friendly_fire_squad,
        "friendly_fire_vehicle": world.friendly_fire_vehicle,
        "player": player,
        "player_faction": world.player_spawn_faction,
        "menu": world.world_menu.active_menu,
        "menu_state": world.world_menu.menu_state,
        "text": list(world.text_queue),
        "debug_text": list(world.debug_text_queue),
        "vehicle_text": list(world.vehicle_text_queue),
        "add": tags(world.add_queue),
        "remove": tags(world.remove_queue),
        "exit": tags(world.exit_queue),
        "areas": areas,
        "spawns": spawns,
        "grid": grid_snap(world),
        "objects": len(world.grid_manager.get_all_objects()),
        "updating": len(world.grid_manager.get_all_wo_update()),
    }


def explosion_cases():
    cases = []
    samples = [
        (0, 10, None, 0),
        (10, 10, None, 0),
        (11, 10, None, 0),
        (0, 0, None, 0),
        (5, 10, None, 0),
        (2, 10, 4, 25),
        (4, 10, 4, 25),
        (7, 10, 4, 25),
        (1, 10, 0, 25),
        (1, 10, 12, 25),
        (3, 8, 3, 0),
        (-1, 10, 4, 10),
    ]
    for distance, radius, lethal, edge in samples:
        cases.append({
            "distance": distance,
            "radius": radius,
            "lethal": lethal,
            "edge": edge,
            "power": explosion_power(distance, radius, lethal, edge),
        })
    return cases


def make_squad(world, faction, members):
    squad = AISquad(world)
    squad.faction = faction
    squad.faction_tactical = world.tactical_ai[faction]
    for member in members:
        squad.add_to_squad(member)
    if len(members) > 0:
        squad.squad_leader = members[0]
    world.tactical_ai[faction].squads.append(squad)
    return squad


def names_of(result):
    if result is None:
        return None
    if isinstance(result, list):
        return [obj.name for obj in result]
    return result.name


def main():
    out = {
        "methods": [
            "explosion_power",
            "__init__",
            "start",
            "set_spawn_positions",
            "spawn_player",
            "add_object",
            "process_add_remove_queue",
            "check_collision_return_object",
            "check_object_exists",
            "get_closest_object",
            "get_closest_vehicle",
            "get_objects_within_range",
            "generate_ignore_list",
            "update",
            "create_explosion",
            "create_fire",
            "handle_keydown",
            "handle_key_press",
            "activate_context_menu",
            "zoom_out",
            "zoom_in",
            "reset_all",
            "update_debug_info",
            "update_vehicle_text",
            "toggle_map",
            "toggle_hit_markers",
            "spawn_hit_markers",
            "remove_hit_markers",
            "check_map_bounds",
            "process_exit_queue",
            "remove_object",
            "kill_all_nonplayer_humans",
        ],
    }
    out["explosion_power"] = explosion_cases()

    reset_names()
    random.seed(SCENARIO_SEED)
    world = World()
    world.player_spawn_faction = "german"

    cross = WorldArea(world)
    cross.name = "crossroads"
    cross.world_coords = [2000, 0]
    cross.faction = "german"
    cross.size = 2000
    orchard = WorldArea(world)
    orchard.name = "orchard"
    orchard.world_coords = [-1500, 800]
    orchard.faction = "soviet"
    orchard.size = 2000
    world.world_areas.append(cross)
    world.world_areas.append(orchard)

    started = world.spawn_player()
    # start() calls spawn_player again after the areas are computed
    world.start()
    out["spawn_player_before_squads"] = started
    out["after_start"] = world_snap(world)

    german_a = world_builder.spawn_object(world, [100, 100], "german_kar98k", False)
    german_b = world_builder.spawn_object(world, [180, 140], "german_kar98k", False)
    soviet_a = world_builder.spawn_object(world, [400, 120], "soviet_mosin_nagant", False)
    soviet_b = world_builder.spawn_object(world, [470, 180], "soviet_mosin_nagant", False)
    civilian = world_builder.spawn_object(world, [250, 320], "civilian_man", False)
    bike = world_builder.spawn_object(world, [700, 220], "red_bicycle", False)
    shot = world_builder.spawn_object(world, [330, 120], "projectile", False)
    flyer = world_builder.spawn_object(world, [40, 40], "projectile", False)

    for obj in (german_a, german_b, soviet_a, soviet_b, civilian, bike, shot, flyer):
        obj.wo_start()

    # collision checks run before the objects are in the grid, on the queues
    shot.ai.projectile_type = "9mm_124"
    shot.ai.speed = 900
    shot.ai.maxTime = 8
    shot.ai.starting_coords = [330, 120]
    shot.ai.weapon = german_b.ai.primary_weapon
    shot.ai.shooter = german_b
    shot.world_coords = [400, 120]
    out["collision_overlap"] = names_of(
        world.check_collision_return_object(shot, [], [soviet_a, bike], False)
    )
    out["collision_ignored"] = names_of(
        world.check_collision_return_object(shot, [soviet_a], [soviet_a, bike], False)
    )
    soviet_a.ai.prone = True
    prone_hits = []
    for _ in range(6):
        prone_hits.append(names_of(
            world.check_collision_return_object(shot, [], [soviet_a], True)
        ))
    out["collision_prone"] = prone_hits
    soviet_a.ai.prone = False

    role = bike.ai.vehicle_crew[0]
    role.role_occupied = True
    role.human = soviet_b
    soviet_b.ai.memory["current_task"] = "task_vehicle_crew"
    soviet_b.ai.memory["task_vehicle_crew"] = {"vehicle_role": role}
    out["collision_crew"] = names_of(
        world.check_collision_return_object(shot, [], [soviet_b], False)
    )
    role.role_occupied = False
    role.human = None
    soviet_b.ai.memory["current_task"] = "none"
    del soviet_b.ai.memory["task_vehicle_crew"]

    shot.world_coords = [330, 120]
    shot.heading = math_2d.get_heading_vector(shot.world_coords, soviet_a.world_coords)
    shot.rotation_angle = math_2d.get_rotation(shot.world_coords, soviet_a.world_coords)
    flyer.ai.projectile_type = "9mm_124"
    flyer.ai.speed = 250
    flyer.ai.maxTime = 8
    flyer.ai.starting_coords = [40, 40]
    flyer.heading = [0, -1]
    flyer.rotation_angle = 0

    bike.ai.throttle = 1
    bike.ai.throttle_zero = False
    bike.ai.wheel_steering = 0.6

    german_squad = make_squad(world, "german", [german_a, german_b])
    soviet_squad = make_squad(world, "soviet", [soviet_a, soviet_b])
    civilian_squad = make_squad(world, "civilian", [civilian])

    out["spawn_player"] = world.spawn_player()
    # The player keeps task_player_control. The other soldiers think, walk,
    # or idle. Squad leadership stays on someone whose task does not re-enter
    # the squad-leader planner (that planner diverges from the Python AI
    # port once both sides have live targets).
    german_squad.squad_leader = world.player
    walker = german_b if world.player is german_a else german_a
    walker.ai.switch_task_move_to_location([520, 140], None)
    soviet_b.ai.switch_task_move_to_location([620, 40], None)
    soviet_squad.squad_leader = soviet_b
    civilian_squad.squad_leader = civilian
    for human in (german_a, german_b, soviet_a, soviet_b, civilian):
        human.ai.last_target_eval_time = 0
        human.ai.target_eval_rate = 100000
        human.ai.human_targets = []
        human.ai.vehicle_targets = []
    out["exists_before_add"] = world.check_object_exists(german_a)
    world.process_add_remove_queue()
    out["exists_after_add"] = world.check_object_exists(german_a)

    loose = world_builder.spawn_object(world, [10, 10], "wood_log", False)
    out["exists_no_grid"] = world.check_object_exists(loose)
    world.add_queue.append(loose)
    out["exists_in_add_queue"] = world.check_object_exists(loose)
    world.add_queue = []

    out["closest_object"] = names_of(
        world.get_closest_object([160, 120], [german_a, german_b, soviet_a], 500)
    )
    out["within_range"] = names_of(
        world.get_objects_within_range([160, 120], [german_a, german_b, soviet_a, civilian], 80)
    )
    out["closest_vehicle"] = names_of(world.get_closest_vehicle(german_b, 2000))
    out["closest_vehicle_short"] = names_of(world.get_closest_vehicle(german_b, 50))

    out["ignore_none"] = [obj.name if obj is not None else None for obj in world.generate_ignore_list(None)]
    out["ignore_default"] = [obj.name for obj in world.generate_ignore_list(german_b)]
    world.friendly_fire = True
    out["ignore_squad_only"] = [obj.name for obj in world.generate_ignore_list(german_b)]
    world.friendly_fire_squad = True
    world.friendly_fire_vehicle = True
    out["ignore_none_friends"] = [obj.name for obj in world.generate_ignore_list(german_b)]
    world.friendly_fire = False
    world.friendly_fire_squad = False
    world.friendly_fire_vehicle = False
    out["ignore_not_human"] = world.generate_ignore_list(bike)
    # the log path returns the list; names of whatever was collected
    out["ignore_not_human"] = [obj.name for obj in out["ignore_not_human"]]

    out["after_spawn"] = world_snap(world)

    frames = []
    for i in range(25):
        world.update(0.05, 60)
        if (i + 1) % 5 == 0:
            frames.append(world_snap(world))
    out["frames"] = frames

    world.create_explosion([250, 320], 80, 0, civilian, None, 0.4, 0.8, None, 20, 30)
    world.create_fire([400, 120], 2, 30, 0.3, 0.5)
    world.process_add_remove_queue()
    for _ in range(3):
        world.update(0.05, 55)
    out["after_blast"] = world_snap(world)

    world.text_queue = ["alpha", "bravo", "charlie", "delta", "echo", "foxtrot"]
    world.time_since_last_text_clear = 4.1
    world.weapon_use["kar98k"] = 2
    world.weapon_use["mosin_nagant"] = 1
    world.medic_heals = 3
    world.mechanic_fixes = 1
    world.debug_mode = True
    world.update(0.05, 48)
    out["after_debug"] = world_snap(world)
    world.debug_mode = False

    world.time_passed_seconds = 0.05
    keys = []
    for key in ("w", "w", "a", "f", "p", "g", "t", "r"):
        if key in ("w", "a", "f"):
            world.handle_key_press(key, [400, 300])
        else:
            world.handle_keydown(key, [400, 300])
        keys.append({
            "key": key,
            "x": world.player.world_coords[0],
            "y": world.player.world_coords[1],
            "rot": world.player.rotation_angle,
            "prone": bool(world.player.ai.prone),
            "fatigue": world.player.ai.fatigue,
            "task": world.player.ai.memory.get("current_task"),
            "menu": world.world_menu.active_menu,
            "range": world.display_weapon_range,
            "scale": world.scale,
        })
    world.handle_keydown("space", None)
    world.handle_keydown("[", None)
    world.handle_keydown("]", None)
    world.handle_keydown("tab", None)
    keys.append({
        "key": "menu-zoom",
        "x": world.player.world_coords[0],
        "y": world.player.world_coords[1],
        "rot": world.player.rotation_angle,
        "prone": bool(world.player.ai.prone),
        "fatigue": world.player.ai.fatigue,
        "task": world.player.ai.memory.get("current_task"),
        "menu": world.world_menu.active_menu,
        "menu_state": world.world_menu.menu_state,
        "range": world.display_weapon_range,
        "scale": world.scale,
        "map": world.map_enabled,
    })
    out["keys"] = keys

    world.scale = 0.011
    world.zoom_out()
    snapped = world.scale
    world.zoom_in()
    out["zoom_snap"] = {"out": snapped, "back": world.scale}

    # vehicle HUD. seat the player, read the text, then put them back on foot
    role = bike.ai.vehicle_crew[0]
    role.role_occupied = True
    role.human = world.player
    saved_task = world.player.ai.memory.get("current_task")
    world.player.ai.memory["task_vehicle_crew"] = {
        "vehicle_role": role,
        "current_action": VehicleCrewAction.DRIVING,
    }
    world.player.ai.memory["current_task"] = "task_vehicle_crew"
    world.display_vehicle_text = True
    world.update_vehicle_text()
    out["vehicle_text_driver"] = list(world.vehicle_text_queue)

    turret = world_builder.spawn_object(world, bike.world_coords, "pak40_turret", False)
    role.is_driver = False
    role.is_gunner = True
    role.turret = turret
    bike.ai.turrets.append(turret)
    turret.ai.vehicle = bike
    world.update_vehicle_text()
    out["vehicle_text_gunner"] = list(world.vehicle_text_queue)
    role.is_driver = True
    role.is_gunner = False
    role.turret = None
    role.role_occupied = False
    role.human = None
    world.player.ai.memory["current_task"] = saved_task
    if "task_vehicle_crew" in world.player.ai.memory:
        del world.player.ai.memory["task_vehicle_crew"]
    world.display_vehicle_text = False
    world.vehicle_text_queue = []

    world.toggle_map()
    out["map_on_queue"] = tags(world.add_queue)
    world.process_add_remove_queue()
    world.toggle_map()
    out["map_off_queue"] = [obj.name for obj in world.remove_queue]
    world.process_add_remove_queue()

    bike.ai.collision_log.append(type("Hit", (), {
        "penetrated": False,
        "rotation_offset": 15,
        "position_offset": [4, -2],
    })())
    world.toggle_hit_markers()
    world.process_add_remove_queue()
    world.toggle_hit_markers()
    out["hit_marker_queue"] = tags(world.add_queue)
    world.process_add_remove_queue()
    out["hit_markers_flag"] = world.hit_markers

    # wood_log is not a human or a vehicle, so the bounds scan ignores it.
    # The bicycle is. Moving it past the map exercises the vehicle exit path
    # (turrets and hit markers queued, then the vehicle itself).
    world_builder.spawn_object(world, [90000, 90000], "wood_log", True)
    world.process_add_remove_queue()
    bike.world_coords = [world.map_size + 50, 10]
    world.check_map_bounds()
    out["exit_names"] = [obj.name for obj in world.exit_queue]
    world.process_exit_queue()
    out["after_exit"] = {
        "exited": world.exited_object_count,
        "remove": [obj.name for obj in world.remove_queue],
        "exit": len(world.exit_queue),
    }
    world.process_add_remove_queue()

    seconds_before = world.world_seconds
    world.is_paused = True
    world.update(0.2, 10)
    out["paused"] = {
        "seconds": world.world_seconds,
        "before": seconds_before,
        "dt": world.time_passed_seconds,
        "fps": world.fps,
    }
    world.is_paused = False

    world.kill_all_nonplayer_humans()
    world.update(0.05, 60)
    out["after_npc_death"] = world_snap(world)
    if world.player is not None and world.player.ai.blood_pressure > 0:
        world.player.ai.blood_pressure = 0
        world.update(0.05, 60)
    out["after_player_death"] = world_snap(world)

    folder = ROOT / "test" / "fixtures"
    folder.mkdir(parents=True, exist_ok=True)
    path = folder / "chunk_5a.json"
    with path.open("w", encoding="utf-8") as handle:
        json.dump(out, handle)
    print("wrote", path)


if __name__ == "__main__":
    main()
