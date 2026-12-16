"""Build JSON fixtures by running the Python implementations.

The Node parity test reads test/fixtures/parity.json and runs the TypeScript
ports on the same inputs. Random cases include the seed so both sides start
the Mersenne Twister from the same place.
"""

import atexit
import copy
import csv
import io
import json
import os
import random
import shutil
import sys
from pathlib import Path
from types import SimpleNamespace

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "code"))
# sqlite paths in the game are relative to code/
os.chdir(ROOT / "code")

import engine.battlegroup_generator as battlegroup
import engine.global_finance as global_finance
import engine.math_2d as math_2d
import engine.name_gen as name_gen
import engine.penetration_calculator as penetration
import engine.world_builder as world_builder
import engine.world_radio as world_radio
from ai.ai_battery import AIBattery
from ai.ai_consumable import AIConsumable
from ai.ai_container import AIContainer
from ai.ai_human_vehicle_crew_action import VehicleCrewAction
from ai.ai_magazine import AIMagazine
from ai.ai_medical import AIMedical
from ai.ai_none import AINone
from ai.ai_optic import AIOptic
from ai.ai_wearable import AIWearable
from ai.ai_wheel import AIWheel
from engine.fire_mission import FireMission
from engine.hit_data import HitData
from engine.map_object import MapObject
from engine.object_registry import OBJECT_REGISTRY, register_object
from engine.tactical_order import TacticalOrder
from engine.vehicle_order import VehicleOrder
from engine.vehicle_role import VehicleRole
from engine.world_object import WorldObject
import engine.log as log

atexit.register(lambda: shutil.rmtree(Path(log.log_folder), ignore_errors=True))

# name_gen opens sqlite at import. Load the draw-pool functions without that.
_name_src = (ROOT / "code" / "engine" / "name_gen.py").read_text(encoding="utf-8")
_name_lines = _name_src.splitlines()
while _name_lines and _name_lines[-1].strip() == "":
    _name_lines.pop()
if _name_lines and _name_lines[-1].strip() == "load_data()":
    _name_lines.pop()
_name_ns = {"__name__": "name_gen_parity"}
exec(compile("\n".join(_name_lines) + "\n", "name_gen.py", "exec"), _name_ns)


def norm(value):
    if value is None or isinstance(value, (bool, str)):
        return value
    if isinstance(value, int) and not isinstance(value, bool):
        return value
    if isinstance(value, float):
        return value
    if isinstance(value, tuple):
        return [norm(item) for item in value]
    if isinstance(value, list):
        return [norm(item) for item in value]
    if isinstance(value, dict):
        return {str(key) if not isinstance(key, str) else key: norm(item) for key, item in value.items()}
    if isinstance(value, SimpleNamespace):
        return {key: norm(item) for key, item in vars(value).items()}
    if hasattr(value, "__dict__"):
        return {key: norm(item) for key, item in vars(value).items()}
    raise TypeError("cannot normalize %r" % (value,))


def resolve(value, refs):
    if isinstance(value, dict) and list(value.keys()) == ["$ref"]:
        return refs[value["$ref"]]
    if isinstance(value, dict):
        boxed = SimpleNamespace()
        for key, item in value.items():
            setattr(boxed, key, resolve(item, refs))
        return boxed
    if isinstance(value, list):
        return [resolve(item, refs) for item in value]
    return value


def build_refs(spec):
    refs = {}
    for name, value in spec.items():
        refs[name] = resolve(value, refs)
    return refs


CASES = []


def add(case):
    CASES.append(case)


def add_call(fn, args, seed=None):
    if seed is not None:
        random.seed(seed)
    target = CALLS[fn]
    result = target(*args)
    add({
        "type": "call",
        "fn": fn,
        "args": norm(args),
        "seed": seed,
        "result": norm(result),
    })


CALLS = {}


def register_calls():
    pairs = {
        "math_2d.calculate_acceleration": math_2d.calculate_acceleration,
        "math_2d.get_distance": math_2d.get_distance,
        "math_2d.segment_intersects_circle": math_2d.segment_intersects_circle,
        "math_2d.get_column_coords": math_2d.get_column_coords,
        "math_2d.get_grid_coords": math_2d.get_grid_coords,
        "math_2d.get_heading_vector": math_2d.get_heading_vector,
        "math_2d.get_heading_from_rotation": math_2d.get_heading_from_rotation,
        "math_2d.get_normalized": math_2d.get_normalized,
        "math_2d.get_normalized_angle": math_2d.get_normalized_angle,
        "math_2d.get_optimal_column_count": math_2d.get_optimal_column_count,
        "math_2d.get_rotation": math_2d.get_rotation,
        "math_2d.get_round_vector_2": math_2d.get_round_vector_2,
        "math_2d.get_transfer_results": math_2d.get_transfer_results,
        "math_2d.get_vector_addition": math_2d.get_vector_addition,
        "math_2d.get_vector_length": math_2d.get_vector_length,
        "math_2d.get_vector_rotation": math_2d.get_vector_rotation,
        "math_2d.moveAlongVector": math_2d.moveAlongVector,
        "math_2d.moveTowardsTarget": math_2d.moveTowardsTarget,
        "math_2d.randomize_coordinates": math_2d.randomize_coordinates,
        "math_2d.regress_to_zero": math_2d.regress_to_zero,
        "math_2d.calculate_relative_position": math_2d.calculate_relative_position,
        "math_2d.calculate_offset_coords_and_rotation": math_2d.calculate_offset_coords_and_rotation,
        "math_2d.calculate_hit_side": math_2d.calculate_hit_side,
        "math_2d._aabb_entry_side": math_2d._aabb_entry_side,
        "math_2d.get_random_constrained_coords_v2": math_2d.get_random_constrained_coords_v2,
        "name_gen.generate_names": name_gen.generate_names,
        "penetration.plate_throws_fragments": penetration.plate_throws_fragments,
        "penetration.overmatch_ratio": penetration.overmatch_ratio,
        "penetration.join_hit_result": penetration.join_hit_result,
        "penetration.bursts_on_contact": penetration.bursts_on_contact,
        "penetration.evaluate_spaced_armor": penetration.evaluate_spaced_armor,
        "penetration.perforation_fragment_attempts": penetration.perforation_fragment_attempts,
        "penetration.calculate_penetration": penetration.calculate_penetration,
        "penetration.projectile_diameter": penetration.projectile_diameter,
        "penetration.is_internal_burst": penetration.is_internal_burst,
        "penetration.is_explosive": penetration.is_explosive,
        "penetration.check_passthrough": penetration.check_passthrough,
        "world_builder.spawn_object": world_builder.spawn_object,
        "battlegroup.get_camo_base_name": battlegroup.get_camo_base_name,
        "battlegroup.get_camo_groups": battlegroup.get_camo_groups,
        "battlegroup.related_squad_names": battlegroup.related_squad_names,
        "battlegroup.pick_camo_variant": battlegroup.pick_camo_variant,
        "battlegroup.command_squad_limit": battlegroup.command_squad_limit,
        "battlegroup.count_squads_of_type": battlegroup.count_squads_of_type,
        "battlegroup.count_related_squads": battlegroup.count_related_squads,
        "battlegroup.min_slot_cost": battlegroup.min_slot_cost,
        "battlegroup.accounting_cost": battlegroup.accounting_cost,
        "battlegroup.name_share_for_type": battlegroup.name_share_for_type,
        "battlegroup.category_budget_floor": battlegroup.category_budget_floor,
        "battlegroup.roll_category_budgets": battlegroup.roll_category_budgets,
        "battlegroup.soviet_advantage_percent_range": battlegroup.soviet_advantage_percent_range,
        "battlegroup.roll_soviet_budget": battlegroup.roll_soviet_budget,
        "battlegroup.create_random_battlegroup": battlegroup.create_random_battlegroup,
        "py.round": round,
        "py.mod": lambda a, b: a % b,
        "py.floordiv": lambda a, b: a // b,
        "py.int": int,
    }
    CALLS.update(pairs)


