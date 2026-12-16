"""Behavior parity fixtures for projectile, gun, grenade, and turret AI.

Same seeds and the same fake world on both sides. The Node test repeats
these steps. world.py is not ported; the fake collision check is the one
world.check_collision_return_object uses (circle test, then prone).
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
import engine.world_builder as world_builder
from ai.ai_gun import AIGun
from ai.ai_gun_multi import AIGunMulti
from ai.ai_projectile import AIProjectile
from ai.ai_throwable import AIThrowable
from ai.ai_turret import AITurret
from engine.world_object import WorldObject


def num(value):
    if isinstance(value, float):
        return value
    if isinstance(value, int) and not isinstance(value, bool):
        return value
    return value


def effect_snap(obj):
    ai = obj.ai
    return {
        "name": obj.name,
        "coords": [obj.world_coords[0], obj.world_coords[1]],
        "heading": [obj.heading[0], obj.heading[1]],
        "rotation": obj.rotation_angle,
        "image_list": list(obj.image_list),
        "speed": getattr(ai, "speed", None),
        "alive_time_max": getattr(ai, "alive_time_max", None),
        "maxTime": getattr(ai, "maxTime", None),
        "projectile_type": getattr(ai, "projectile_type", None),
        "collision_radius": obj.collision_radius,
        "render_level": obj.render_level,
    }


class FakeWorld(object):
    def __init__(self):
        self.time_passed_seconds = 0.05
        self.world_seconds = 1.0
        self.add_queue = []
        self.remove_queue = []
        self.weapon_use = {}
        self.explosions = []
        self.fires = []
        self.friendly_fire_explosive = True
        self.friendly_fire_explosive_squad = True

    def check_collision_return_object(self, collider, ignore_list, objects, consider_prone=False):
        collided = math_2d.checkCollisionCircleOneResult(collider, objects, ignore_list)
        if collided is not None and collided.is_human:
            if collided.ai.in_vehicle():
                collided = collided.ai.memory["task_vehicle_crew"]["vehicle_role"].vehicle
            elif consider_prone and collided.ai.prone:
                chance = random.randint(0, 3)
                if chance != 0:
                    collided = None
        return collided

    def create_explosion(self, world_coords, explosion_radius, shrapnel_count, originator, weapon,
                         fire_duration, smoke_duration, fragment_range=None, lethal_radius=None, edge_power=0):
        self.explosions.append({
            "coords": [world_coords[0], world_coords[1]],
            "radius": explosion_radius,
            "shrapnel": shrapnel_count,
            "originator": None if originator is None else originator.name,
            "weapon": None if weapon is None else weapon.name,
            "fire": fire_duration,
            "smoke": smoke_duration,
            "fragment_range": fragment_range,
            "lethal_radius": lethal_radius,
            "edge_power": edge_power,
        })

    def create_fire(self, world_coords, flame_amount, flame_radius, fire_duration, smoke_duration):
        self.fires.append({
            "coords": [world_coords[0], world_coords[1]],
            "flame_amount": flame_amount,
            "flame_radius": flame_radius,
            "fire": fire_duration,
            "smoke": smoke_duration,
        })

    def generate_ignore_list(self, obj):
        if obj is None:
            return []
        return [obj]


def grid(objects):
    return SimpleNamespace(wo_objects_projectile_collision=objects, last_gun_fired=None, visible=True)


def body(name, **flags):
    obj = SimpleNamespace(
        name=name,
        world_coords=[0, 0],
        collision_radius=5,
        is_vehicle=False,
        is_human=False,
        is_building=False,
        is_gun=False,
        is_projectile=False,
        is_grenade=False,
        bounding_circles=[],
        vehicle_disabled=False,
        events=[],
    )
    for key, value in flags.items():
        setattr(obj, key, value)
    obj.ai = SimpleNamespace(
        handle_event=lambda event, data, obj=obj: obj.events.append(event),
        prone=False,
        in_vehicle=lambda: False,
        check_if_vehicle_is_occupied=lambda: False,
        vehicle_disabled=False,
    )
    return obj


def attach(obj, world, square):
    obj.world = world
    obj.grid_square = square
    return obj


def proj_state(projectile, world):
    return {
        "coords": [projectile.world_coords[0], projectile.world_coords[1]],
        "heading": [projectile.heading[0], projectile.heading[1]],
        "rotation": projectile.rotation_angle,
        "flight": projectile.ai.flightTime,
        "maxTime": projectile.ai.maxTime,
        "speed": projectile.ai.speed,
        "last_check": projectile.ai.last_collision_check,
        "ignore": [item.name for item in projectile.ai.ignore_list],
        "removed": projectile in world.remove_queue,
        "indirect": projectile.ai.indirect_fire_mode,
        "rounds_hit": projectile.ai.weapon.ai.rounds_hit if projectile.ai.weapon is not None else None,
    }


def queue_snap(world):
    return [effect_snap(obj) for obj in world.add_queue]


def make_projectile(world, square, projectile_type, speed, max_time):
    projectile = world_builder.spawn_object(world, [0, 0], "projectile", False)
    attach(projectile, world, square)
    projectile.world_coords = [0.0, 0.0]
    projectile.heading = [1.0, 0.0]
    projectile.rotation_angle = 90.0
    projectile.collision_radius = 5
    projectile.ai.projectile_type = projectile_type
    projectile.ai.speed = speed
    projectile.ai.maxTime = max_time
    projectile.ai.flightTime = 0.0
    projectile.ai.starting_coords = [0.0, 0.0]
    weapon = SimpleNamespace(name="test_gun", is_gun=True, ai=SimpleNamespace(rounds_hit=0))
    projectile.ai.weapon = weapon
    projectile.ai.shooter = SimpleNamespace(name="shooter")
    return projectile


def step(projectile, world, count, dt):
    world.time_passed_seconds = dt
    for _ in range(count):
        projectile.ai.update()


def case_flight_miss():
    random.seed(501)
    world = FakeWorld()
    projectile = make_projectile(world, grid([]), "9mm_124", 400, 10)
    step(projectile, world, 4, 0.05)
    return {"state": proj_state(projectile, world), "spawned": queue_snap(world)}


def case_indirect_ignores_target():
    random.seed(502)
    world = FakeWorld()
    target = body("wall", world_coords=[40.0, 0.0], collision_radius=30)
    projectile = make_projectile(world, grid([target]), "9mm_124", 400, 10)
    projectile.ai.indirect_fire_mode = True
    step(projectile, world, 3, 0.05)
    return {
        "state": proj_state(projectile, world),
        "events": list(target.events),
    }


def case_hit_stick():
    random.seed(503)
    world = FakeWorld()
    target = body("wall", world_coords=[30.0, 0.0], collision_radius=8)
    projectile = make_projectile(world, grid([target]), "9mm_124", 200, 10)
    step(projectile, world, 2, 0.1)
    return {
        "state": proj_state(projectile, world),
        "events": list(target.events),
    }


def case_building_passthrough():
    random.seed(504)
    world = FakeWorld()
    target = body("house", world_coords=[25.0, 0.0], collision_radius=12, is_building=True)
    projectile = make_projectile(world, grid([target]), "9mm_124", 250, 10)
    step(projectile, world, 4, 0.1)
    return {
        "state": proj_state(projectile, world),
        "events": list(target.events),
    }


def case_heat_contact():
    random.seed(505)
    world = FakeWorld()
    target = body("man", world_coords=[20.0, 0.0], collision_radius=10, is_human=True)
    projectile = make_projectile(world, grid([target]), "panzerfaust_60", 300, 10)
    step(projectile, world, 1, 0.1)
    return {
        "state": proj_state(projectile, world),
        "events": list(target.events),
        "spawned": queue_snap(world),
        "explosions": world.explosions,
    }


def case_timeout_dirt():
    random.seed(506)
    world = FakeWorld()
    projectile = make_projectile(world, grid([]), "9mm_124", 100, 0.01)
    step(projectile, world, 1, 0.05)
    return {"state": proj_state(projectile, world), "spawned": queue_snap(world)}


def case_timeout_explosion():
    random.seed(507)
    world = FakeWorld()
    projectile = make_projectile(world, grid([]), "37x252_Frag", 100, 0.01)
    step(projectile, world, 1, 0.05)
    return {
        "state": proj_state(projectile, world),
        "explosions": world.explosions,
        "spawned_names": [obj.name for obj in world.add_queue],
    }


def case_unoccupied_vehicle():
    random.seed(508)
    world = FakeWorld()
    target = body("empty_tank", world_coords=[20.0, 0.0], collision_radius=12, is_vehicle=True)
    projectile = make_projectile(world, grid([target]), "9mm_124", 200, 10)
    step(projectile, world, 3, 0.1)
    return {
        "state": proj_state(projectile, world),
        "events": list(target.events),
    }


def case_gun_fire():
    random.seed(509)
    world = FakeWorld()
    gun = world_builder.spawn_object(world, [12.0, -4.0], "1911", False)
    equipper = SimpleNamespace(
        name="shooter",
        world_coords=[12.0, -4.0],
        grid_square=grid([]),
        is_human=True,
    )
    attach(gun, world, equipper.grid_square)
    gun.rotation_angle = 15.0
    gun.ai.equipper = equipper
    gun.ai.calculated_range = 400
    shots = []
    for second in (1.0, 2.0, 3.0):
        world.world_seconds = second
        gun.ai.fire()
        shots.append(gun.ai.magazine.ai.projectiles and len(gun.ai.magazine.ai.projectiles))
    return {
        "left": len(gun.ai.magazine.ai.projectiles),
        "fired": gun.ai.rounds_fired,
        "hit": gun.ai.rounds_hit,
        "by_type": dict(gun.ai.rounds_fired_type),
        "weapon_use": dict(world.weapon_use),
        "last_gun_fired": equipper.grid_square.last_gun_fired,
        "accuracy": gun.ai.get_accuracy(),
        "spawned": queue_snap(world),
    }


def case_accuracy_string():
    gun = AIGun(SimpleNamespace())
    out = []
    gun.rounds_fired = 0
    gun.rounds_hit = 0
    out.append(gun.get_accuracy())
    gun.rounds_fired = 3
    gun.rounds_hit = 1
    out.append(gun.get_accuracy())
    gun.rounds_fired = 2
    gun.rounds_hit = 2
    out.append(gun.get_accuracy())
    gun.rounds_fired = 8
    gun.rounds_hit = 1
    out.append(gun.get_accuracy())
    return {"strings": out}


def case_grenade_fuse():
    random.seed(510)
    world = FakeWorld()
    grenade = world_builder.spawn_object(world, [0.0, 0.0], "model24", False)
    attach(grenade, world, grid([]))
    grenade.world_coords = [0.0, 0.0]
    grenade.heading = [1.0, 0.0]
    grenade.rotation_angle = 90.0
    grenade.ai.throw()
    world.time_passed_seconds = 0.5
    for _ in range(10):
        grenade.ai.update()
    return {
        "coords": [grenade.world_coords[0], grenade.world_coords[1]],
        "thrown": grenade.ai.thrown,
        "flight": grenade.ai.flightTime,
        "fuse": grenade.ai.fuse_active_time,
        "speed": grenade.ai.speed,
        "removed": grenade in world.remove_queue,
        "explosions": world.explosions,
        "fires": world.fires,
    }


def case_grenade_distance():
    grenade = world_builder.spawn_object(None, [0, 0], "model24", False)
    before = grenade.ai.max_flight_time
    grenade.ai.set_flight_distance(100)
    contact = world_builder.spawn_object(None, [0, 0], "rpg43", False)
    contact_before = contact.ai.max_flight_time
    contact.ai.set_flight_distance(50)
    return {
        "before": before,
        "after": grenade.ai.max_flight_time,
        "contact_before": contact_before,
        "contact_after": contact.ai.max_flight_time,
    }


def case_grenade_on_vehicle():
    random.seed(511)
    world = FakeWorld()
    vehicle = body("truck", world_coords=[50.0, 0.0], collision_radius=20, is_vehicle=True)
    grenade = world_builder.spawn_object(world, [0.0, 0.0], "model24", False)
    attach(grenade, world, grid([vehicle]))
    grenade.world_coords = [0.0, 0.0]
    grenade.heading = [1.0, 0.0]
    grenade.rotation_angle = 90.0
    grenade.ai.throw()
    world.time_passed_seconds = 0.05
    for _ in range(8):
        grenade.ai.update()
    return {
        "on_vehicle": grenade.ai.on_vehicle,
        "vehicle": None if grenade.ai.vehicle is None else grenade.ai.vehicle.name,
        "coords": [grenade.world_coords[0], grenade.world_coords[1]],
        "speed": grenade.ai.speed,
        "thrown": grenade.ai.thrown,
        "flight": grenade.ai.flightTime,
        "ignore": [item.name for item in grenade.ai.ignore_list],
    }


def case_rpg_contact():
    random.seed(512)
    world = FakeWorld()
    target = body("plate", world_coords=[30.0, 0.0], collision_radius=10)
    grenade = world_builder.spawn_object(world, [0.0, 0.0], "rpg43", False)
    attach(grenade, world, grid([target]))
    grenade.world_coords = [0.0, 0.0]
    grenade.heading = [1.0, 0.0]
    grenade.rotation_angle = 90.0
    grenade.ai.throw()
    world.time_passed_seconds = 0.1
    for _ in range(4):
        if grenade in world.remove_queue:
            break
        grenade.ai.update()
    return {
        "thrown": grenade.ai.thrown,
        "removed": grenade in world.remove_queue,
        "explosions": len(world.explosions),
        "spawned": len(world.add_queue),
        "events": list(target.events),
        "coords": [grenade.world_coords[0], grenade.world_coords[1]],
    }


def case_redirect():
    random.seed(513)
    world = FakeWorld()
    grenade = world_builder.spawn_object(world, [5.0, 5.0], "model24", False)
    grenade.world_coords = [5.0, 5.0]
    grenade.heading = [1.0, 0.0]
    grenade.ai.thrown = True
    grenade.ai.flightTime = 0.4
    error = None
    try:
        grenade.ai.redirect([80.0, 10.0])
    except AttributeError as exc:
        error = str(exc)
    shovel = world_builder.spawn_object(world, [5.0, 5.0], "german_field_shovel", False)
    shovel.world_coords = [5.0, 5.0]
    shovel.heading = [0.0, 1.0]
    shovel.ai.thrown = True
    shovel.ai.flightTime = 0.4
    shovel.ai.redirect([40.0, 5.0])
    return {
        "error": error,
        "maxTime": shovel.ai.maxTime,
        "flight": shovel.ai.flightTime,
        "speed": shovel.ai.speed,
        "redirected": shovel.ai.redirected,
        "rotation": shovel.rotation_angle,
        "heading": [shovel.heading[0], shovel.heading[1]],
        "ignore": shovel.ai.ignore_list,
    }


def case_gun_multi():
    random.seed(514)
    world = FakeWorld()
    barrels = []
    for _ in range(3):
        barrel = world_builder.spawn_object(world, [0.0, 0.0], "1911", False)
        attach(barrel, world, grid([]))
        barrels.append(barrel)
    mount_obj = WorldObject(world, ["mg34"], AIGunMulti)
    mount_obj.name = "drilling_test"
    mount_obj.world_builder_identity = "1911"
    mount_obj.rotation_angle = 20.0
    attach(mount_obj, world, grid([]))
    mount_obj.ai.adopt_barrels(barrels)
    mount_obj.ai.fire_mode = "sequential"
    mount_obj.ai.rate_of_fire = 0.5
    mount_obj.ai.calculated_range = 300
    equipper = SimpleNamespace(name="gunner", world_coords=[3.0, 4.0], grid_square=grid([]), is_human=False)
    mount_obj.ai.equipper = equipper
    counts = []
    for second in (10.0, 11.0, 12.0):
        world.world_seconds = second
        mount_obj.ai.fire()
        counts.append([len(barrel.ai.magazine.ai.projectiles) for barrel in barrels])
    mount_obj.ai.fire_mode = "simultaneous"
    world.world_seconds = 13.0
    mount_obj.ai.fire()
    counts.append([len(barrel.ai.magazine.ai.projectiles) for barrel in barrels])
    # unknown mode warns once, then behaves as sequential
    mount_obj.ai.fire_mode = "burst"
    world.world_seconds = 14.0
    mount_obj.ai.fire()
    world.world_seconds = 15.0
    mount_obj.ai.fire()
    counts.append([len(barrel.ai.magazine.ai.projectiles) for barrel in barrels])
    return {
        "counts": counts,
        "rounds_fired": mount_obj.ai.rounds_fired,
        "next_barrel": mount_obj.ai.next_barrel,
        "warned": mount_obj.ai._fire_mode_warned,
        "spawned": len(world.add_queue),
        "weapon_use": dict(world.weapon_use),
    }


def case_reload_all():
    random.seed(515)
    world = FakeWorld()
    barrel_a = world_builder.spawn_object(world, [0, 0], "1911", False)
    barrel_b = world_builder.spawn_object(world, [0, 0], "1911", False)
    spare = world_builder.spawn_object(world, [1, 1], "1911_magazine", False)
    holder = SimpleNamespace(name="holder", is_vehicle=False, world_coords=[9.0, 8.0])
    holder.ai = SimpleNamespace(inventory=[spare], ammo_rack=[])

    def event_add(item, holder=holder):
        holder.ai.inventory.append(item)

    def event_remove(item, holder=holder):
        holder.ai.inventory.remove(item)

    holder.ai.event_add_inventory = event_add
    holder.ai.event_remove_inventory = event_remove
    # empty the second barrel but leave the magazine object
    barrel_b.ai.magazine.ai.projectiles = []
    mount = WorldObject(world, ["mg34"], AIGunMulti)
    mount.world_builder_identity = "1911"
    mount.name = "mount"
    mount.ai.adopt_barrels([barrel_a, barrel_b])
    loaded = mount.ai.reload_all(holder, None)
    return {
        "loaded": loaded,
        "counts": [
            len(barrel_a.ai.magazine.ai.projectiles),
            len(barrel_b.ai.magazine.ai.projectiles),
        ],
        "inventory": len(holder.ai.inventory),
        "spare_type": barrel_b.ai.magazine.ai.projectiles[0].ai.projectile_type if barrel_b.ai.magazine.ai.projectiles else None,
    }


def case_turret_rotation():
    random.seed(516)
    world = FakeWorld()
    world.time_passed_seconds = 2.0
    owner = SimpleNamespace(
        world=world,
        world_coords=[0.0, 0.0],
        rotation_angle=0.0,
        collision_radius=20,
        bounding_circles=[],
        name="turret",
        reset_image=False,
    )
    turret = AITurret(owner)
    owner.ai = turret
    turret.rotation_change = 1
    turret.update()
    clamped = {
        "turret_rotation": turret.turret_rotation,
        "rotation_change": turret.rotation_change,
        "owner_rotation": owner.rotation_angle,
    }
    world.time_passed_seconds = 1.0
    turret.rotation_range = [-360, 360]
    turret.turret_rotation = 350
    turret.rotation_change = 1
    vehicle = SimpleNamespace(
        world_coords=[100.0, 50.0],
        rotation_angle=15.0,
        ai=SimpleNamespace(update_child_position_rotation=lambda: None, current_speed=0),
    )
    child_calls = {"n": 0}

    def update_children():
        child_calls["n"] += 1

    vehicle.ai.update_child_position_rotation = update_children
    turret.vehicle = vehicle
    turret.position_offset = [4.0, -2.0]
    turret.last_vehicle_position = [100.0, 50.0]
    turret.last_vehicle_rotation = 15.0
    turret.update()
    spinning = {
        "turret_rotation": turret.turret_rotation,
        "rotation_change": turret.rotation_change,
        "owner_rotation": owner.rotation_angle,
        "owner_coords": [owner.world_coords[0], owner.world_coords[1]],
        "reset_image": owner.reset_image,
        "child_calls": child_calls["n"],
    }
    # value-equal but not the same list: Python does not treat that as movement
    turret.rotation_change = 0
    turret.last_vehicle_position = [100.0, 50.0]
    turret.last_vehicle_rotation = 15.0
    before = list(owner.world_coords)
    turret.update_physics()
    return {
        "clamped": clamped,
        "spinning": spinning,
        "unchanged": [owner.world_coords[0], owner.world_coords[1]] == before or owner.world_coords == before,
        "coords_after_still": [owner.world_coords[0], owner.world_coords[1]],
    }


def case_turret_accuracy_and_hit():
    random.seed(517)
    world = FakeWorld()
    owner = SimpleNamespace(
        world=world,
        world_coords=[0.0, 0.0],
        rotation_angle=10.0,
        collision_radius=30,
        bounding_circles=[],
        name="cupola",
        reset_image=False,
    )
    turret = AITurret(owner)
    owner.ai = turret
    vehicle = SimpleNamespace(
        world_coords=[0.0, 0.0],
        rotation_angle=0.0,
        name="tank",
        is_vehicle=True,
    )
    hits = []
    bounces = []
    hull = []

    def add_hit_data(projectile, penetration, side, distance, label, result, pen, armor):
        hits.append({
            "penetration": penetration,
            "side": side,
            "distance": distance,
            "label": label,
            "result": result,
            "pen": pen,
            "armor": armor,
        })

    def projectile_bounce(projectile):
        bounces.append(projectile.name)

    def projectile_hit_vehicle_body(projectile, side, relative_angle, armor_override=None, burst_already=False):
        hull.append({
            "side": side,
            "relative_angle": relative_angle,
            "armor_override": armor_override,
            "burst_already": burst_already,
        })

    human = SimpleNamespace(name="loader", hits=0)

    def crew_hit(event, data, human=human):
        human.hits += 1

    human.ai = SimpleNamespace(handle_event=crew_hit)
    role = SimpleNamespace(role_occupied=True, turret=owner, human=human)
    vehicle.ai = SimpleNamespace(
        current_speed=0,
        vehicle_crew=[role],
        ammo_rack=[],
        is_transport=False,
        vehicle_disabled=False,
        add_hit_data=add_hit_data,
        projectile_bounce=projectile_bounce,
        projectile_hit_vehicle_body=projectile_hit_vehicle_body,
        roll_ammo_detonation=lambda projectile, has_ammo, internal: False,
        recent_noise_or_move=False,
        recent_noise_or_move_time=0,
    )
    turret.vehicle = vehicle
    turret.primary_turret = True
    turret.primary_weapon = SimpleNamespace(name="gun", ai=SimpleNamespace(
        damaged=False, mechanical_accuracy=2, check_if_can_fire=lambda: False,
    ))
    angles = []
    vehicle.ai.current_speed = 0
    angles.append(turret.calculate_accuracy(turret.primary_weapon))
    vehicle.ai.current_speed = 120
    angles.append(turret.calculate_accuracy(turret.primary_weapon))

    projectile = world_builder.spawn_object(world, [0.0, -30.0], "projectile", False)
    projectile.world_coords = [0.0, -30.0]
    projectile.ai.starting_coords = [0.0, -400.0]
    projectile.rotation_angle = 0.0
    projectile.ai.projectile_type = "9mm_124"
    projectile.ai.shooter = SimpleNamespace(name="enemy")
    projectile.ai.weapon = SimpleNamespace(name="rifle", is_gun=True)
    turret.event_collision(projectile)
    return {
        "angles": angles,
        "hits": hits,
        "bounces": bounces,
        "hull": hull,
        "crew_hits": human.hits,
        "jammed": turret.turret_jammed,
        "gun_damaged": turret.primary_weapon.ai.damaged,
        "removed": len(world.remove_queue),
        "explosions": len(world.explosions),
    }


def case_spawn_helpers():
    random.seed(518)
    world = FakeWorld()
    world_builder.spawn_flash(world, [10.0, 20.0], [0.0, 1.0], 2)
    world_builder.spawn_sparks(world, [10.0, 20.0], 3)
    world_builder.spawn_smoke_cloud(world, [10.0, 20.0], [1.0, 0.0], 2)
    world_builder.spawn_heat_jet(
        world, [10.0, 20.0], [40.0, 20.0], 2, "panzerfaust_60_HEAT", None, None
    )
    return {"spawned": queue_snap(world)}


def main():
    cases = [
        ("flight_miss", case_flight_miss),
        ("indirect_ignores_target", case_indirect_ignores_target),
        ("hit_stick", case_hit_stick),
        ("building_passthrough", case_building_passthrough),
        ("heat_contact", case_heat_contact),
        ("timeout_dirt", case_timeout_dirt),
        ("timeout_explosion", case_timeout_explosion),
        ("unoccupied_vehicle", case_unoccupied_vehicle),
        ("gun_fire", case_gun_fire),
        ("accuracy_string", case_accuracy_string),
        ("grenade_fuse", case_grenade_fuse),
        ("grenade_distance", case_grenade_distance),
        ("grenade_on_vehicle", case_grenade_on_vehicle),
        ("rpg_contact", case_rpg_contact),
        ("redirect", case_redirect),
        ("gun_multi", case_gun_multi),
        ("reload_all", case_reload_all),
        ("turret_rotation", case_turret_rotation),
        ("turret_accuracy_and_hit", case_turret_accuracy_and_hit),
        ("spawn_helpers", case_spawn_helpers),
    ]
    payload = []
    for name, fn in cases:
        payload.append({"name": name, "result": fn()})
        print("case", name)
    dest = ROOT / "test" / "fixtures" / "chunk_3c_behavior.json"
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text(json.dumps(payload), encoding="utf-8")
    print("wrote", dest, "bytes", dest.stat().st_size)


if __name__ == "__main__":
    main()
