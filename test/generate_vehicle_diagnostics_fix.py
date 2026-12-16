"""Fixture for the vehicle diagnostics hit list.

load_main_screen builds the recent-hit lines with list.extend. This runs
that Python path and writes the lines. The Node test rebuilds the same
vehicle from the spec in the fixture and compares.

A spawned Panzer IV is also opened on every diagnostics page. That result
is recorded so a Python crash is visible, and it is not required for the
line comparison.
"""

import json
import os
import traceback
from pathlib import Path
from types import SimpleNamespace

ROOT = Path(__file__).resolve().parents[1]
os.environ.setdefault("SDL_VIDEODRIVER", "dummy")
os.chdir(ROOT / "code")

import sys
sys.path.insert(0, str(ROOT / "code"))

from engine.vehicle_diagnostics import VehicleDiagnostics

OUT = ROOT / "test" / "fixtures" / "vehicle_diagnostics_fix.json"


def hit(penetrated, penetration_value, projectile_name):
    return {
        "penetrated": penetrated,
        "penetration_value": penetration_value,
        "distance": 400.5,
        "projectile_name": projectile_name,
        "armor_value": 80,
        "hit_side": "front",
        "hit_compartment": "hull",
        "result": "crew" if penetrated else "bounce",
        "rotation_offset": 15,
        "position_offset": [4.0, -2.0],
    }


def base_spec(hits):
    # Shared with the Node test. Only the hit list changes between cases.
    return {
        "name": "Panzer IV Ausf. G",
        "image_list": ["panzer_iv_g_chassis"],
        "image_index": 0,
        "image_rotation_offset": [0, 0],
        "world_coords": [10.0, 20.0],
        "vehicle_disabled": False,
        "vehicle_armor": {"front": [80, 14, 0], "side": [30, 0, 0]},
        "passenger_compartment_armor": {"front": [80, 11, 0]},
        "turrets": [{
            "name": "turret",
            "render": True,
            "image_list": ["panzer_iv_g_turret"],
            "image_index": 0,
            "image_rotation_offset": [1, -2],
            "turret_rotation": 15,
            "position_offset": [2.0, 3.0],
            "turret_jammed": False,
            "weapon_name": "7.5 cm KwK",
            "weapon_damaged": False,
        }],
        "wheels": {
            "front_left": [{"damaged": True, "destroyed": False}],
            "front_right": [{"damaged": False, "destroyed": True}],
            "rear_left": [{"damaged": False, "destroyed": False}],
            "rear_right": [],
        },
        "engines": [{"damaged": True}],
        "fuel_tanks": [
            {
                "name": "hull tank",
                "punctured": True,
                "contaminated": False,
                "inventory": [{"name": "gas_80_octane", "volume": 40}],
            },
            {
                "name": "empty tank",
                "punctured": False,
                "contaminated": True,
                "inventory": [],
            },
            {
                "name": "diesel tank",
                "punctured": False,
                "contaminated": False,
                "inventory": [{"name": "diesel_fuel", "volume": 12.5}],
            },
        ],
        "hits": hits,
    }