def add_random_script():
    steps = []

    def one(seed_value, op, result, **extra):
        steps.append({"seed": seed_value, "op": op, "result": norm(result), **extra})

    random.seed(1)
    one(1, "random", [random.random() for _ in range(6)], n=6)
    random.seed(1)
    one(1, "randint", [random.randint(-5, 5) for _ in range(10)], a=-5, b=5, n=10)
    random.seed(1)
    one(1, "uniform", [random.uniform(-2, 3.5) for _ in range(4)], a=-2, b=3.5, n=4)
    random.seed(1)
    one(1, "choice", [random.choice(["a", "b", "c", "d"]) for _ in range(8)], seq=["a", "b", "c", "d"], n=8)
    random.seed(42)
    xs = list(range(10))
    random.shuffle(xs)
    one(42, "shuffle", xs, seq=list(range(10)))
    random.seed(42)
    one(42, "sample", random.sample(list("abcdefghij"), 4), seq=list("abcdefghij"), k=4)
    random.seed(42)
    one(42, "sample_range", random.sample(range(1000), 8), n=1000, k=8)
    random.seed(3)
    one(3, "choices", random.choices(["circle", "oval", "kidney"], weights=[0.18, 0.42, 0.40], k=6),
        seq=["circle", "oval", "kidney"], weights=[0.18, 0.42, 0.40], k=6)
    random.seed(4)
    one(4, "gauss", [random.gauss(0, 1) for _ in range(6)], n=6)
    random.seed(5)
    one(5, "bits", [random.getrandbits(k) for k in (1, 8, 17, 32, 40)], ks=[1, 8, 17, 32, 40])
    random.seed("abc")
    one("abc", "randint", [random.randint(0, 3) for _ in range(5)], a=0, b=3, n=5)
    random.seed(0)
    one(0, "random", [random.random() for _ in range(3)], n=3)
    random.seed(-5)
    one(-5, "randint", [random.randint(1, 100) for _ in range(4)], a=1, b=100, n=4)
    add({"type": "random_script", "steps": steps})


