"""Behavior parity fixtures for AIHuman.

Runs the Python soldier AI against a fake world and writes
test/fixtures/chunk_4b_behavior.json. test/chunk_4b_behavior.test.ts
repeats the same calls with the same seeds.

The name pools are refilled from seed 77001 before the first spawn, and
each scenario seeds random again before it builds its human. Spawn order
inside a scenario is what consumes names.
"""

import json
import os
import random
import sys
from pathlib import Path
from types import SimpleNamespace

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "code"))
os.chdir(ROOT / "code")

import engine.math_2d as math_2d
import engine.name_gen as name_gen
import engine.world_builder as world_builder
from ai.ai_human import AIHuman
from ai.ai_squad import AISquad
from engine.tactical_order import TacticalOrder
from engine.vehicle_order import VehicleOrder
from engine.world_object import WorldObject

TOUCHED = set()


def wrap_methods():
    for name, fn in list(AIHuman.__dict__.items()):
        if not callable(fn) or name.startswith("__"):
            continue

        def make(fn, name):
            def wrapped(self, *args, **kwargs):
                TOUCHED.add(name)
                return fn(self, *args, **kwargs)
            return wrapped

        setattr(AIHuman, name, make(fn, name))


class FakeWorld(object):
    def __init__(self):
        self.world_seconds = 10
        self.time_passed_seconds = 1
        self.add_queue = []
        self.remove_queue = []
        self.text_queue = []
        self.world_areas = []
        self.scale = 1
        self.helmet_bounces = 0
        self.body_armor_bounces = 0
        self.friendly_fire = False
        self.weapon_use = {}
        self.medic_heals = 0
        self.mechanic_fixes = 0
        self.player = SimpleNamespace(world_coords=[100000, 100000], is_player=True)
        self.grid_manager = FakeGridManager()
        self.world_menu = SimpleNamespace(active_menu=None, menu_state="none")

    def generate_ignore_list(self, obj):
        if obj is None:
            return []
        return [obj]

    def check_object_exists(self, obj):
        return obj is not None and not getattr(obj, "removed", False)

    def get_closest_vehicle(self, human, max_distance):
        return None

    def get_closest_object(self, coords, candidates, max_distance):
        best = None
        best_d = max_distance
        for obj in candidates:
            distance = math_2d.get_distance(coords, obj.world_coords)
            if distance < best_d:
                best = obj
                best_d = distance
        return best

    def get_objects_within_range(self, coords, objects, max_distance):
        found = []
        for obj in objects:
            if math_2d.get_distance(coords, obj.world_coords) <= max_distance:
                found.append(obj)
        return found


class FakeGridManager(object):
    def __init__(self):
        self.near_squares = []
        self.near_humans = []
        self.near_vehicles = []

    def get_grid_squares_near_world_coords(self, coords, distance):
        return self.near_squares

    def get_objects_from_grid_squares_near_world_coords(self, coords, distance, humans, vehicles):
        if humans:
            return list(self.near_humans)
        if vehicles:
            return list(self.near_vehicles)
        return []

    def get_objects_from_all_grid_squares(self, humans, vehicles):
        return []


class FakeGrid(object):
    def __init__(self):
        self.last_gun_fired = -1000
        self.terrain = 0
        self.wo_objects_building = []
        self.wo_objects_gun = []
        self.wo_objects_vehicle = []
        self.wo_objects_container = []
        self.wo_objects_furniture = []
        self.wo_objects_human = []
        self.grid_size = 500
        self.center = [0, 0]

    def get_terrain_type(self, coords):
        return self.terrain


def reset_names():
    random.seed(77001)
    del name_gen.german_draw[:]
    del name_gen.soviet_draw[:]
    del name_gen.polish_draw[:]
    name_gen.refill(name_gen.german_draw, name_gen.german_names)
    name_gen.refill(name_gen.soviet_draw, name_gen.soviet_names)
    name_gen.refill(name_gen.polish_draw, name_gen.polish_names)


