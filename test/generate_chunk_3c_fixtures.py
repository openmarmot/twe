"""Spawn the chunk-3C weapon and projectile definitions and write parity fixtures.

The Node test in test/chunk_3c_object_defs.test.ts reads
test/fixtures/chunk_3c_objects.json and spawns the same types through the
TypeScript world_builder. Each case is seeded on its own so a definition's
random calls do not depend on the others.

crate_mp40 is included here. Chunk 3A registered it but could not spawn it,
because create() builds mp40 guns and magazines.
"""

import json
import os
import random
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "code"))
os.chdir(ROOT / "code")

import engine.world_builder as world_builder
from engine.world_object import WorldObject

EXTRA = [
    ROOT / "code/engine/object_defs/components/projectile.py",
    ROOT / "code/engine/object_defs/terrain/german_field_shovel.py",
    ROOT / "code/engine/object_defs/terrain/german_folding_shovel.py",
]
WEAPON_ROOT = ROOT / "code/engine/object_defs/weapons"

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


def registry_names():
    paths = list(EXTRA)
    paths += sorted(WEAPON_ROOT.rglob("*.py"))
    names = []
    for path in paths:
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
    names.append("crate_mp40")
    return names


def norm(value):
    if isinstance(value, WorldObject):
        return snap(value)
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
        return {str(key): norm(item) for key, item in value.items()}
    raise TypeError("cannot normalize %r (%s)" % (value, type(value)))


def snap(obj):
    ai = {}
    for key, value in vars(obj.ai).items():
        if key == "owner":
            continue
        if key == "task_map":
            ai["task_map"] = sorted(value.keys())
            continue
        if key == "inventory":
            ai["inventory"] = [snap(item) for item in value]
            continue
        if isinstance(value, WorldObject):
            ai[key] = snap(value)
            continue
        ai[key] = norm(value)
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
        "bounding_circles": norm(obj.bounding_circles),
        "default_scale": getattr(obj, "default_scale", None),
        "is_flags": {flag: getattr(obj, flag) for flag in IS_FLAGS},
        "ai_class": type(obj.ai).__name__,
        "ai": ai,
    }


def main():
    names = registry_names()
    cases = []
    for index, name in enumerate(names):
        seed = 93000 + index
        random.seed(seed)
        try:
            spawned = world_builder.spawn_object(None, [30, 40], name, False)
        except Exception as exc:
            raise RuntimeError("python spawn failed for %s" % name) from exc
        if spawned is None:
            raise RuntimeError("python spawn returned None for %s" % name)
        cases.append({
            "type": name,
            "seed": seed,
            "coords": [30, 40],
            "result": snap(spawned),
        })
        print("spawned", name)
    payload = {
        "registered": names,
        "cases": cases,
    }
    dest = ROOT / "test" / "fixtures" / "chunk_3c_objects.json"
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text(json.dumps(payload), encoding="utf-8")
    print("wrote %s cases (%s registered) bytes %s" % (len(cases), len(names), dest.stat().st_size))


if __name__ == "__main__":
    main()