def add_math_cases():
    add_call("math_2d.get_distance", [[0, 0], [3, 4]])
    add_call("math_2d.get_distance", [[0, 0], [0, 0]])
    add_call("math_2d.get_distance", [[-2, 5], [8, -7]])
    add_call("math_2d.get_normalized", [[0, 0]])
    add_call("math_2d.get_normalized", [[3, 4]])
    add_call("math_2d.get_normalized", [[-3, 0]])
    add_call("math_2d.get_vector_length", [[0, 0]])
    add_call("math_2d.get_vector_length", [[5, 12]])
    add_call("math_2d.get_vector_addition", [[1, -2], [4, 5]])
    add_call("math_2d.get_round_vector_2", [[0.005, 1.005]])
    add_call("math_2d.get_round_vector_2", [[2.675, -1.225]])
    add_call("math_2d.get_round_vector_2", [[0.015, -0.015]])
    for degrees in (0, 90, 180, 270, 360, -90, -1, 720.25, 44.995, 359.996, -360, 10.125):
        add_call("math_2d.get_normalized_angle", [degrees])
        add_call("math_2d.get_heading_from_rotation", [degrees])
    add_call("math_2d.get_heading_vector", [[0, 0], [0, 0]])
    add_call("math_2d.get_heading_vector", [[1, 1], [4, 5]])
    add_call("math_2d.get_rotation", [[0, 0], [0, -1]])
    add_call("math_2d.get_rotation", [[0, 0], [0, 0]])
    add_call("math_2d.get_rotation", [[5, 5], [5, 0]])
    add_call("math_2d.get_rotation", [[0, 0], [-2, -2]])
    add_call("math_2d.get_vector_rotation", [[1, 0], 90])
    add_call("math_2d.get_vector_rotation", [[0, 1], 0])
    add_call("math_2d.get_vector_rotation", [[2, -3], 180])
    add_call("math_2d.get_vector_rotation", [[2, -3], -90])
    add_call("math_2d.calculate_relative_position", [[10, 20], 90, [4, 1]])
    add_call("math_2d.calculate_relative_position", [[0, 0], 0, [0, 0]])
    add_call("math_2d.calculate_offset_coords_and_rotation", [[0, 0], 90, [0, 5], 0])
    add_call("math_2d.calculate_offset_coords_and_rotation", [[10, 10], 0, [13, 14], 400])
    add_call("math_2d.calculate_offset_coords_and_rotation", [[0, 0], -45, [-2, 2], -45])
    add_call("math_2d.moveAlongVector", [10, [0, 0], [0, -1], 1.5])
    add_call("math_2d.moveAlongVector", [0, [3, 4], [1, 0], 2])
    add_call("math_2d.moveTowardsTarget", [10, [0, 0], [3, 4], 1])
    add_call("math_2d.moveTowardsTarget", [100, [0, 0], [3, 4], 1])
    add_call("math_2d.moveTowardsTarget", [5, [2, 2], [2, 2], 1])
    add_call("math_2d.get_transfer_results", [5, 3, 10])
    add_call("math_2d.get_transfer_results", [5, 9, 10])
    add_call("math_2d.get_transfer_results", [1.005, 1.005, 3])
    add_call("math_2d.get_transfer_results", [4, 8, 6])
    add_call("math_2d.get_transfer_results", [0, 0, 0])
    for amount in (0, -3, 1, 2, 3, 4, 5, 6, 7, 8, 9, 12, 17, 36):
        add_call("math_2d.get_optimal_column_count", [amount])
    add_call("math_2d.get_column_coords", [[10, 20], 5, 7, 90, 3])
    add_call("math_2d.get_column_coords", [[0, 0], 2, 1, 0, 1])
    add_call("math_2d.get_column_coords", [[0, 0], 4, 6, 45, 2])
    add_call("math_2d.get_grid_coords", [[0, 0], 10, 7])
    add_call("math_2d.get_grid_coords", [[5, 5], 3, 1])
    add_call("math_2d.get_grid_coords", [[-2, 4], 8, 5])
    add_call("math_2d.calculate_acceleration", [5000, 0.015, 0.8, 1.225, 2.2, 8000, 10])
    add_call("math_2d.calculate_acceleration", [0, 0.3, 0.9, 1.225, 4, 65000, 0])
    add_call("math_2d.calculate_acceleration", [100, 0.02, 0.5, 1.2, 1, 1000, 30, 9.8])
    add_call("math_2d.regress_to_zero", [1, 0.3])
    add_call("math_2d.regress_to_zero", [0.04, 0])
    add_call("math_2d.regress_to_zero", [-0.04, 0])
    add_call("math_2d.regress_to_zero", [0.1, 1])
    # large step from a negative value overshoots and stays positive
    add_call("math_2d.regress_to_zero", [-0.1, 1])
    add_call("math_2d.regress_to_zero", [0, 0.5])
    add_call("math_2d.regress_to_zero", [-2, 0.25, 0.1])
    add_call("math_2d.segment_intersects_circle", [[0, 0], [10, 0], [5, 0], 1])
    add_call("math_2d.segment_intersects_circle", [[0, 0], [10, 0], [5, 5], 1])
    add_call("math_2d.segment_intersects_circle", [[0, 0], [10, 0], [5, 1], 1])
    add_call("math_2d.segment_intersects_circle", [[0, 0], [0, 0], [0, 0], 1])
    add_call("math_2d.segment_intersects_circle", [[0, 0], [0, 0], [2, 0], 1])
    add_call("math_2d.segment_intersects_circle", [[0, 0], [4, 0], [2, 0], 0])
    add_call("math_2d.segment_intersects_circle", [[0, 0], [4, 0], [2, 0], -1])
    add_call("math_2d.segment_intersects_circle", [[0, 0], [10, 0], [0, 0], 0.5])
    add_call("math_2d.segment_intersects_circle", [[0, 0], [10, 0], [10, 0], 0.5])
    add_call("math_2d._aabb_entry_side", [0, 0, 1, 0, 2, 1])
    add_call("math_2d._aabb_entry_side", [0, 0, -1, 0, 2, 1])
    add_call("math_2d._aabb_entry_side", [0, 0, 0, 1, 2, 1])
    add_call("math_2d._aabb_entry_side", [0, 0, 0, -1, 2, 1])
    add_call("math_2d._aabb_entry_side", [5, 5, 0, 0, 1, 1])
    for vehicle in (0, 90, 180, 270):
        for projectile in range(0, 360, 30):
            add_call("math_2d.calculate_hit_side", [vehicle, projectile])
    add_call("math_2d.calculate_hit_side", [10, -20])
    add_call("math_2d.calculate_hit_side", [0, 720])
    # geometry: hit on the front face (local -x), flying toward -x in a vehicle at angle 0
    add_call("math_2d.calculate_hit_side", [0, 180, [0, 0], [0, 10], 4, 2])
    add_call("math_2d.calculate_hit_side", [0, 0, [0, 0], [0, -10], 4, 2])
    add_call("math_2d.calculate_hit_side", [0, 90, [0, 0], [3, 0], 4, 2])
    add_call("math_2d.calculate_hit_side", [0, 270, [0, 0], [-3, 0], 4, 2])
    # point outside the box, nearest-face fallback
    add_call("math_2d.calculate_hit_side", [0, 45, [0, 0], [20, 1], 4, 2])
    add_call("math_2d.calculate_hit_side", [90, 0, [100, 50], [100, 60], 6, 3])
    add_call("math_2d.randomize_coordinates", [[10, -4], 3], seed=11)
    add_call("math_2d.randomize_coordinates", [[0, 0], 0], seed=2)
    add_call(
        "math_2d.get_random_constrained_coords_v2",
        [[0, 0], 20, 5, 6, [[100, 100]], 10],
        seed=8,
    )
    for value, digits in (
        (0.5, None), (1.5, None), (2.5, None), (-0.5, None), (-1.5, None),
        (2.675, 2), (1.005, 2), (0.015, 2), (0.005, 2), (-0.005, 2),
        (9.995, 2), (-2.5, 0), (1.25, 1), (1.35, 1), (-0.45, 1), (0.45, 1),
        (0.125, 2), (0.125, 3), (0.285, 2), (2.5, 0), (-2.5, 1),
        (-0.125, 2), (-1.005, 2), (-2.675, 2), (1.225, 2),
        (1e-10, 2), (1e-8, 8), (5e-7, 6), (-1e-12, 2),
        (1e16, 2), (1e20, 0), (123456789.125, 2), (-987654321.005, 2),
        (1250, -2), (-1250, -2), (2.675, 0),
    ):
        if digits is None:
            add({"type": "call", "fn": "py.round_int", "args": [value], "seed": None, "result": round(value)})
        else:
            add_call("py.round", [value, digits])
    for pair in ((-5, 3), (-360, 360), (-1, 360), (360, 360), (721.239, 360), (5, 3), (-7, -3)):
        add_call("py.mod", list(pair))
    for pair in ((5, 2), (-5, 2), (5, -2), (-5, -2), (7, 3), (-7, 3)):
        add_call("py.floordiv", list(pair))
    for value in (1.9, -1.9, -0.1, 0, 10, True, False, "12", "  -3", "nope", None):
        try:
            result = int(value)
            error = None
        except (TypeError, ValueError):
            result = None
            error = "error"
        add({"type": "py_int", "value": value, "result": result, "error": error})