def build_vehicle(spec):
    def wheel(row):
        return SimpleNamespace(ai=SimpleNamespace(
            damaged=row["damaged"], destroyed=row["destroyed"]
        ))

    turrets = []
    for turret in spec["turrets"]:
        turrets.append(SimpleNamespace(
            name=turret["name"],
            render=turret["render"],
            image_list=list(turret["image_list"]),
            image_index=turret["image_index"],
            image_rotation_offset=list(turret["image_rotation_offset"]),
            ai=SimpleNamespace(
                turret_rotation=turret["turret_rotation"],
                position_offset=list(turret["position_offset"]),
                turret_jammed=turret["turret_jammed"],
                primary_weapon=SimpleNamespace(
                    name=turret["weapon_name"],
                    ai=SimpleNamespace(damaged=turret["weapon_damaged"]),
                ),
            ),
        ))

    fuel_tanks = []
    for tank in spec["fuel_tanks"]:
        fuel_tanks.append(SimpleNamespace(
            name=tank["name"],
            ai=SimpleNamespace(
                punctured=tank["punctured"],
                contaminated=tank["contaminated"],
                inventory=[
                    SimpleNamespace(name=item["name"], volume=item["volume"])
                    for item in tank["inventory"]
                ],
            ),
        ))

    wheels = spec["wheels"]
    ai = SimpleNamespace(
        vehicle_disabled=spec["vehicle_disabled"],
        vehicle_armor=dict(spec["vehicle_armor"]),
        passenger_compartment_armor=dict(spec["passenger_compartment_armor"]),
        turrets=turrets,
        collision_log=[SimpleNamespace(**row) for row in spec["hits"]],
        front_left_wheels=[wheel(row) for row in wheels["front_left"]],
        front_right_wheels=[wheel(row) for row in wheels["front_right"]],
        rear_left_wheels=[wheel(row) for row in wheels["rear_left"]],
        rear_right_wheels=[wheel(row) for row in wheels["rear_right"]],
        engines=[
            SimpleNamespace(ai=SimpleNamespace(damaged=row["damaged"]))
            for row in spec["engines"]
        ],
        fuel_tanks=fuel_tanks,
    )
    return SimpleNamespace(
        name=spec["name"],
        image_list=list(spec["image_list"]),
        image_index=spec["image_index"],
        image_rotation_offset=list(spec["image_rotation_offset"]),
        world_coords=list(spec["world_coords"]),
        ai=ai,
    )


def main_lines(spec):
    diag = VehicleDiagnostics()
    diag.load(build_vehicle(spec), [640, 360])
    return [row[0] for row in diag.text_queue]


def panzer_pages():
    # Same action as the menu: open diagnostics on a Panzer IV and walk
    # every page. Python list.extend is native, so this should not throw.
    import random
    random.seed(1)
    from engine.world import World
    import engine.world_builder as world_builder

    world = World()
    vehicle = world_builder.spawn_object(
        world, [0, 0], "german_panzer_iv_ausf_g", False
    )
    player = world_builder.spawn_object(world, [0, 0], "german_soldier", False)
    world.player = player
    vehicle.ai.collision_log.append(SimpleNamespace(
        penetrated=True,
        penetration_value=90,
        distance=100,
        projectile_name="AP",
        armor_value=80,
        hit_side="front",
        hit_compartment="hull",
        result="crew",
        rotation_offset=10,
        position_offset=[1.0, 0.0],
    ))
    diag = VehicleDiagnostics()
    diag.load(vehicle, [640, 360])
    pages = {"1": [row[0] for row in diag.text_queue]}
    for key in ("2", "3", "4", "5"):
        diag.handle_keydown(key)
        pages[key] = [row[0] for row in diag.text_queue]
    return {
        "ok": True,
        "error": None,
        "counts": {key: len(pages[key]) for key in pages},
        "headers": {key: pages[key][:4] for key in pages},
    }


def main():
    both = []
    both.append(hit(True, 5, "light AP"))
    both.append(hit(True, 20, "heavy AP"))
    both.append(hit(False, 1, "small HE"))
    both.append(hit(False, 8, "medium HE"))
    both.append(hit(False, 3, "splinter"))

    filled = [hit(True, value, "AP " + str(value)) for value in range(1, 13)]
    filled.append(hit(False, 50, "should be hidden"))

    cases = []
    for name, hits in (
        ("empty", []),
        ("both_extends", both),
        ("penetrated_fills_the_list", filled),
    ):
        spec = base_spec(hits)
        cases.append({
            "name": name,
            "spec": spec,
            "lines": main_lines(spec),
        })

    panzer = {"ok": False, "error": None}
    try:
        panzer = panzer_pages()
    except Exception:
        panzer = {"ok": False, "error": traceback.format_exc()}

    data = {"screen_center": [640, 360], "cases": cases, "python_panzer": panzer}
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(data), encoding="utf-8")
    print("wrote", OUT)
    if panzer.get("ok"):
        print("python panzer pages", panzer["counts"])
    else:
        print("python panzer FAILED")
        print(panzer.get("error"))


if __name__ == "__main__":
    main()
