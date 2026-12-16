"""Spawn the chunk-3A object definitions in Python and write parity fixtures.

The Node test in test/chunk_3a_object_defs.test.ts reads
test/fixtures/chunk_3a_objects.json and spawns the same types through the
TypeScript world_builder. Each case is seeded on its own so a definition's
random calls do not depend on the others.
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

FOLDERS = [
    "batteries",
    "buildings",
    "components",
    "consumables",
    "containers",
    "effects",
    "human_wearable",
    "optics",
    "radio",
    "terrain",
    "vehicle_engines",
]
# AI modules these defs need are not small leaves (they import world_builder
# and call spawn helpers this chunk does not port).
SKIP_FILES = {
    "components/projectile.py",
    "terrain/german_field_shovel.py",
    "terrain/german_folding_shovel.py",
}
# Ported, but create() spawns weapon defs that are outside this chunk.
SPAWN_SKIP = {"crate_mp40"}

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
    names = []
    base = ROOT / "code" / "engine" / "object_defs"
    for folder in FOLDERS:
        for path in sorted((base / folder).glob("*.py")):
            rel = folder + "/" + path.name
            if rel in SKIP_FILES:
                continue
            text = path.read_text(encoding="utf-8")
            marker = '@register_object("'
            start = text.index(marker) + len(marker)
            end = text.index('")', start)
            names.append(text[start:end])
    return names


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
        if name in SPAWN_SKIP:
            continue
        seed = 91000 + index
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
    payload = {
        "registered": names,
        "spawn_skipped": sorted(SPAWN_SKIP),
        "list_consumables": list(world_builder.list_consumables),
        "list_household_items": list(world_builder.list_household_items),
        "cases": cases,
    }
    dest = ROOT / "test" / "fixtures" / "chunk_3a_objects.json"
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text(json.dumps(payload), encoding="utf-8")
    print("wrote %s cases (%s registered)" % (len(cases), len(names)))


if __name__ == "__main__":
    main()