def add_call_refs(fn, refs, args, seed=None, result_from_ref=None, throws=None):
    built = build_refs(refs)
    resolved = [resolve(arg, built) for arg in args]
    if seed is not None:
        random.seed(seed)
    if throws:
        try:
            CALLS[fn](*resolved)
            thrown = None
        except Exception as exc:
            thrown = type(exc).__name__
        add({
            "type": "call_refs",
            "fn": fn,
            "refs": refs,
            "args": args,
            "seed": seed,
            "result_from_ref": result_from_ref,
            "throws": throws,
            "thrown": thrown,
            "result": None,
        })
        return
    returned = CALLS[fn](*resolved)
    if result_from_ref is not None:
        result = norm(built[result_from_ref])
    else:
        result = norm(returned)
    add({
        "type": "call_refs",
        "fn": fn,
        "refs": refs,
        "args": args,
        "seed": seed,
        "result_from_ref": result_from_ref,
        "throws": None,
        "thrown": None,
        "result": result,
    })


def add_collision_cases():
    wo = {
        "world_coords": [0, 0],
        "collision_radius": 10,
        "bounding_circles": None,
        "name": "self",
    }
    near = {
        "world_coords": [12, 0],
        "collision_radius": 5,
        "is_vehicle": False,
        "bounding_circles": None,
        "name": "near",
    }
    far = {
        "world_coords": [100, 0],
        "collision_radius": 5,
        "is_vehicle": False,
        "bounding_circles": None,
        "name": "far",
    }
    disabled = {
        "world_coords": [1, 0],
        "collision_radius": 20,
        "is_vehicle": True,
        "ai": {"vehicle_disabled": True},
        "bounding_circles": None,
        "name": "disabled",
    }
    add_call_refs(
        "math_2d.checkCollisionCircleOneResult",
        {"wo": wo, "near": near, "far": far, "disabled": disabled},
        [{"$ref": "wo"}, [{"$ref": "disabled"}, {"$ref": "far"}, {"$ref": "near"}], []],
    )
    add_call_refs(
        "math_2d.checkCollisionCircleOneResult",
        {"wo": wo, "near": near},
        [{"$ref": "wo"}, [{"$ref": "near"}], [{"$ref": "near"}]],
    )
    circles = {
        "world_coords": [0, 0],
        "rotation_angle": 0,
        "collision_radius": 30,
        "is_vehicle": False,
        "bounding_circles": [[[0, 0], 4]],
        "name": "circles",
    }
    add_call_refs(
        "math_2d.checkCollisionCircleOneResult",
        {"wo": wo, "circles": circles},
        [{"$ref": "wo"}, [{"$ref": "circles"}], []],
    )
    miss = {
        "world_coords": [0, 0],
        "rotation_angle": 90,
        "collision_radius": 40,
        "is_vehicle": False,
        "bounding_circles": [[[20, 0], 2]],
        "name": "miss",
    }
    add_call_refs(
        "math_2d.checkCollisionCircleOneResult",
        {"wo": {"world_coords": [0, 0], "collision_radius": 5, "name": "self"}, "miss": miss},
        [{"$ref": "wo"}, [{"$ref": "miss"}], []],
    )
    empty_circles = {
        "world_coords": [3, 0],
        "collision_radius": 3,
        "is_vehicle": False,
        "bounding_circles": [],
        "name": "empty",
    }
    add_call_refs(
        "math_2d.checkCollisionCircleOneResult",
        {"wo": wo, "empty": empty_circles},
        [{"$ref": "wo"}, [{"$ref": "empty"}], []],
    )
    add_call_refs(
        "math_2d.checkCollisionCircleCoordsAllResults",
        {"near": near, "far": far, "disabled": disabled},
        [[0, 0], 10, [{"$ref": "near"}, {"$ref": "far"}, {"$ref": "disabled"}], [{"$ref": "far"}]],
    )
    add_call_refs(
        "math_2d.get_collision_half_extents",
        {"wo": {"bounding_circles": [[[2, 0], 1], [[0, 3], 0.5]], "collision_radius": 9}},
        [{"$ref": "wo"}],
    )
    add_call_refs(
        "math_2d.get_collision_half_extents",
        {"wo": {"bounding_circles": [], "collision_radius": 0.2}},
        [{"$ref": "wo"}],
    )
    add_call_refs(
        "math_2d.get_collision_half_extents",
        {"wo": {"bounding_circles": None, "collision_radius": 4}},
        [{"$ref": "wo"}],
    )
    add_call_refs(
        "math_2d.check_collision_bounding_circles",
        {"obj": {"world_coords": [0, 0], "rotation_angle": 0, "bounding_circles": [[[0, 0], 5]]}},
        [[1, 1], {"$ref": "obj"}],
    )
    add_call_refs(
        "math_2d.check_collision_bounding_circles",
        {"obj": {"world_coords": [0, 0], "rotation_angle": 0, "bounding_circles": [[[10, 0], 2]]}},
        [[0, 0], {"$ref": "obj"}],
    )
    add_call_refs(
        "math_2d.randomize_position_and_rotation",
        {"wo": {"world_coords": [10, 20], "rotation_angle": 0, "reset_image": False}},
        [{"$ref": "wo"}, 4],
        seed=15,
        result_from_ref="wo",
    )