def attach(human, world, faction):
    human.world = world
    human.world_coords = [0, 0]
    human.grid_square = world.grid
    squad = AISquad(world)
    squad.faction = faction
    squad.faction_tactical = SimpleNamespace(
        hostile_factions=["soviet"] if faction == "german" else ["german"],
        allied_humans=[],
        spawn_location=[0, 0],
        squads=[],
    )
    squad.members.append(human)
    human.ai.squad = squad
    squad.squad_leader = human
    return squad


def spawn(world, kind, coords):
    obj = world_builder.spawn_object(world, coords, kind, False)
    obj.grid_square = world.grid
    return obj


def view(human):
    ai = human.ai
    weapon = ai.primary_weapon
    mag_rounds = None
    rounds_fired = None
    if weapon is not None and weapon.ai.magazine is not None:
        mag_rounds = len(weapon.ai.magazine.ai.projectiles)
        rounds_fired = weapon.ai.rounds_fired
    return {
        "name": human.name,
        "coords": [human.world_coords[0], human.world_coords[1]],
        "rotation": human.rotation_angle,
        "task": ai.memory.get("current_task"),
        "memory_keys": sorted(ai.memory.keys()),
        "blood": ai.blood_pressure,
        "bleeding": ai.bleeding,
        "morale": ai.morale,
        "fatigue": ai.fatigue,
        "hunger": ai.hunger,
        "thirst": ai.thirst,
        "prone": ai.prone,
        "terrain": ai.terrain,
        "in_building": ai.in_building,
        "primary": None if weapon is None else weapon.world_builder_identity,
        "throwable": None if ai.throwable is None else ai.throwable.world_builder_identity,
        "antitank": None if ai.antitank is None else ai.antitank.world_builder_identity,
        "inventory": [item.world_builder_identity for item in ai.inventory],
        "journal": list(ai.journal),
        "burst": ai.current_burst,
        "last_shot": ai.last_shot_time,
        "speed": ai.get_calculated_speed(),
        "mag_rounds": mag_rounds,
        "rounds_fired": rounds_fired,
        "queue": [item.world_builder_identity for item in human.world.add_queue],
        "remove": [item.world_builder_identity for item in human.world.remove_queue],
        "text": list(human.world.text_queue),
    }


def tick(human, n, step=1):
    frames = []
    for _ in range(n):
        human.world.world_seconds += step
        human.ai.update()
        frames.append(view(human))
    return frames


def new_world():
    world = FakeWorld()
    world.grid = FakeGrid()
    return world


def scenario_think():
    random.seed(81001)
    world = new_world()
    human = spawn(world, "german_kar98k", [0, 0])
    attach(human, world, "german")
    # a building the soldier can stand next to
    building = SimpleNamespace(
        world_coords=[40, 0],
        collision_radius=30,
        name="shed",
        is_building=True,
    )
    world.grid.wo_objects_building.append(building)
    frames = tick(human, 12, 1)
    return {"start_task": "none", "frames": frames}


def scenario_move():
    random.seed(81002)
    world = new_world()
    human = spawn(world, "german_soldier", [0, 0])
    attach(human, world, "german")
    human.ai.switch_task_move_to_location([80, 0], None)
    frames = tick(human, 8, 1)
    return {"frames": frames}


def scenario_pickup_and_equip():
    random.seed(81003)
    world = new_world()
    human = spawn(world, "german_soldier", [0, 0])
    attach(human, world, "german")
    gun = spawn(world, "kar98k", [3, 0])
    mag = spawn(world, "kar98k_magazine", [3, 1])
    human.ai.switch_task_pickup_objects([gun, mag])
    frames = []
    for _ in range(4):
        human.world.world_seconds += 1
        human.ai.update()
        frames.append(view(human))
    return {"frames": frames}


def scenario_fire():
    random.seed(81004)
    world = new_world()
    human = spawn(world, "german_kar98k", [0, 0])
    attach(human, world, "german")
    enemy = spawn(world, "soviet_soldier", [200, 0])
    attach(enemy, world, "soviet")
    weapon = human.ai.primary_weapon
    world_builder.load_magazine(world, weapon.ai.magazine, None, False)
    before = len(weapon.ai.magazine.ai.projectiles)
    human.ai.fire(weapon, enemy)
    fired = view(human)
    fired["before_rounds"] = before
    return fired


