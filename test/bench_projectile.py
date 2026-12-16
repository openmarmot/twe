"""Time AIProjectile.update, including the collision scan it calls.

Writes test/fixtures/bench_projectile_py.json. test/bench_projectile.ts times
the same calls. Iteration counts must match. Warm-up is not counted.

The collision check is the one world.check_collision_return_object delegates
to: math_2d.checkCollisionCircleOneResult. world.py itself is not ported.
"""

import json
import os
import sys
import time
from pathlib import Path
from types import SimpleNamespace

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "code"))
os.chdir(ROOT / "code")

import engine.math_2d as math_2d
import engine.world_builder  # load first so the world_builder/ai_projectile cycle finishes
from ai.ai_projectile import AIProjectile
from engine.world_object import WorldObject

WARMUP = 2000
N = 20000


class BenchWorld(object):
    def __init__(self):
        self.time_passed_seconds = 0.02
        self.add_queue = []
        self.remove_queue = []

    def check_collision_return_object(self, collider, ignore_list, objects, consider_prone=False):
        return math_2d.checkCollisionCircleOneResult(collider, objects, ignore_list)


def make_projectile(objects):
    world = BenchWorld()
    owner = WorldObject(world, ["projectile"], AIProjectile)
    owner.world_coords = [0.0, 0.0]
    owner.heading = [1.0, 0.0]
    owner.rotation_angle = 90.0
    owner.collision_radius = 4
    owner.grid_square = SimpleNamespace(wo_objects_projectile_collision=objects)
    owner.ai.speed = 500
    owner.ai.maxTime = 1.0e9
    owner.ai.projectile_type = "9mm_124"
    owner.ai.weapon = SimpleNamespace(is_gun=True, ai=SimpleNamespace(rounds_hit=0))
    owner.ai.indirect_fire_mode = False
    return owner


def colliders(offset):
    found = []
    for i in range(24):
        found.append(SimpleNamespace(
            world_coords=[offset + i * 3.0, (i % 5) * 2.0],
            collision_radius=4,
            is_vehicle=False,
            is_human=False,
            is_building=False,
            bounding_circles=None,
            name="c%d" % i,
            ai=SimpleNamespace(handle_event=lambda event, data: None, vehicle_disabled=False),
        ))
    return found


def bench(fn, n):
    for _ in range(WARMUP):
        fn()
    start = time.perf_counter()
    for _ in range(n):
        fn()
    return time.perf_counter() - start


def main():
    flight = make_projectile([])
    miss = make_projectile(colliders(1.0e9))
    hit_list = colliders(0.0)
    hit_list[0].world_coords = [0.0, 0.0]
    hit_list[0].collision_radius = 1.0e6
    hit = make_projectile(hit_list)

    jobs = [
        ("ai_projectile.update", N, lambda: flight.ai.update()),
        ("ai_projectile.update_collision_miss", N, lambda: miss.ai.update()),
        ("ai_projectile.update_collision_hit", N, lambda: hit.ai.update()),
    ]
    seconds = {}
    iterations = {}
    for name, n, fn in jobs:
        seconds[name] = bench(fn, n)
        iterations[name] = n
    out = ROOT / "test" / "fixtures" / "bench_projectile_py.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps({"warmup": WARMUP, "seconds": seconds, "iterations": iterations}), encoding="utf-8")
    print("wrote %s" % out)


if __name__ == "__main__":
    main()