SQUAD_DATA = {
    "Rifle": {"faction": "german", "type": "infantry", "cost": 80, "chance_1944": 100, "chance_1945": 100},
    "Rifle camo": {"faction": "german", "type": "infantry", "cost": 80, "chance_1944": 100, "chance_1945": 100},
    "Rifle camo2": {"faction": "german", "type": "infantry", "cost": 80, "chance_1944": 90, "chance_1945": 90},
    "MG": {"faction": "german", "type": "mg", "cost": 120, "chance_1944": 80, "chance_1945": 80},
    "Panzer IV": {"faction": "german", "type": "tank", "cost": 400, "chance_1944": 40, "chance_1945": 30},
    "Pak": {"faction": "german", "type": "towed_antitank", "cost": 150, "chance_1944": 70, "chance_1945": 60},
    "Cmd": {"faction": "german", "type": "command", "cost": 20, "chance_1944": 100, "chance_1945": 100},
    "Scout": {"faction": "german", "type": "recon", "cost": 200, "chance_1944": 30, "chance_1945": 40},
    "Mortar": {"faction": "german", "type": "artillery", "cost": 100, "chance_1944": 50, "chance_1945": 55},
    "Medic": {"faction": "german", "type": "medic", "cost": 40, "chance_1944": 90, "chance_1945": 90},
    "Soviet Rifle": {"faction": "soviet", "type": "infantry", "cost": 70, "chance_1944": 100, "chance_1945": 100},
    "Not Camo": {"faction": "german", "type": "utility", "cost": 60, "chance_1944": 10, "chance_1945": 10},
    "Tiger camo late": {"faction": "german", "type": "tank", "cost": 800, "chance_1944": 5, "chance_1945": 5},
}


def add_battlegroup_cases():
    for name in ("Rifle", "Rifle camo", "Rifle camo2", "Tiger camo late", "Not Camo", "camo", "Rifle camouflage", "MG"):
        add_call("battlegroup.get_camo_base_name", [name])
    add_call("battlegroup.get_camo_groups", [SQUAD_DATA])
    groups = battlegroup.get_camo_groups(SQUAD_DATA)
    add_call("battlegroup.related_squad_names", ["Rifle", groups])
    add_call("battlegroup.related_squad_names", ["Rifle camo2", groups])
    add_call("battlegroup.related_squad_names", ["MG", groups])
    add_call("battlegroup.pick_camo_variant", ["Rifle", groups], seed=1)
    add_call("battlegroup.pick_camo_variant", ["MG", groups], seed=2)
    for funds in (0, 100, 1499, 1500, 3999, 4000, 8000):
        add_call("battlegroup.command_squad_limit", [funds])
        add_call("battlegroup.min_slot_cost", [funds])
    for unit_type in ("infantry", "tank", "command", "artillery", "towed_antitank", "recon", "medic", "utility"):
        add_call("battlegroup.name_share_for_type", [unit_type])
        add_call("battlegroup.accounting_cost", [40, unit_type, 2000])
        add_call("battlegroup.accounting_cost", [40, unit_type, 800])
        add_call("battlegroup.accounting_cost", [500, unit_type, 2000])
    for cat in ("support_infantry", "artillery", "command", "tanks", "infantry"):
        add_call("battlegroup.category_budget_floor", [cat, 2000])
        add_call("battlegroup.category_budget_floor", [cat, 900])
    force = ["Rifle", "Rifle camo", "MG", "Cmd", "Unknown camo"]
    add_call("battlegroup.count_squads_of_type", [force, SQUAD_DATA, "infantry"])
    add_call("battlegroup.count_squads_of_type", [force, SQUAD_DATA, "command"])
    add_call("battlegroup.count_squads_of_type", [force, SQUAD_DATA, "tank"])
    add_call("battlegroup.count_related_squads", [force, "Rifle", groups])
    add_call("battlegroup.count_related_squads", [force, "MG", groups])
    for funds in (0, 100, 1500, 2000, 5000, -10, 2000.9, "800", "nope", None):
        add_call("battlegroup.roll_category_budgets", [funds], seed=4)
        add_call("battlegroup.roll_category_budgets", [funds], seed=9)
    for year in (1944, 1945, 1943, 1950, "1945", "nope", None, 1944.8):
        add_call("battlegroup.soviet_advantage_percent_range", [year])
        add_call("battlegroup.roll_soviet_budget", [1000, year], seed=6)
    add_call("battlegroup.roll_soviet_budget", [0, 1944], seed=1)
    add_call("battlegroup.roll_soviet_budget", [-50, 1945], seed=1)
    add_call("battlegroup.create_random_battlegroup", ["german", 2000, SQUAD_DATA, 1944], seed=1)
    add_call("battlegroup.create_random_battlegroup", ["german", 2000, SQUAD_DATA, 1944], seed=2)
    add_call("battlegroup.create_random_battlegroup", ["german", 800, SQUAD_DATA, 1945], seed=3)
    add_call("battlegroup.create_random_battlegroup", ["soviet", 2500, SQUAD_DATA, 1944], seed=5)
    add_call("battlegroup.create_random_battlegroup", ["german", 0, SQUAD_DATA, 1944], seed=1)
    add({
        "type": "bg_constants",
        "category_share": battlegroup.category_share,
        "category_share_fuzz": {key: list(value) for key, value in battlegroup.category_share_fuzz.items()},
        "soviet_advantage_percent": {str(key): list(value) for key, value in battlegroup.soviet_advantage_percent.items()},
        "towed_gun_limit": battlegroup.towed_gun_limit,
        "vehicle_squad_types": list(battlegroup.vehicle_squad_types),
        "cheap_slot_types": list(battlegroup.cheap_slot_types),
        "gun_squad_types": list(battlegroup.gun_squad_types),
        "towed_gun_types": list(battlegroup.towed_gun_types),
    })


