"""Spawn every vehicle object definition and write parity fixtures.

The Node test in test/chunk_4a_object_defs.test.ts reads
test/fixtures/chunk_4a_objects.json and spawns the same types through the
TypeScript world_builder. Each case is seeded on its own.

Turrets are spawned into the world (spawn=True) from inside create(), so the
world argument is a stand-in with an add_queue. world.py is not ported.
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

import engine.world_builder as world_builder
from engine.vehicle_role import VehicleRole
from engine.world_object import WorldObject

VEHICLE_ROOT = ROOT / "code/engine/object_defs/vehicles"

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
    for path in sorted(VEHICLE_ROOT.rglob("*.py")):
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


class Snapper(object):
    def __init__(self):
        self.ids = {}
        self.next_id = 0

    def ref(self, obj):
        key = id(obj)
        if key in self.ids:
            return {"_ref": self.ids[key]}
        self.ids[key] = self.next_id
        self.next_id += 1
        return None

    def norm(self, value):
        if isinstance(value, WorldObject):
            return self.snap(value)
        if isinstance(value, VehicleRole):
            return self.snap_role(value)
        if value is None or isinstance(value, (bool, str)):
            return value
        if isinstance(value, int) and not isinstance(value, bool):
            return value
        if isinstance(value, float):
            return value
        if isinstance(value, tuple):
            return [self.norm(item) for item in value]
        if isinstance(value, list):
            return [self.norm(item) for item in value]
        if isinstance(value, dict):
            out = {}
            for key in sorted(value.keys(), key=lambda item: str(item)):
                out[str(key)] = self.norm(value[key])
            return out
        raise TypeError("cannot normalize %r (%s)" % (value, type(value)))

    def snap_role(self, role):
        existing = self.ref(role)
        if existing is not None:
            return existing
        return {
            "_class": "VehicleRole",
            "role_name": role.role_name,
            "is_driver": role.is_driver,
            "is_gunner": role.is_gunner,
            "is_assistant_gunner": role.is_assistant_gunner,
            "is_radio_operator": role.is_radio_operator,
            "is_commander": role.is_commander,
            "is_passenger": role.is_passenger,
            "role_occupied": role.role_occupied,
            "seat_visible": role.seat_visible,
            "seat_rotates_with_turret": role.seat_rotates_with_turret,
            "seat_rotation": role.seat_rotation,
            "seat_offset": [role.seat_offset[0], role.seat_offset[1]],
            "vehicle": self.norm(role.vehicle),
            "turret": self.norm(role.turret),
            "radio": self.norm(role.radio),
            "human": self.norm(role.human),
        }

    def snap(self, obj):
        existing = self.ref(obj)
        if existing is not None:
            return existing
        ai = {}
        for key in sorted(vars(obj.ai).keys()):
            if key == "owner":
                continue
            value = getattr(obj.ai, key)
            if key == "task_map":
                ai["task_map"] = sorted(value.keys())
                continue
            ai[key] = self.norm(value)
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
            "bounding_circles": self.norm(obj.bounding_circles),
            "default_scale": getattr(obj, "default_scale", None),
            "drag_coefficient": obj.drag_coefficient,
            "frontal_area": obj.frontal_area,
            "altitude": obj.altitude,
            "heading": list(obj.heading),
            "is_flags": {flag: getattr(obj, flag) for flag in IS_FLAGS},
            "ai_class": type(obj.ai).__name__,
            "ai": ai,
        }


def main():
    names = registry_names()
    cases = []
    for index, name in enumerate(names):
        seed = 44000 + index
        random.seed(seed)
        world = SimpleNamespace(add_queue=[], remove_queue=[])
        try:
            spawned = world_builder.spawn_object(world, [30, 40], name, False)
        except Exception as exc:
            raise RuntimeError("python spawn failed for %s" % name) from exc
        if spawned is None:
            raise RuntimeError("python spawn returned None for %s" % name)
        cases.append({
            "type": name,
            "seed": seed,
            "coords": [30, 40],
            "result": Snapper().snap(spawned),
        })
        print("spawned", name)
    payload = {
        "registered": names,
        "cases": cases,
    }
    dest = ROOT / "test" / "fixtures" / "chunk_4a_objects.json"
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text(json.dumps(payload), encoding="utf-8")
    print("wrote %s cases (%s registered) bytes %s" % (len(cases), len(names), dest.stat().st_size))


if __name__ == "__main__":
    main()