def scenario_reload():
    random.seed(81005)
    world = new_world()
    human = spawn(world, "german_kar98k", [0, 0])
    attach(human, world, "german")
    weapon = human.ai.primary_weapon
    weapon.ai.magazine.ai.projectiles = []
    human.ai.switch_task_reload(weapon)
    human.world.world_seconds += weapon.ai.reload_speed + 1
    human.ai.update_task_reload()
    return view(human)


def scenario_hit_and_medical():
    random.seed(81006)
    world = new_world()
    human = spawn(world, "german_kar98k", [0, 0])
    attach(human, world, "german")
    projectile = SimpleNamespace(
        rotation_angle=90,
        ai=SimpleNamespace(projectile_type="9mm_124"),
    )
    human.ai.calculate_projectile_damage(projectile, 40)
    hit = view(human)
    medical = None
    for item in list(human.ai.inventory):
        if item.is_medical:
            medical = item
            break
    human.ai.use_medical_object(medical)
    healed = view(human)
    return {"hit": hit, "healed": healed}


def scenario_grenade():
    random.seed(81007)
    world = new_world()
    human = spawn(world, "german_kar98k", [0, 0])
    attach(human, world, "german")
    human.ai.throw([120, 40])
    thrown = None
    if human.ai.throwable is None:
        for item in human.world.add_queue:
            if item.is_grenade or item.is_throwable:
                thrown = {
                    "id": item.world_builder_identity,
                    "coords": [item.world_coords[0], item.world_coords[1]],
                    "rotation": item.rotation_angle,
                    "heading": [item.heading[0], item.heading[1]],
                    "flight": getattr(item.ai, "max_flight_time", None),
                }
    return {"human": view(human), "thrown": thrown}


def scenario_vehicle():
    random.seed(81008)
    world = new_world()
    human = spawn(world, "german_kar98k", [0, 0])
    attach(human, world, "german")
    vehicle = SimpleNamespace(
        world_coords=[4, 0],
        name="kubel",
        is_vehicle=True,
        removed=False,
        grid_square=world.grid,
    )
    roles = []
    for spec in (
        ("driver", True, False, False),
        ("passenger", False, False, True),
    ):
        role = SimpleNamespace(
            role_name=spec[0],
            role_occupied=False,
            human=None,
            is_driver=spec[1],
            is_gunner=spec[2],
            is_passenger=spec[3],
            is_commander=False,
            seat_visible=True,
            vehicle=vehicle,
            turret=None,
        )
        roles.append(role)
    vehicle.ai = SimpleNamespace(
        vehicle_crew=roles,
        vehicle_disabled=False,
        is_transport=True,
        requires_afv_training=False,
        brake_power=0,
        inventory=[],
        ammo_rack=[],
        current_speed=0,
    )

    def check_full():
        for role in roles:
            if not role.role_occupied:
                return False
        return True

    vehicle.ai.check_if_vehicle_is_full = check_full
    vehicle.ai.update_child_position_rotation = lambda: None
    vehicle.add_inventory = vehicle.ai.inventory.append
    order = VehicleOrder()
    order.order_drive_to_coords = True
    order.world_coords = [300, 0]
    human.ai.switch_task_enter_vehicle(vehicle, order)
    human.world.world_seconds += 1
    human.ai.update()
    entered = view(human)
    entered["role"] = None
    if "task_vehicle_crew" in human.ai.memory:
        role = human.ai.memory["task_vehicle_crew"]["vehicle_role"]
        entered["role"] = None if role is None else role.role_name
        entered["occupied"] = None if role is None else role.role_occupied
    human.ai.switch_task_exit_vehicle()
    human.world.world_seconds += 1
    human.ai.update()
    left = view(human)
    return {"entered": entered, "left": left}


def scenario_squad_order():
    random.seed(81009)
    world = new_world()
    human = spawn(world, "german_kar98k", [0, 0])
    squad = attach(human, world, "german")
    other = spawn(world, "german_soldier", [20, 0])
    other.ai.squad = squad
    squad.members.append(other)
    order = TacticalOrder()
    order.order_move_to_location = True
    order.world_coords = [500, 0]
    order.is_retreat = False
    human.ai.give_squad_order(order)
    ordered = view(human)
    ordered["order_count"] = len(human.ai.memory["task_squad_leader"]["orders"])
    ordered["order_coords"] = list(human.ai.memory["task_squad_leader"]["orders"][0].world_coords)
    # one squad-leader think, which may start the walk
    human.world.world_seconds += 1
    human.ai.update()
    after = view(human)
    return {"ordered": ordered, "after": after}