CLASSES = {
    "tactical_order.TacticalOrder": TacticalOrder,
    "vehicle_order.VehicleOrder": VehicleOrder,
    "vehicle_role.VehicleRole": VehicleRole,
    "fire_mission.FireMission": FireMission,
    "map_object.MapObject": MapObject,
    "hit_data.HitData": HitData,
    "ai_none.AINone": AINone,
    "ai_consumable.AIConsumable": AIConsumable,
    "ai_medical.AIMedical": AIMedical,
    "ai_wearable.AIWearable": AIWearable,
    "ai_magazine.AIMagazine": AIMagazine,
    "ai_wheel.AIWheel": AIWheel,
    "ai_battery.AIBattery": AIBattery,
    "ai_optic.AIOptic": AIOptic,
    "ai_container.AIContainer": AIContainer,
    "world_object.WorldObject": WorldObject,
}


def run_script(class_name, args, steps, refs_spec=None):
    refs = build_refs(refs_spec or {})
    obj = CLASSES[class_name](*[resolve(arg, refs) for arg in args])
    for step in steps:
        op = step["op"]
        if op == "call":
            getattr(obj, step["method"])(*[resolve(arg, refs) for arg in step.get("args", [])])
        elif op == "set":
            for key, value in step["values"].items():
                setattr(obj, key, resolve(value, refs))
        elif op == "mutate":
            target = refs[step["ref"]] if "ref" in step else obj
            if "index" in step:
                target[step["index"]] = step["value"]
            else:
                setattr(target, step["attr"], step["value"])
        else:
            raise ValueError(op)
    return obj


def add_script(class_name, args, steps, refs=None, error=None):
    if error:
        try:
            run_script(class_name, args, steps, refs)
        except ZeroDivisionError:
            thrown = "ZeroDivisionError"
        else:
            thrown = None
        add({
            "type": "object_script",
            "class": class_name,
            "args": args,
            "steps": steps,
            "refs": refs,
            "error": error,
            "thrown": thrown,
        })
        return
    obj = run_script(class_name, args, steps, refs)
    add({
        "type": "object_script",
        "class": class_name,
        "args": args,
        "steps": steps,
        "refs": refs,
        "error": None,
        "result": norm(obj),
    })


def add_object_cases():
    add_script("tactical_order.TacticalOrder", [], [])
    add_script("vehicle_order.VehicleOrder", [], [])
    add_script("vehicle_role.VehicleRole", ["driver", None], [])
    add_script("map_object.MapObject", ["german_kar98k", "", [1, 2], 15.5, ["kar98k_magazine"]], [])
    add_script(
        "fire_mission.FireMission",
        [{"$ref": "coords"}, 80, None],
        [{"op": "mutate", "ref": "coords", "index": 0, "value": 99}],
        refs={"coords": [4, 5]},
    )
    hit_object = {"world_coords": [0, 0], "rotation_angle": 90, "name": "pz4"}
    projectile = {
        "world_coords": [0, 12],
        "rotation_angle": 10,
        "ai": {"projectile_type": "pzgr39", "shooter": "gunner", "weapon": "kwk40"},
    }
    add_script(
        "hit_data.HitData",
        [hit_object, projectile, True, "front", 12.26, "hull", "crew killed", 88.2, 40.126],
        [],
    )
    add_script("hit_data.HitData", [hit_object, projectile, False, "left", 0, "turret", "", 10, 2.675], [])
    for class_name, args in (
        ("ai_none.AINone", [None]),
        ("ai_consumable.AIConsumable", [None]),
        ("ai_medical.AIMedical", [None]),
        ("ai_wearable.AIWearable", [None]),
        ("ai_magazine.AIMagazine", [None]),
        ("ai_wheel.AIWheel", [None]),
        ("ai_battery.AIBattery", [None]),
        ("ai_optic.AIOptic", [None]),
    ):
        add_script(class_name, args, [])
    add_script(
        "ai_battery.AIBattery",
        [None],
        [
            {"op": "call", "method": "discharge", "args": [10]},
            {"op": "call", "method": "discharge", "args": [100]},
            {"op": "set", "values": {"health": 0.5, "state_of_charge": 10}},
            {"op": "call", "method": "recharge", "args": [100]},
        ],
    )
    add_script(
        "ai_optic.AIOptic",
        [None],
        [
            {"op": "set", "values": {"magnification": 4, "optical_quality": 1.2, "close_range_penalty": 0.25, "field_of_view": 12}},
            {"op": "call", "method": "get_effective_power", "args": []},
            {"op": "call", "method": "get_dispersion_multiplier", "args": [100]},
            {"op": "call", "method": "get_dispersion_multiplier", "args": [499]},
            {"op": "call", "method": "get_dispersion_multiplier", "args": [500]},
            {"op": "call", "method": "get_dispersion_multiplier", "args": [1200]},
        ],
    )
    # get_dispersion_multiplier's return value is not stored on the object.
    # Record it with a dedicated call path by invoking and stashing on the instance.
    optic = AIOptic(None)
    optic.magnification = 4
    optic.optical_quality = 1.2
    optic.close_range_penalty = 0.25
    optic.saved = [
        optic.get_effective_power(),
        optic.get_dispersion_multiplier(100),
        optic.get_dispersion_multiplier(499),
        optic.get_dispersion_multiplier(500),
        optic.get_dispersion_multiplier(1200),
    ]
    add({
        "type": "optic_numbers",
        "saved": norm(optic.saved),
    })
    add_script(
        "ai_optic.AIOptic",
        [None],
        [{"op": "call", "method": "get_dispersion_multiplier", "args": [800]}],
        error="ZeroDivisionError",
    )
    owner = {"name": "crate", "world_coords": [5, 6], "world": {"time_passed_seconds": 1}}
    add_script(
        "ai_container.AIContainer",
        [owner],
        [
            {"op": "set", "values": {"punctured": True, "container_integrity": 0.5}},
            {"op": "call", "method": "event_add_inventory", "args": [{"is_liquid": True, "is_solid": False, "name": "water", "volume": 10}]},
            {"op": "call", "method": "update", "args": []},
            {"op": "call", "method": "event_add_inventory", "args": [{"is_liquid": True, "is_solid": False, "name": "water", "volume": 2}]},
            {"op": "call", "method": "event_add_inventory", "args": [{"is_liquid": False, "is_solid": True, "name": "bandage", "volume": 1}]},
            {"op": "call", "method": "update", "args": []},
        ],
    )
    # remove uses identity, so the same object has to be added and removed
    container_owner = SimpleNamespace(name="can", world_coords=[1, 2], world=SimpleNamespace(time_passed_seconds=0.25))
    container = AIContainer(container_owner)
    item = SimpleNamespace(is_liquid=False, is_solid=True, name="spanner", world_coords=[0, 0])
    container.event_add_inventory(item)
    container.event_remove_inventory(item)
    add({
        "type": "container_remove",
        "inventory_len": len(container.inventory),
        "item_coords": norm(item.world_coords),
        "owner_coords": [1, 2],
    })


