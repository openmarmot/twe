"""Parity fixtures for chunk 4C: squads, menus, and faction AI.

The Python here is the spec. test/chunk_4c.test.ts repeats the same
seeds, fakes, and key sequences.
"""

import json
import os
import random
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "code"))
os.chdir(ROOT / "code")

import engine.log as log
import engine.world_builder as world_builder
from ai.ai_faction_strategic import AIFactionStrategic
from ai.ai_faction_tactical import AIFactionTactical
from engine.game_menu import GameMenu
from engine.squad_builder import create_squads
from engine.strategic_menu import StrategicMenu
from engine.world_menu import World_Menu


def save_names():
    return [
        "alpha.sqlite",
        "mike.sqlite",
        "zulu.sqlite",
        "bravo.sqlite",
        "hotel.sqlite",
        "kilo.sqlite",
        "echo.sqlite",
        "india.sqlite",
        "lima.sqlite",
        "oscar.sqlite",
    ]


def use_saves(names):
    folder = Path("saves")
    backup = Path("saves_chunk4c_backup")
    if backup.exists():
        shutil.rmtree(backup)
    if folder.exists():
        folder.rename(backup)
    folder.mkdir()
    for name in names:
        (folder / name).write_text("x")
    return backup


def restore_saves(backup):
    folder = Path("saves")
    if folder.exists():
        shutil.rmtree(folder)
    if backup is not None and backup.exists():
        backup.rename(folder)


class Graphics(object):
    def __init__(self, screen_size):
        self.mode = 0
        self.quit = False
        self.screen_size = screen_size
        self.calls = []
        self.strategic_map = self

    def start_new_campaign(self):
        self.calls.append(["new"])

    def load_campaign_from_save(self, path):
        self.calls.append(["load_save", path])

    def load_scenario(self, faction, scenario):
        self.calls.append(["scenario", faction, scenario.get("name")])

    def load_custom_scenario(self, faction, year, german, soviet):
        self.calls.append(["custom", faction, year, list(german), list(soviet)])

    def load_quick_battle_forces(self, faction, forces):
        self.calls.append([
            "quick",
            faction,
            forces.get("year"),
            forces.get("defending_faction"),
            list(forces.get("map_areas") or []),
            list(forces.get("squads") or []),
            list(forces.get("reinforcement_squads") or []),
        ])

    def briefing_layout(self, banner, footer):
        self.calls.append(["layout", banner["title"], list(footer)])
        return {"page_size": 4}


def menu_snap(menu, graphics):
    return {
        "active_menu": menu.active_menu,
        "menu_state": menu.menu_state,
        "text": list(menu.text_queue),
        "columns": menu.quick_columns,
        "faction": menu.player_spawn_faction,
        "quit": graphics.quit,
        "mode": graphics.mode,
        "calls": graphics.calls,
    }


def feed(menu, keys):
    frames = []
    for key in keys:
        menu.handle_input(key)
        frames.append(menu_snap(menu, menu.graphics_engine))
    return frames


class StratMap(object):
    def __init__(self, squares):
        self.map_squares = squares
        self.calls = []

    def advance_turn(self):
        self.calls.append("advance")

    def auto_resolve_battles(self):
        self.calls.append("resolve")

    def save_and_exit_game(self):
        self.calls.append("save")

    def load_world(self, square, faction):
        self.calls.append(["load", square.name, faction])


def square(name, control, g, s, a, c, rail=False, airport=False, town=False, hostile=0):
    class Sq(object):
        pass
    sq = Sq()
    sq.name = name
    sq.map_control = control
    sq.german_count = g
    sq.soviet_count = s
    sq.american_count = a
    sq.civilian_count = c
    sq.rail_yard = rail
    sq.airport = airport
    sq.town = town
    sq.hostile_count = hostile
    sq.north = None
    sq.south = None
    sq.east = None
    sq.west = None
    sq.map_objects = []
    return sq


