"""Spawn every human object definition and write parity fixtures.

The Node test in test/chunk_4b_objects.test.ts reads
test/fixtures/chunk_4b_humans.json and spawns the same types through the
TypeScript world_builder. Each case is seeded on its own so one definition's
random calls do not leak into the next.
"""

import json
import os
import random
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "code"))
os.chdir(ROOT / "code")

import engine.name_gen as name_gen
import engine.world_builder as world_builder
from engine.world_object import WorldObject

HUMAN_ROOT = ROOT / "code/engine/object_defs/humans"

IS_FLAGS = [
    "is_player",
    "is_human",
    "is_vehicle",
    "is_airplane",
    "is_gun",
    "is_gun_magazine",
    "is_grenade",
    "is_handheld_antitank",
    "is_throwable",
    "is_radio",
    "is_large_human_pickup",
    "is_container",
    "is_ammo_container",
    "is_projectile",
    "is_consumable",
    "is_medical",
    "is_particle_effect",
    "is_turret",
    "is_rotor",
    "is_towable",
    "is_building",
    "is_map_pointer",
    "is_furniture",
    "is_ground_texture",
    "is_body",
    "is_vehicle_wreck",
    "is_hit_marker",
    "is_liquid",
    "is_solid",
    "is_gas",
    "is_melee",
    "is_gun_mag_carrier",
    "is_wearable",
]


class SpawnWorld(object):
    def __init__(self):
        self.add_queue = []
        self.remove_queue = []
        self.world_seconds = 0


def registry_names():
    names = []
    for path in sorted(HUMAN_ROOT.rglob("*.py")):
        text = path.read_text(encoding="utf-8")
        marker = '@register_object("'
        start = 0
        while True:
            at = text.find(marker, start)
            if at < 0:
                break
            at += len(marker)
            end = text.index('")', at)
            names.append(text[at:end])
            start = end
    return names


def norm(value, seen):
    if isinstance(value, WorldObject):
        return snap(value, seen)
    if value is None or isinstance(value, (bool, str)):
        return value
    if isinstance(value, int) and not isinstance(value, bool):
        return value
    if isinstance(value, float):
        return value
    if isinstance(value, tuple):
        return [norm(item, seen) for item in value]
    if isinstance(value, list):
        return [norm(item, seen) for item in value]
    if isinstance(value, dict):
        return {str(key): norm(item, seen) for key, item in value.items()}
    if isinstance(value, set):
        return {"_set": [norm(item, seen) for item in value]}
    if callable(value):
        return {"_callable": getattr(value, "__name__", "fn")}
    if hasattr(value, "__dict__"):
        return {"_class": type(value).__name__}
    raise TypeError("cannot normalize %r (%s)" % (value, type(value)))


def snap(obj, seen=None):
    if seen is None:
        seen = {}
    marker = id(obj)
    if marker in seen:
        return {"_cycle": obj.world_builder_identity or obj.name}
    seen[marker] = True
    ai = {}
    for key, value in vars(obj.ai).items():
        if key == "owner":
            continue
        if key == "task_map" and isinstance(value, dict):
            ai["task_map"] = sorted(value.keys())
            continue
        if key == "inventory" and isinstance(value, list):
            ai["inventory"] = [snap(item, seen) for item in value]
            continue
        if isinstance(value, WorldObject):
            ai[key] = snap(value, seen)
            continue
        ai[key] = norm(value, seen)
    return {
        "name": obj.name,
        "description": obj.description,
        "world_builder_identity": obj.world_builder_identity,
        "image_list": list(obj.image_list),
        "weight": obj.weight,
        "volume": obj.volume,
        "rotation_angle": obj.rotation_angle,
        "minimum_visible_scale": obj.minimum_visible_scale,
        "no_update": obj.no_update,
        "no_save": obj.no_save,
        "collision": obj.collision,
        "collision_radius": obj.collision_radius,
        "render_level": obj.render_level,
        "static_render_level": obj.static_render_level,
        "world_coords": list(obj.world_coords),
        "large_pickup_offset": list(obj.large_pickup_offset),
        "bounding_circles": norm(obj.bounding_circles, seen),
        "default_scale": getattr(obj, "default_scale", None),
        "is_flags": {flag: getattr(obj, flag) for flag in IS_FLAGS},
        "ai_class": type(obj.ai).__name__,
        "ai": ai,
    }


def reset_name_pools():
    # Import shuffled the pools with whatever entropy was current. Both
    # sides refill from the same seed so pop() yields the same names.
    random.seed(44001)
    del name_gen.german_draw[:]
    del name_gen.soviet_draw[:]
    del name_gen.polish_draw[:]
    name_gen.refill(name_gen.german_draw, name_gen.german_names)
    name_gen.refill(name_gen.soviet_draw, name_gen.soviet_names)
    name_gen.refill(name_gen.polish_draw, name_gen.polish_names)


def main():
    names = registry_names()
    reset_name_pools()
    cases = []
    for index, name in enumerate(names):
        seed = 44000 + index * 17
        random.seed(seed)
        world = SpawnWorld()
        try:
            spawned = world_builder.spawn_object(world, [12, 34], name, False)
        except Exception as exc:
            raise RuntimeError("python spawn failed for %s" % name) from exc
        if spawned is None:
            raise RuntimeError("python spawn returned None for %s" % name)
        cases.append({
            "type": name,
            "seed": seed,
            "coords": [12, 34],
            "result": snap(spawned),
        })
        print("spawned", name)
    payload = {"registered": names, "cases": cases}
    dest = ROOT / "test" / "fixtures" / "chunk_4b_humans.json"
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text(json.dumps(payload), encoding="utf-8")
    print("wrote %s cases bytes %s" % (len(cases), dest.stat().st_size))


if __name__ == "__main__":
    main()