def add_name_cases():
    german = ["Anna Schmidt", "Bruno Weber", "Clara Klein"]
    soviet = ["Ivan Petrov", "Olga Ivanova"]
    polish = ["Jan Kowalski", "Anna Nowak", "Piotr Wisniewski"]
    calls = ["german", "german", "german", "german", "soviet", "polish", "civilian", "polish", "civilian"]
    _name_ns["german_names"] = list(german)
    _name_ns["soviet_names"] = list(soviet)
    _name_ns["polish_names"] = list(polish)
    _name_ns["german_draw"] = []
    _name_ns["soviet_draw"] = []
    _name_ns["polish_draw"] = []
    random.seed(21)
    result = [_name_ns["get_name"](ethnicity) for ethnicity in calls]
    add({
        "type": "name_pool",
        "seed": 21,
        "german": german,
        "soviet": soviet,
        "polish": polish,
        "calls": calls,
        "result": result,
    })


def add_radio_case():
    world_radio.reset_world_radio()

    class Recorder:
        def __init__(self):
            self.ai = self
            self.messages = []

        def receive_message(self, message):
            self.messages.append(message)

    radio_a = Recorder()
    radio_b = Recorder()
    world_radio.add_radio(100, radio_a)
    world_radio.add_radio(100, radio_b)
    world_radio.send_message(100, "both")
    # moving a radio drops it from the previous channel and leaves that list in place
    world_radio.add_radio(200, radio_a)
    world_radio.send_message(100, "only-b")
    world_radio.send_message(200, "only-a")
    world_radio.remove_radio(radio_b)
    world_radio.send_message(100, "nobody")
    add({
        "type": "world_radio",
        "a": list(radio_a.messages),
        "b": list(radio_b.messages),
        "channels_after": {str(key): len(value) for key, value in world_radio.channels.items()},
    })


def add_log_and_constants():
    log.data_log.clear()
    log.add_data("error", "hello, world", False)
    entry = log.data_log[-1]
    add({"type": "log_add", "classification": "error", "data": "hello, world", "print": False, "result": norm(entry)})
    rows = [
        {"classification": "error", "data": "hello, world"},
        {"classification": "info", "data": "plain"},
    ]
    buf = io.StringIO()
    writer = csv.DictWriter(buf, fieldnames=list(rows[0].keys()))
    writer.writeheader()
    writer.writerows(rows)
    add({"type": "csv", "rows": rows, "expected": buf.getvalue()})
    marker = object()
    wrapped = register_object("parity_widget")(marker)
    add({
        "type": "registry",
        "key": "parity_widget",
        "returned_same": wrapped is marker,
        "stored": OBJECT_REGISTRY.get("parity_widget") is marker,
    })
    add({
        "type": "constants",
        "currencies": global_finance.currencies,
        "commodities": global_finance.commodities,
        "GRAVITY": math_2d.GRAVITY,
    })
    add({
        "type": "enum",
        "result": [[member.name, member.value] for member in VehicleCrewAction],
    })
    original = [[1, [2, 3]], {"k": [4]}]
    cloned = copy.deepcopy(original)
    original[0][1][0] = 99
    original[1]["k"].append(5)
    add({"type": "deepcopy", "result": norm(cloned)})
    shallow = copy.copy(original)
    original.append("tail")
    add({
        "type": "copy_shallow",
        "shared_inner": shallow[0] is original[0],
        "length": len(shallow),
    })