def scenario_extra():
    # direct calls that the loops above do not always reach
    random.seed(81010)
    world = new_world()
    human = spawn(world, "german_mp40_panzerfaust", [0, 0])
    attach(human, world, "german")
    apple = spawn(world, "green_apple", [0, 0])
    human.ai.event_add_inventory(apple)
    human.ai.eat(apple)
    human.ai.prone_state_change()
    human.ai.prone_state_change()
    human.ai.handle_hit_with_flame()
    human.ai.handle_event("explosion", 25)
    human.ai.recently_fired()
    human.ai.wearing_camo_still()
    human.ai.morale_check()
    human.ai.in_vehicle()
    human.ai.is_retreating_on_foot()
    enemy = spawn(world, "soviet_soldier", [300, 10])
    attach(enemy, world, "soviet")
    human.ai.human_targets = [enemy]
    human.ai.calculate_engagement(human.ai.primary_weapon, enemy)
    human.ai.check_visibility(enemy, 300)
    human.ai.get_target(True, False)
    human.ai.containers_within([0, 0], 100)
    human.ai.find_weapon_in_grid_square()
    human.ai.weapon_is_useful(human.ai.primary_weapon)
    ammo = human.ai.check_ammo(human.ai.primary_weapon, human)
    human.ai.check_ammo_bool(human.ai.primary_weapon, human)
    human.ai.add_journal_entry("note")
    human.ai.get_recent_journal_entry(300)
    human.ai.speak("status")
    if human.ai.antitank is not None:
        human.ai.launch_antitank([400, 0])
    human.ai.fire_player(human.ai.primary_weapon, [10, 0])
    human.ai.switch_task_wait(3)
    human.ai.update_task_wait()
    human.world.world_seconds += 4
    human.ai.update_task_wait()
    human.ai.switch_task_player_control()
    human.ai.update_task_player_control()
    human.ai.switch_task_think_idle()
    human.ai.update_task_think_idle()
    return {
        "view": view(human),
        "ammo": list(ammo),
        "flame_blood": human.ai.blood_pressure,
    }