def strat_snap(menu):
    return {
        "active_menu": menu.active_menu,
        "menu_state": menu.menu_state,
        "text": list(menu.text_queue),
        "idle": menu.time_since_input,
        "calls": list(menu.strategic_map.calls),
    }


class Obj(object):
    def __init__(self, ident, human=True, vehicle=False, coords=None, commander=False):
        self.world_builder_identity = ident
        self.is_human = human
        self.is_vehicle = vehicle
        self.name = ident
        self.world_coords = [0, 0] if coords is None else list(coords)
        self.rotation_angle = 0
        self.reset_image = False
        self.is_player = False
        if human:
            self.ai = HumanAI(commander)
        else:
            self.ai = VehicleAI()


class HumanAI(object):
    def __init__(self, commander):
        self.is_field_commander = commander
        self.squad = None
        self.memory = {}
        self.large_pickup = None
        self.calls = []

    def switch_task_squad_leader(self, order):
        area = None
        if order.world_area is not None:
            area = order.world_area.name
        coords = None
        if order.world_coords is not None:
            coords = [order.world_coords[0], order.world_coords[1]]
        self.calls.append({
            "kind": "defend",
            "area": area,
            "coords": coords,
            "threat": order.threat_direction,
        })
        self.memory["task_squad_leader"] = {"orders": [order]}

    def switch_task_command(self):
        self.calls.append({"kind": "command"})

    def switch_task_enter_vehicle(self, vehicle, vehicle_order):
        coords = None
        if vehicle_order is not None and vehicle_order.world_coords is not None:
            coords = [vehicle_order.world_coords[0], vehicle_order.world_coords[1]]
        self.calls.append({
            "kind": "enter",
            "vehicle": vehicle.world_builder_identity,
            "coords": coords,
        })


class VehicleAI(object):
    def __init__(self):
        self.is_towed_gun = False
        self.turrets = []
        self.vehicle_crew = []
        self.radio = None
        self.calls = []


class Grid(object):
    def __init__(self, objects):
        self.objects = objects

    def get_objects_from_all_grid_squares(self, get_humans, get_vehicles):
        out = []
        for obj in self.objects:
            if get_humans and obj.is_human:
                out.append(obj)
            if get_vehicles and obj.is_vehicle:
                out.append(obj)
        return out


class Area(object):
    def __init__(self, name, faction, coords):
        self.name = name
        self.faction = faction
        self.coords = list(coords)
        self.german_count = 0
        self.soviet_count = 0
        self.american_count = 0

    def get_location(self):
        return list(self.coords)


class TacticalWorld(object):
    def __init__(self, objects, areas):
        self.grid_manager = Grid(objects)
        self.world_areas = areas
        self.world_seconds = 10
        self.time_passed_seconds = 5
        self.tactical_ai = {"german": type("S", (), {"spawn_location": [-2000, -50]})()}
        self.player = None
        self.text_queue = []


def obj_snap(obj):
    return {
        "id": obj.world_builder_identity,
        "coords": [obj.world_coords[0], obj.world_coords[1]],
        "rotation": obj.rotation_angle,
        "reset": obj.reset_image,
        "calls": list(obj.ai.calls),
    }


def squad_snap(squad):
    leader = None
    if squad.squad_leader is not None:
        leader = squad.squad_leader.world_builder_identity
    return {
        "name": squad.name,
        "reinforcement": squad.is_reinforcement,
        "leader": leader,
        "members": [obj_snap(m) for m in squad.members],
        "vehicles": [obj_snap(v) for v in squad.vehicles],
    }


def tactical_state(ai):
    return {
        "think_rate": ai.think_rate,
        "time_since_update": ai.time_since_update,
        "fire_missions": ai.initial_fire_missions,
        "squads": [squad_snap(s) for s in ai.squads],
        "allied": [h.world_builder_identity for h in ai.allied_humans],
        "hostile": [h.world_builder_identity for h in ai.hostile_humans],
        "crewed": [v.world_builder_identity for v in ai.allied_crewed_vehicles],
        "radio_rotation": ai.radio.rotation_angle,
        "radio_frequency": ai.radio.ai.current_frequency,
        "radio_power": ai.radio.ai.power_on,
    }