def add_chunk2_cases():
    for ethnicity in ("german", "soviet", "polish"):
        add_call("name_gen.generate_names", [ethnicity])
    row = penetration.projectile_data["9mm_124"]
    add({
        "type": "projectile_row",
        "name": "9mm_124",
        "diameter": row["diameter"],
        "contact_effect": row["contact_effect"],
        "zero": row["0"],
        "at_500": row["500"],
        "at_5000": row["5000"],
    })
    for args in (
        (0, 7.9), (0.4, 8), (10, 20), (80, 0), (5, -1), (1.25, 1),
    ):
        add_call("penetration.plate_throws_fragments", list(args))
    for args in ((100, 80), (10, 0), (0, 40), (90, 30)):
        add_call("penetration.overmatch_ratio", list(args))
    add_call("penetration.join_hit_result", ["", None])
    add_call("penetration.join_hit_result", ["", ""])
    add_call("penetration.join_hit_result", ["", "crew"])
    add_call("penetration.join_hit_result", ["penetrated", "crew"])
    for name in ("9mm_124", "9mm_115"):
        add_call("penetration.bursts_on_contact", [name])
    # pick one round of each contact effect that exists
    seen = set()
    for name, info in penetration.projectile_data.items():
        effect = info["contact_effect"]
        if effect in seen:
            continue
        seen.add(effect)
        add_call("penetration.bursts_on_contact", [name])
        if len(seen) >= 4:
            break
    add_call("penetration.evaluate_spaced_armor", ["9mm_124", 40, 0], seed=2)
    add_call("penetration.evaluate_spaced_armor", ["9mm_124", 40, 8], seed=2)
    add_call("penetration.evaluate_spaced_armor", ["9mm_124", 40, 8], seed=7)
    add_call("penetration.perforation_fragment_attempts", [2, 9, 40, 80], seed=3)
    add_call("penetration.perforation_fragment_attempts", [40, 75, 90, 80], seed=3)
    add_call("penetration.perforation_fragment_attempts", [40, 75, 200, 80], seed=4)
    proj = {
        "ai": {
            "projectile_type": "9mm_124",
            "flightTime": 1.25,
            "maxTime": 4,
        }
    }
    for distance, side, angle, armor in (
        (0, "front", 180, [8, 0, 0]),
        (250, "front", 170, [8, 30, 0]),
        (800, "right", 90, [20, 10, 5]),
        (4999, "rear", 10, [8, 0, 0]),
        (-4, "left", 270, [8, 0, 0]),
        (6000, "front", 180, [8, 0, 0]),
    ):
        add_call_refs(
            "penetration.calculate_penetration",
            {"proj": proj},
            [{"$ref": "proj"}, distance, "steel", armor, side, angle],
            seed=5,
        )
    add_call_refs(
        "penetration.calculate_penetration",
        {"proj": proj},
        [{"$ref": "proj"}, 5000, "steel", [8, 0, 0], "front", 180],
        seed=1,
        throws="KeyError",
    )
    add_call_refs(
        "penetration.projectile_diameter",
        {"proj": proj},
        [{"$ref": "proj"}],
    )
    add_call_refs(
        "penetration.is_internal_burst",
        {"proj": proj},
        [{"$ref": "proj"}],
    )
    add_call_refs(
        "penetration.is_explosive",
        {"proj": proj},
        [{"$ref": "proj"}],
    )
    human = {"is_building": False, "is_human": True}
    building = {"is_building": True, "is_human": False}
    neither = {"is_building": False, "is_human": False}
    add_call_refs(
        "penetration.check_passthrough",
        {"proj": proj, "human": human, "building": building, "neither": neither},
        [{"$ref": "proj"}, {"$ref": "human"}],
        seed=8,
    )
    add_call_refs(
        "penetration.check_passthrough",
        {"proj": proj, "building": building},
        [{"$ref": "proj"}, {"$ref": "building"}],
        seed=8,
    )
    add_call_refs(
        "penetration.check_passthrough",
        {"proj": proj, "neither": neither},
        [{"$ref": "proj"}, {"$ref": "neither"}],
        seed=8,
    )
    world = SimpleNamespace(add_queue=[], remove_queue=[])
    random.seed(3)
    spawned = world_builder.spawn_object(world, [10, 20], "coffee_grinder", False)
    random.seed(4)
    spawned_live = world_builder.spawn_object(world, [1, 2], "coffee_grinder", True)
    random.seed(11)
    grinder = world_builder.spawn_object(world, [8, 9], "coffee_grinder", False)
    beans = SimpleNamespace(name="coffee_beans", volume=1.5, weight=0.2)
    random.seed(12)
    ground = grinder.ai.grind(beans)
    unknown = grinder.ai.grind(SimpleNamespace(name="rock"))

    def snap(obj):
        return {
            "name": obj.name,
            "rotation_angle": obj.rotation_angle,
            "world_builder_identity": obj.world_builder_identity,
            "world_coords": list(obj.world_coords),
            "no_update": obj.no_update,
            "minimum_visible_scale": obj.minimum_visible_scale,
            "render_level": obj.render_level,
            "volume": obj.volume,
            "weight": obj.weight,
        }

    add({
        "type": "coffee_cycle",
        "spawned": snap(spawned),
        "live_queue": len(world.add_queue),
        "live_rotation": spawned_live.rotation_angle,
        "ground": snap(ground),
        "unknown_is_null": unknown is None,
    })
    wob = WorldObject(None, ["img"], AINone)
    wob.altitude = 250
    wob.world = SimpleNamespace(time_passed_seconds=0.5)
    wob.update()
    add({
        "type": "world_object_physics",
        "altitude": wob.altitude,
        "render_level": wob.render_level,
        "scale_modifier": wob.scale_modifier,
        "reset_image": wob.reset_image,
    })


def main():
    register_calls()
    # checkCollision is not in the plain call map until now
    CALLS["math_2d.checkCollisionCircleOneResult"] = math_2d.checkCollisionCircleOneResult
    CALLS["math_2d.checkCollisionCircleCoordsAllResults"] = math_2d.checkCollisionCircleCoordsAllResults
    CALLS["math_2d.get_collision_half_extents"] = math_2d.get_collision_half_extents
    CALLS["math_2d.check_collision_bounding_circles"] = math_2d.check_collision_bounding_circles
    CALLS["math_2d.randomize_position_and_rotation"] = math_2d.randomize_position_and_rotation
    add_random_script()
    add_math_cases()
    add_collision_cases()
    add_battlegroup_cases()
    add_object_cases()
    add_name_cases()
    add_radio_case()
    add_log_and_constants()
    add_chunk2_cases()
    out_dir = ROOT / "test" / "fixtures"
    out_dir.mkdir(parents=True, exist_ok=True)
    dest = out_dir / "parity.json"
    dest.write_text(json.dumps({"cases": CASES}, indent=2) + "\n", encoding="utf-8")
    print("wrote %s (%d cases)" % (dest, len(CASES)))


if __name__ == "__main__":
    main()