def scenario_engage():
    random.seed(81011)
    world = new_world()
    human = spawn(world, "german_kar98k", [0, 0])
    attach(human, world, "german")
    enemy = spawn(world, "soviet_soldier", [100, 0])
    attach(enemy, world, "soviet")
    enemy.ai.terrain = 2
    enemy.ai.last_shot_time = -1000
    enemy.ai.recent_noise_or_move = False
    enemy.ai.in_building = False
    wall = SimpleNamespace(
        world_coords=[50, 0], collision_radius=20, name="wall", is_building=True
    )
    world_builder.load_magazine(world, human.ai.primary_weapon.ai.magazine, None, False)
    checks = {
        "hides_tree": human.ai.terrain_hides_human(enemy, True),
        "hides_open": human.ai.terrain_hides_human(
            SimpleNamespace(is_human=True, ai=SimpleNamespace(
                recently_fired=lambda: False,
                terrain=0,
                wearing_camo_still=lambda: False,
            )),
            True,
        ),
        "visible_900": human.ai.check_visibility(enemy, 900),
        "los_blocked": human.ai.has_line_of_sight(enemy, [wall]),
        "los_clear": human.ai.has_line_of_sight(enemy, []),
    }
    square = FakeGrid()
    square.wo_objects_building.append(wall)
    world.grid_manager.near_squares = [square]
    world.grid_manager.near_humans = [enemy]
    human.ai.evaluate_targets(3000)
    checks["targets_behind_wall"] = len(human.ai.human_targets)
    human.ai.switch_task_engage_enemy(enemy)
    human.ai.memory["task_engage_enemy"]["last_think_time"] = 0
    human.ai.memory["task_engage_enemy"]["think_interval"] = 0
    human.world.world_seconds = 30
    human.ai.update_task_engage_enemy()
    checks["after_think"] = view(human)
    if human.ai.memory.get("current_task") == "task_engage_enemy":
        human.ai.memory["task_engage_enemy"]["last_think_time"] = human.world.world_seconds
        human.ai.memory["task_engage_enemy"]["think_interval"] = 10
        human.ai.update_task_engage_enemy()
    checks["after_fire"] = view(human)

    # vehicle branch: anti-tank, then a rifle that has to judge the kubel
    random.seed(81012)
    world = new_world()
    at = spawn(world, "german_kar98k_panzerfaust", [0, 0])
    attach(at, world, "german")
    kubel = spawn(world, "german_kubelwagen", [400, 0])
    kubel.ai.vehicle_disabled = False
    kubel.ai.current_speed = 0
    at.ai.switch_task_engage_enemy(kubel)
    at.ai.memory["task_engage_enemy"]["last_think_time"] = 0
    at.ai.memory["task_engage_enemy"]["think_interval"] = 0
    at.world.world_seconds = 40
    at.ai.update_task_engage_enemy()
    checks["at_vehicle"] = view(at)
    checks["at_vehicle"]["disabled"] = kubel.ai.vehicle_disabled

    random.seed(81013)
    world = new_world()
    rifle = spawn(world, "german_kar98k", [0, 0])
    attach(rifle, world, "german")
    rifle.ai.throwable = None
    rifle.ai.antitank = None
    kubel = spawn(world, "german_kubelwagen", [500, 0])
    kubel.ai.vehicle_disabled = False
    kubel.ai.current_speed = 40
    kubel.heading = [1, 0]
    world_builder.load_magazine(world, rifle.ai.primary_weapon.ai.magazine, None, False)
    rifle.ai.switch_task_engage_enemy(kubel)
    rifle.ai.memory["task_engage_enemy"]["last_think_time"] = 0
    rifle.ai.memory["task_engage_enemy"]["think_interval"] = 0
    rifle.world.world_seconds = 40
    rifle.ai.update_task_engage_enemy()
    checks["rifle_vehicle"] = view(rifle)
    return checks


def scenario_out_of_ammo():
    random.seed(81014)
    world = new_world()
    human = spawn(world, "german_kar98k", [0, 0])
    squad = attach(human, world, "german")
    human.ai.primary_weapon.ai.magazine.ai.projectiles = []
    for item in human.ai.inventory:
        if item.is_gun_magazine:
            item.ai.projectiles = []
    mate = spawn(world, "german_soldier", [40, 0])
    mate.ai.squad = squad
    squad.members.append(mate)
    magazine = spawn(world, "kar98k_magazine", [40, 0])
    world_builder.load_magazine(world, magazine, None, False)
    mate.ai.event_add_inventory(magazine)
    human.ai.switch_task_out_of_ammo()
    human.ai.update_task_out_of_ammo()
    found = human.ai.memory.get("task_get_object_from_human")
    after_search = view(human)
    after_search["fetch_from"] = None if found is None else found["human"].name
    after_search["fetch_item"] = None if found is None else found["object"].world_builder_identity
    if found is not None:
        human.ai.update_task_get_object_from_human()
    return {"search": after_search, "after_fetch": view(human)}


def scenario_medic():
    random.seed(81015)
    world = new_world()
    medic = spawn(world, "german_medic", [0, 0])
    attach(medic, world, "german")
    patient = spawn(world, "german_soldier", [3, 0])
    attach(patient, world, "german")
    patient.ai.blood_pressure = 40
    patient.ai.bleeding = True
    wounded = medic.ai.get_nearby_wounded_humans([patient], 1000)
    medic.ai.switch_task_medic(wounded)
    medic.ai.update_task_medic()
    return {
        "wounded": len(wounded),
        "medic": view(medic),
        "patient_blood": patient.ai.blood_pressure,
        "patient_bleeding": patient.ai.bleeding,
        "heals": world.medic_heals,
    }


