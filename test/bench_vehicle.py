"""Time AIVehicle.update.

Writes test/fixtures/bench_vehicle_py.json. test/bench_vehicle.ts times the
same call. Warm-up is not counted. world.py is not ported; the stand-in
only supplies the clock, the air density, and the queues update() writes.
"""

import json
import os
import random
import sys
import time
from pathlib import Path
from types import SimpleNamespace

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "code"))
os.chdir(ROOT / "code")

import engine.world_builder as world_builder

WARMUP = 2000
N = 5000


class BenchWorld(object):
    def __init__(self):
        self.time_passed_seconds = 0.05
        self.world_seconds = 0.0
        self.air_density = 1.225
        self.hit_markers = False
        self.add_queue = []
        self.remove_queue = []
        self.fires = []
        self.explosions = []

    def create_fire(self, *args):
        return None

    def create_explosion(self, *args, **kwargs):
        return None


class Grid(object):
    def __init__(self):
        self.visible = True

    def get_terrain_type(self, world_coords):
        return 0


def make_vehicle():
    random.seed(1)
    world = BenchWorld()
    vehicle = world_builder.spawn_object(world, [0, 0], "soviet_t34_76_model_1943", False)
    vehicle.grid_square = Grid()
    for tank in vehicle.ai.fuel_tanks:
        if tank.ai.inventory:
            tank.ai.inventory[0].volume = 1.0e12
    vehicle.ai.electrical_system_functioning = True
    vehicle.ai.handle_start_engines()
    vehicle.ai.throttle = 1
    vehicle.ai.throttle_zero = False
    vehicle.ai.wheel_steering = 0.4
    for _ in range(120):
        world.world_seconds += world.time_passed_seconds
        vehicle.ai.update()
        world.add_queue = []
    return vehicle


def bench(fn, n):
    for _ in range(WARMUP):
        fn()
    start = time.perf_counter()
    for _ in range(n):
        fn()
    return time.perf_counter() - start


def main():
    vehicle = make_vehicle()

    def step():
        vehicle.world.world_seconds += vehicle.world.time_passed_seconds
        vehicle.ai.update()

    seconds = bench(step, N)
    payload = {
        "warmup": WARMUP,
        "iters": N,
        "seconds": {"ai_vehicle.update": seconds},
    }
    dest = ROOT / "test" / "fixtures" / "bench_vehicle_py.json"
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text(json.dumps(payload), encoding="utf-8")
    print("ai_vehicle.update python %.4fs over %s iters" % (seconds, N))


if __name__ == "__main__":
    main()
