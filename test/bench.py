"""Time the Python side of the ported hot paths.

Writes test/fixtures/bench_py.json. test/bench.ts times the same calls and
prints the table. Iteration counts here and in bench.ts must stay equal.
Warm-up runs are not included in the measured time.
"""

import os
import sys
import json
import random
import time
from pathlib import Path
from types import SimpleNamespace

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "code"))
os.chdir(ROOT / "code")

import engine.math_2d as math_2d
import engine.penetration_calculator as penetration

WARMUP = 2000
N_MATH = 200000
N_HIT = 50000

# 24 stand-ins. The timed call scans this same list every iteration.
COLLIDERS = []
for i in range(24):
    COLLIDERS.append(SimpleNamespace(
        world_coords=[i * 3.0, (i % 5) * 2.0],
        collision_radius=4,
        is_vehicle=False,
        bounding_circles=None,
        name="c%d" % i,
    ))
SEEKER = SimpleNamespace(world_coords=[10.0, 4.0], collision_radius=6, name="seeker")
PROJ = SimpleNamespace(ai=SimpleNamespace(
    projectile_type="9mm_124", flightTime=0.4, maxTime=2.0,
))


def bench(fn, n):
    for _ in range(WARMUP):
        fn()
    start = time.perf_counter()
    for _ in range(n):
        fn()
    return time.perf_counter() - start


def main():
    random.seed(1)
    jobs = [
        ("get_distance", N_MATH, lambda: math_2d.get_distance([3.5, -8.0], [120.0, 40.5])),
        ("get_rotation", N_MATH, lambda: math_2d.get_rotation([10.0, 20.0], [80.0, -15.0])),
        ("get_normalized_angle", N_MATH, lambda: math_2d.get_normalized_angle(-721.25)),
        ("get_vector_rotation", N_MATH, lambda: math_2d.get_vector_rotation([4.0, -2.5], 37.0)),
        ("get_heading_from_rotation", N_MATH, lambda: math_2d.get_heading_from_rotation(123.0)),
        ("get_heading_vector", N_MATH, lambda: math_2d.get_heading_vector([0.0, 0.0], [30.0, 40.0])),
        ("moveAlongVector", N_MATH, lambda: math_2d.moveAlongVector(12.0, [100.0, 50.0], [-0.6, -0.8], 0.016)),
        ("moveTowardsTarget", N_MATH, lambda: math_2d.moveTowardsTarget(8.0, [0.0, 0.0], [40.0, 9.0], 0.016)),
        ("segment_intersects_circle", N_MATH, lambda: math_2d.segment_intersects_circle([0.0, 0.0], [50.0, 10.0], [20.0, 4.0], 3.0)),
        ("calculate_hit_side", N_MATH, lambda: math_2d.calculate_hit_side(15.0, 200.0, [0.0, 0.0], [6.0, 1.0], 8.0, 3.0)),
        ("checkCollisionCircleOneResult", N_HIT, lambda: math_2d.checkCollisionCircleOneResult(SEEKER, COLLIDERS, [])),
        ("plate_throws_fragments", N_MATH, lambda: penetration.plate_throws_fragments(40, 75)),
        ("overmatch_ratio", N_MATH, lambda: penetration.overmatch_ratio(90, 80)),
        ("calculate_penetration", N_HIT, lambda: penetration.calculate_penetration(PROJ, 800, "steel", [30, 20, 5], "front", 170)),
    ]
    seconds = {}
    iterations = {}
    for name, n, fn in jobs:
        seconds[name] = bench(fn, n)
        iterations[name] = n
    out = ROOT / "test" / "fixtures" / "bench_py.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps({"warmup": WARMUP, "seconds": seconds, "iterations": iterations}), encoding="utf-8")
    print("wrote %s" % out)


if __name__ == "__main__":
    main()