def scenario_mechanic():
    random.seed(81016)
    world = new_world()
    mech = spawn(world, "german_mechanic", [0, 0])
    attach(mech, world, "german")
    kubel = spawn(world, "german_kubelwagen", [4, 0])
    kubel.grid_square = world.grid
    world.grid.wo_objects_vehicle.append(kubel)
    kubel.ai.vehicle_disabled = True
    kubel.ai.engines[0].ai.damaged = True
    if len(kubel.ai.turrets) > 0:
        kubel.ai.turrets[0].ai.turret_jammed = True
    damaged = mech.ai.get_nearby_damaged_vehicles(1000)
    mech.ai.switch_task_mechanic(damaged)
    mech.ai.update_task_mechanic()
    return {
        "found": len(damaged),
        "mechanic": view(mech),
        "disabled": kubel.ai.vehicle_disabled,
        "engine_damaged": kubel.ai.engines[0].ai.damaged,
        "fixes": world.mechanic_fixes,
    }


def scenario_loot():
    random.seed(81017)
    world = new_world()
    human = spawn(world, "german_soldier", [0, 0])
    attach(human, world, "german")
    crate = spawn(world, "small_crate", [3, 0])
    apple = spawn(world, "green_apple", [3, 0])
    crate.add_inventory(apple)
    second = spawn(world, "small_crate", [3, 1])
    human.ai.switch_task_loot_container(crate, [crate, second], False)
    human.ai.update_task_loot_container()
    return view(human)


def scenario_collision():
    random.seed(81018)
    world = new_world()
    human = spawn(world, "german_soldier", [0, 0])
    attach(human, world, "german")
    shooter = spawn(world, "soviet_mosin_nagant", [300, 0])
    attach(shooter, world, "soviet")
    projectile = SimpleNamespace(
        is_projectile=True,
        is_grenade=False,
        is_throwable=False,
        name="9mm",
        rotation_angle=15,
        ai=SimpleNamespace(
            projectile_type="9mm_124",
            starting_coords=[80.4, 0],
            shooter=shooter,
            weapon=SimpleNamespace(name="mosin_nagant"),
        ),
    )
    human.ai.event_collision(projectile)
    result = view(human)
    result["collision_log"] = list(human.ai.collision_log)
    result["shooter_kills"] = shooter.ai.confirmed_kills
    result["shooter_probable"] = shooter.ai.probable_kills
    return result


def scenario_flee():
    random.seed(81019)
    world = new_world()
    human = spawn(world, "civilian_man", [0, 0])
    attach(human, world, "civilian")
    human.ai.prone = True
    neighbor = FakeGrid()
    neighbor.center = [500, 0]
    neighbor.wo_objects_building.append(SimpleNamespace(
        world_coords=[520, 10], collision_radius=20, name="barn", is_building=True
    ))
    world.grid_manager.near_squares = [world.grid, neighbor]
    human.ai.civilian_flee_gunfire()
    return view(human)


def main():
    wrap_methods()
    reset_names()
    scenarios = {
        "think": scenario_think(),
        "move": scenario_move(),
        "pickup": scenario_pickup_and_equip(),
        "fire": scenario_fire(),
        "reload": scenario_reload(),
        "medical": scenario_hit_and_medical(),
        "grenade": scenario_grenade(),
        "vehicle": scenario_vehicle(),
        "squad_order": scenario_squad_order(),
        "extra": scenario_extra(),
        "engage": scenario_engage(),
        "out_of_ammo": scenario_out_of_ammo(),
        "medic": scenario_medic(),
        "mechanic": scenario_mechanic(),
        "loot": scenario_loot(),
        "collision": scenario_collision(),
        "flee": scenario_flee(),
    }
    methods = sorted(
        name
        for name, fn in AIHuman.__dict__.items()
        if callable(fn) and not name.startswith("__")
    )
    # wrapping replaced the functions; names are still the method names
    payload = {
        "scenarios": scenarios,
        "methods": methods,
        "touched": sorted(TOUCHED),
    }
    dest = ROOT / "test" / "fixtures" / "chunk_4b_behavior.json"
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text(json.dumps(payload), encoding="utf-8")
    print("methods", len(methods), "touched", len(TOUCHED))
    missing = [name for name in methods if name not in TOUCHED]
    print("untouched", len(missing))
    print(" ".join(missing))
    print("wrote", dest.stat().st_size)


if __name__ == "__main__":
    main()