def build_tactical_objects():
    members = [m.strip() for m in world_builder.squad_data["Soviet 1943 Rifle"]["members"].split(",")]
    objects = []
    for ident in members:
        objects.append(Obj(ident, True, False))
    objects.append(Obj("soviet_field_commander", True, False, commander=True))
    objects.append(Obj("soviet_t34_85", False, True))
    medic = Obj("soviet_medic", True, False, coords=[1, 0])
    objects.append(medic)
    return objects


def main():
    out = {}

    random.seed(41)
    idents = []
    for index, name in enumerate(world_builder.squad_data.keys()):
        if index >= 4:
            break
        idents.extend([m.strip() for m in world_builder.squad_data[name]["members"].split(",")])
    idents.extend(["civilian_man"] * 10)
    idents.extend(["not_a_real_soldier"] * 3)
    random.shuffle(idents)
    grouped = create_squads([Obj(ident) for ident in idents])
    map_main = []
    for obj in world_builder.get_squad_map_objects("German 1944 Rifle"):
        map_main.append([obj.world_builder_identity, obj.name, obj.world_coords, obj.rotation, obj.inventory])
    map_rein = []
    for obj in world_builder.get_squad_map_objects("Soviet Medic", world_builder.REINFORCEMENT_MAP_COORDS):
        map_rein.append([obj.world_builder_identity, obj.world_coords])
    log.data_log[:] = []
    missing = world_builder.get_squad_map_objects("not a squad")
    out["squads"] = {
        "input": idents,
        "groups": [[obj.world_builder_identity for obj in squad] for squad in grouped],
        "map_main": map_main,
        "map_rein": map_rein,
        "missing_count": len(missing),
        "missing_log": [row["data"] for row in log.data_log if "not recognized" in row["data"]],
    }

    names = world_builder.custom_scenario_squad_choices("german", 1944)
    counted = world_builder.squad_counts_from_names([
        "German 1944 Rifle", "German Medic", "German 1944 Rifle", "nope",
    ])
    out["helpers"] = {
        "rifle_cost": world_builder.squad_unit_cost("German 1944 Rifle"),
        "unknown_cost": world_builder.squad_unit_cost("no such squad"),
        "budget_1944": list(world_builder.custom_scenario_budget_range(2500, 1944)),
        "budget_bad": list(world_builder.custom_scenario_budget_range("nope", 1944)),
        "choices_1944": names,
        "choices_bad_year": world_builder.custom_scenario_squad_choices("soviet", "nope"),
        "counts_order": counted[0],
        "counts": counted[1],
        "force_cost": world_builder.squad_force_cost(counted[0], counted[1]),
        "expanded": world_builder.expand_squad_counts(["German Medic", "missing squad"], {"German Medic": 2, "missing squad": 1}),
        "faction_known": world_builder.squad_summary_faction("German 1944 Rifle"),
        "faction_prefix": world_builder.squad_summary_faction("Soviet Mystery"),
        "type_name": world_builder.squad_summary_type("German 1944 Rifle"),
        "grouped": world_builder.group_squad_counts(world_builder.count_squad_names([
            "German 1944 Rifle", "German Medic", "Soviet 1944 Rifle", "German 1944 Rifle",
        ])),
        "scenario_names": [row["name"] for row in world_builder.scenario_data],
    }

    random.seed(11)
    out["rolls"] = {
        "option1": world_builder.roll_quick_battle_forces(1),
        "option4": world_builder.roll_quick_battle_forces("4"),
    }
    random.seed(12)
    out["rolls"]["custom"] = world_builder.generate_custom_scenario_forces(500, 1945)

    random.seed(101)
    wide = Graphics([1280, 720])
    wide_menu = GameMenu(wide)
    out["game_menu"] = {
        "start_text": list(wide_menu.text_queue),
        "wide": feed(wide_menu, ["3", "2", "1", "right", "r", "space"]),
    }
    random.seed(202)
    narrow = Graphics([800, 600])
    narrow_menu = GameMenu(narrow)
    out["game_menu"]["narrow"] = feed(narrow_menu, ["3", "4", "1", "]", "down", "space"])

    scenario = Graphics([1280, 720])
    scenario_menu = GameMenu(scenario)
    out["game_menu"]["scenario"] = feed(scenario_menu, ["4", "4", "5", "1"])

    random.seed(303)
    custom = Graphics([1280, 720])
    custom_menu = GameMenu(custom)
    out["game_menu"]["custom"] = feed(custom_menu, ["5", "2", "3", "+", "6", "]", "+", "9", "down", "+", "0", "0", "r", "1", "0", "3"])

    backup = use_saves([])
    try:
        empty = Graphics(None)
        empty_menu = GameMenu(empty)
        empty_frames = feed(empty_menu, ["2"])
    finally:
        restore_saves(backup)
    backup = use_saves(save_names())
    try:
        loaded = Graphics([100, 100])
        loaded_menu = GameMenu(loaded)
        load_frames = feed(loaded_menu, ["2", "1", "+", "1"])
    finally:
        restore_saves(backup)
    out["game_menu"]["saves_empty"] = empty_frames
    out["game_menu"]["saves"] = load_frames

    home = square("home", "german", 3, 0, 0, 1, rail=True, hostile=0)
    north = square("north", "contested", 2, 2, 0, 0, town=True, hostile=2)
    east = square("east", "soviet", 0, 4, 0, 0, rail=True)
    south = square("south", "neutral", 0, 0, 0, 2, airport=True)
    home.north = north
    home.east = east
    home.south = south
    north.south = home
    east.west = home
    south.north = home
    smap = StratMap([home, north, east, south])
    smenu = StrategicMenu(smap)
    frames = [strat_snap(smenu)]
    for key in ["2", "1"]:
        smenu.handle_input(key)
        frames.append(strat_snap(smenu))
    smenu.activate_menu(east)
    frames.append(strat_snap(smenu))
    smenu.handle_input("1")
    frames.append(strat_snap(smenu))
    smenu.handle_input("2")
    frames.append(strat_snap(smenu))
    smenu.update(30)
    frames.append(strat_snap(smenu))
    # contested map so the start menu offers auto resolve
    north.map_control = "contested"
    for sq in smap.map_squares:
        if sq.map_control == "contested":
            pass
    resolve_map = StratMap([north])
    resolve = StrategicMenu(resolve_map)
    resolve.handle_input("2")
    out["strategic_menu"] = {
        "clear": frames,
        "resolve_text": list(resolve.text_queue),
        "resolve_calls": list(resolve_map.calls),
    }

    # neighbor scores. the outnumbered branch subtracts -1.
    ai = AIFactionStrategic(smap, "german")
    probe = square("probe", "german", 6, 0, 0, 0)
    empty_res = square("empty", "neutral", 0, 0, 0, 0, town=True)
    empty_res.east = None
    held = square("held", "german", 0, 0, 0, 0, rail=True)
    held.german_count = 2
    enemy = square("enemy", "soviet", 0, 3, 0, 0, airport=True)
    enemy.soviet_count = 3
    many = square("many", "soviet", 0, 20, 1, 0, town=True)
    plain = square("plain", "neutral", 0, 2, 0, 0)
    probe.east = empty_res
    scores = {
        "none": list(ai.evaluate_neighbor(probe, None)),
        "empty_resource_east": list(ai.evaluate_neighbor(probe, empty_res)),
        "held_resource": list(ai.evaluate_neighbor(probe, held)),
        "enemy_resource": list(ai.evaluate_neighbor(probe, enemy)),
        "too_many": list(ai.evaluate_neighbor(probe, many)),
        "plain": list(ai.evaluate_neighbor(probe, plain)),
    }
    soviet = AIFactionStrategic(smap, "soviet")
    probe.west = plain
    scores["soviet_west"] = list(soviet.evaluate_neighbor(probe, plain))

    random.seed(11)
    west = square("west", "german", 4, 0, 0, 0, rail=True)
    north2 = square("ridge", "german", 3, 1, 0, 0, town=True, hostile=1)
    east2 = square("fields", "soviet", 0, 5, 0, 0)
    west.east = east2
    west.north = north2
    north2.south = west
    north2.east = east2
    east2.west = west
    for ident in ["german_kar98k", "german_kar98k", "german_fuel_can", "civilian_man"]:
        token = type("M", (), {})()
        token.world_builder_identity = ident
        west.map_objects.append(token)
    campaign = type("C", (), {})()
    campaign.map_squares = [west, north2, east2]
    faction = AIFactionStrategic(campaign, "german")
    faction.set_initial_units(["German 1944 Rifle", "German Medic", "German Kubelwagen"])
    turns = []

    def board():
        rows = []
        for sq in campaign.map_squares:
            rows.append({
                "name": sq.name,
                "g": sq.german_count,
                "s": sq.soviet_count,
                "objects": [obj.world_builder_identity for obj in sq.map_objects],
            })
        return rows

    turns.append(board())
    faction.advance_turn()
    turns.append(board())
    faction.advance_turn()
    turns.append(board())
    out["strategic_ai"] = {"scores": scores, "turns": turns}

    random.seed(55)
    areas = [Area("village", "soviet", [800, 200]), Area("hill", "german", [1500, -400])]
    objects = build_tactical_objects()
    world = TacticalWorld(objects, areas)
    tactical = AIFactionTactical(world, "soviet", [], ["german"], 4)
    tactical.spawn_location = [5000, 100]
    tactical.initial_controlled_world_areas = [areas[0]]
    tactical.start()
    states = [tactical_state(tactical)]
    world.time_passed_seconds = 5
    tactical.radio.ai.receive_queue.append("HQ,squad0,hello,extra")
    tactical.update()
    states.append(tactical_state(tactical))
    world.time_passed_seconds = 40
    tactical.update()
    states.append(tactical_state(tactical))
    out["tactical_ai"] = {"states": states, "receive_after": list(tactical.radio.ai.receive_queue)}

    random.seed(77)
    gunner = Obj("soviet_mosin_nagant", True, False)
    gunner.ai.memory["task_vehicle_crew"] = {"fire_missions": [], "vehicle_role": None}
    weapon = type("W", (), {})()
    weapon.ai = type("WA", (), {"indirect_fire": True, "indirect_range": 5000, "range": 800, "minimum_range": 100})()
    turret = type("T", (), {})()
    turret.ai = type("TA", (), {"primary_weapon": weapon})()
    vehicle = Obj("soviet_su_76", False, True)
    role = type("R", (), {})()
    role.role_occupied = True
    role.is_gunner = True
    role.turret = turret
    role.human = gunner
    vehicle.ai.turrets = [turret]
    vehicle.ai.vehicle_crew = [role]
    fire_world = TacticalWorld([gunner], [Area("hill", "german", [2000, 0])])
    fire_world.world_seconds = 20
    fire = AIFactionTactical(fire_world, "soviet", [], ["german"], 2)
    fire.indirect_fire_vehicles = [vehicle]
    fire.initial_fire_missions = 1
    fire.initial_fire_missions_deadline = 500
    fire.think_rate = 3
    fire.time_since_update = 10
    fire_world.time_passed_seconds = 1
    fire.update()
    missions = []
    for mission in gunner.ai.memory["task_vehicle_crew"]["fire_missions"]:
        missions.append({
            "coords": list(mission.world_coords),
            "rounds": mission.rounds_requested,
            "expires": mission.expiration_time,
        })
    fire_world.world_seconds = 500
    fire.time_since_update = 10
    fire.update()
    out["tactical_ai"]["fire"] = {
        "missions": missions,
        "left": fire.initial_fire_missions,
        "waiting": len(fire.indirect_fire_vehicles),
        "think_after_deadline": fire.think_rate,
        "waiting_after_deadline": len(fire.indirect_fire_vehicles),
    }
    mystery = AIFactionTactical(fire_world, "polish", [], [], 1)
    out["tactical_ai"]["enemy_unknown"] = mystery.get_area_enemy_count(areas[0])
    out["tactical_ai"]["friendly_missing"] = mystery.get_area_friendly_count(areas[0]) is None

    # world menu. one player, several selected objects, one key script.
    player = type("P", (), {})()
    player.world_coords = [0, 0]
    player.is_player = True
    player.is_human = True
    player.name = "Hans"
    player.ai = type("PA", (), {})()
    player.ai.inventory = []
    player.ai.memory = {"current_task": "task_player_control"}
    player.ai.large_pickup = None
    player.ai.squad = type("SQ", (), {"faction": "german", "members": [player], "squad_leader": player, "command_squad": None, "commanded_squads": []})()
    player.ai.collision_log = ["shot"]
    player.ai.in_vehicle = lambda: False
    player.ai.blood_pressure = 98.26
    player.ai.hunger = 1.25
    player.ai.thirst = 2.0
    player.ai.fatigue = 0.04
    player.ai.confirmed_kills = 1
    player.ai.probable_kills = 0
    player.ai.is_medic = False
    player.ai.is_afv_trained = False
    player.ai.is_expert_marksman = False
    player.ai.is_field_commander = False
    player.ai.wearable_head = type("H", (), {"name": "Stahlhelm"})()
    player.ai.wearable_upper_body = None
    player.ai.primary_weapon = None
    player.ai.throwable = None
    player.ai.antitank = None
    player.ai.wallet = {"German Military Script": 1.25}
    player.ai.in_building = False
    calls = []
    player.ai.pickup_object = lambda obj: calls.append(["pickup", obj.name])
    player.ai.eat = lambda obj: calls.append(["eat", obj.name])
    player.ai.drop_object = lambda obj: calls.append(["drop", obj.name])
    player.ai.handle_event = lambda kind, data: calls.append(["event", kind, data])
    player.ai.speak = lambda kind: calls.append(["speak", kind])
    player.add_inventory = lambda obj: calls.append(["add", obj.name])
    player.remove_inventory = lambda obj: calls.append(["remove", getattr(obj, "name", None)])

    world_menu_world = type("W", (), {})()
    world_menu_world.player = player
    world_menu_world.debug_mode = False
    world_menu_world.time_passed_seconds = 30
    world_menu_world.text_queue = []
    world_menu_world.add_queue = []
    world_menu_world.remove_queue = []
    world_menu_world.map_square_name = "east"
    world_menu_world.exit_world = False
    world_menu_world.vehicle_diagnostics = False
    world_menu_world.vehicle_diagnostics_vehicle = None
    world_menu_world.display_vehicle_text = False
    world_menu_world.tactical_ai = {}
    world_menu_world.check_object_exists = lambda obj: True
    world_menu_world.aar_mode_enabled = False
    world_menu_world.toggle_hit_markers = lambda: calls.append(["markers"])
    world_menu_world.kill_all_nonplayer_humans = lambda: calls.append(["kill"])

    menu = World_Menu(world_menu_world)
    world_frames = []

    def snap():
        world_frames.append({
            "active": menu.active_menu,
            "state": menu.menu_state,
            "text": list(menu.text_queue),
            "calls": list(calls),
            "world_text": list(world_menu_world.text_queue),
            "diagnostics": world_menu_world.vehicle_diagnostics,
            "paused": getattr(world_menu_world, "is_paused", None),
            "player": world_menu_world.player.name,
        })

    menu.handle_input("tilde")
    snap()
    menu.handle_input("3")
    snap()
    menu.handle_input("1")
    snap()
    menu.handle_input("esc")
    snap()

    apple = type("A", (), {
        "name": "green_apple",
        "description": "A tart apple.",
        "world_coords": [3, 4],
        "is_consumable": True,
        "is_vehicle": False,
        "is_gun": False,
        "is_handheld_antitank": False,
        "is_container": False,
        "is_human": False,
        "is_airplane": False,
        "is_radio": False,
        "is_hit_marker": False,
    })()
    menu.activate_menu(apple)
    snap()
    menu.handle_input("1")
    snap()

    crate = type("C", (), {})()
    crate.name = "crate"
    crate.description = ""
    crate.world_coords = [10, 0]
    crate.is_human = False
    crate.is_vehicle = False
    crate.is_gun = False
    crate.is_handheld_antitank = False
    crate.is_container = True
    crate.is_consumable = False
    crate.is_radio = False
    crate.is_hit_marker = False
    crate.is_airplane = False
    crate.is_player = False
    crate.volume = 30
    crate.weight = 8
    crate.ai = type("CA", (), {})()
    items = []
    for index in range(11):
        items.append(type("I", (), {"name": "item" + str(index)})())
    crate.ai.inventory = items
    crate.remove_inventory = lambda obj: items.remove(obj) or calls.append(["crate_remove", obj.name])
    crate.add_inventory = lambda obj: items.append(obj) or calls.append(["crate_add", obj.name])
    menu.activate_menu(crate)
    snap()
    menu.handle_input("+")
    snap()
    menu.handle_input("1")
    snap()
    menu.handle_input("z")
    snap()

    menu.handle_input("tilde")
    menu.update()
    snap()

    out["world_menu"] = {"frames": world_frames}

    # coffee grinder extra argument
    grinder = type("G", (), {"name": "coffee_grinder", "is_vehicle": False, "is_gun": False, "is_handheld_antitank": False, "is_container": False, "is_human": False, "is_airplane": False, "is_consumable": False, "is_radio": False, "is_hit_marker": False})()
    bean = type("B", (), {"name": "coffee_beans", "volume": 1.5, "weight": 0.25})()
    player.ai.inventory = [bean]
    coffee = World_Menu(world_menu_world)
    error = None
    try:
        coffee.activate_menu(grinder)
        coffee.handle_input("4")
    except TypeError as exc:
        error = str(exc)
    out["world_menu"]["coffee_error"] = error
    out["world_menu"]["coffee_text"] = list(coffee.text_queue)

    hit = type("H", (), {})()
    hit.name = "hit_marker"
    hit.is_vehicle = False
    hit.is_gun = False
    hit.is_handheld_antitank = False
    hit.is_container = False
    hit.is_human = False
    hit.is_airplane = False
    hit.is_consumable = False
    hit.is_radio = False
    hit.is_hit_marker = True
    hit.ai = type("HA", (), {})()
    hit.ai.hit_data = type("D", (), {
        "hit_object_name": "tank",
        "projectile_name": "AP",
        "penetrated": True,
        "hit_side": "front",
        "hit_compartment": "crew",
        "distance": 400,
        "result": "knocked out",
    })()
    hit.ai.hit_object = type("V", (), {"name": "the tank"})()
    hit_menu = World_Menu(world_menu_world)
    hit_menu.activate_menu(hit)
    hit_menu.handle_input("1")
    out["world_menu"]["hit"] = {
        "active": hit_menu.active_menu,
        "text": list(hit_menu.text_queue),
        "diagnostics": world_menu_world.vehicle_diagnostics,
        "vehicle": world_menu_world.vehicle_diagnostics_vehicle.name,
    }

    path = ROOT / "test" / "fixtures" / "chunk_4c.json"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(out), encoding="utf-8")
    print("wrote %s" % path)


if __name__ == "__main__":
    main()
