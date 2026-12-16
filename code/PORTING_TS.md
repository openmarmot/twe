# Porting TWE to TypeScript

The Python under `code/` is the spec. Do not delete or edit those files to make the port match. A `.ts` file sits next to the `.py` file it replaces (`code/engine/math_2d.py` and `code/engine/math_2d.ts`). Every `.py` under `code/` has that `.ts`.

Files that are not a translation of a `.py` are the stand-ins in `code/ts_compat/`, the exported tables `code/data/game_data.ts` and `code/data/sqlite_data.ts`, and the side-effect import lists `code/engine/object_defs/humans/register_humans.ts` and `code/engine/object_defs/vehicles/register_vehicles.ts`.

## Layout and names

- One `.ts` file per `.py` file, same base name, same folder.
- Keep function, class, method, and variable names identical, including `snake_case`, so the two files can be diffed. Keep the same function order.
- Loose types. `tsconfig.json` has `strict` and `noImplicitAny` off. `any` is fine when a world object is only duck-typed. Add a simple type when it is obvious (`number`, `string`, `number[]`).
- Imports use a `.js` suffix (`import * as math_2d from "./math_2d.js"`). TypeScript's `NodeNext` resolver wants the extension the compiled file will have. `tsc` writes that to `ts_build/`, not into `code/`.
- `null` stands in for `None`.

## Toolchain

From the repo root:

```bash
npm run typecheck   # tsc --noEmit
npm run build       # tsc, output in ts_build/
npm test            # regenerate Python fixtures, build, run the Node parity test
```

`package.json` and `tsconfig.json` live at the repo root. `ts_build/`, `node_modules/`, and `test/fixtures/` are gitignored. The test target is modern ES modules, Node 22.

`npm test` runs `test/generate_parity_fixtures.py`, which imports the Python functions, writes `test/fixtures/parity.json`, then checks the TypeScript against that file. Add a case there when you port a pure function. Seed `random` before any case that draws numbers, and give both sides the same seed. Random functions that are not bit-identical (only `gauss`, which depends on libm `sin`/`cos`) are compared with a float tolerance of `1e-6`. Everything else in this chunk matches exactly, including `randint`, `shuffle`, `sample`, and `choices`.

## Running the port

From the repo root:

```bash
npm run build && npm run serve
```

`npm run serve` compiles with `tsc` and then runs `node web/serve.mjs`. It listens on http://127.0.0.1:8080/ and serves `web/index.html`, which loads `ts_build/code/twe.js`.

Developer tools are the same page with a query:

- http://127.0.0.1:8080/?tool=squad_data_tool
- http://127.0.0.1:8080/?tool=projectile_data_tool
- http://127.0.0.1:8080/?tool=image_tool&object=german_stug_iii_ausf_g

Those tools read `data/data.sqlite` with `POST /__sql`. The server allows `SELECT` and `PRAGMA query_only` only.

Headless, after `npm run build`:

```bash
node ts_build/code/twe.js
node ts_build/code/twe.js --screen-size 1280x720
node ts_build/code/twe.js --ai-test civilian 3
```

The page takes the same flags as a query: `?screen-size=1280x720`, `?quick-battle=civilian&option=2`, `?ai-test=civilian&seconds=3`.

## Shared Python stand-ins

These live in `code/ts_compat/` and are not a translation of a `.py` file.

| Module | Python it stands in for |
|---|---|
| `random.ts` | `random`. CPython 3.12 Mersenne Twister. `seed` of an int, bool, `str`, or `bytes` matches `random.Random`. `seed(null)` uses OS entropy and will not match. A non-integer float seed throws: CPython hashes those, and that hash is not implemented. |
| `math.ts` | `math.sqrt`, `sin`, `cos`, `floor`, `ceil`, `atan2`, `radians`, `degrees`, `log`, `pi`, `tau`. |
| `copy.ts` | `copy.copy` and `copy.deepcopy` for lists, plain objects, and class instances. Cycles are kept. |
| `python_semantics.ts` | `py_round`, `py_round_int`, `py_mod`, `py_floordiv`, `py_int`, `py_try_int`, `py_bool`, `dict_get`, `dict_has`, `py_range`. |

`random.ts` covers `random`, `randint` (inclusive), `randrange`, `choice`, `choices`, `uniform`, `shuffle`, `sample` (including a `PyRange`), `getrandbits`, and `gauss`. Module-level functions share one generator, same as `import random`.

## Python behavior that JavaScript does not share

Use the helpers. The operators are not interchangeable.

- `//` floors toward negative infinity. `(-5) // 2` is `-3`. Use `py_floordiv`. `Math.floor(a / b)` matches for the values this game uses.
- `%` takes the sign of the divisor. `(-5) % 3` is `1`, and `(-1) % 360` is `359`. JavaScript's `%` keeps the sign of the dividend. Use `py_mod`. `get_normalized_angle` depends on this.
- `round(x, ndigits)` is half-to-even on the decimal value of the float, not `Math.round`. `round(2.675, 2)` is `2.67` because `2.675` is not that decimal in binary. `round(x)` with ndigits omitted is a different CPython path (binary half-even) and is `py_round_int`. `round(1.5)` is `2`, `round(2.5)` is `2`.
- `int(x)` truncates toward zero. `int(-1.9)` is `-1`. `int(True)` is `1`. `py_try_int` is the `try/except (TypeError, ValueError)` used by the battlegroup code.
- Empty containers are false. `if wo.bounding_circles:` is false for `None` and for `[]`. In JavaScript an empty array is true. `py_bool` treats `null`, `undefined`, `false`, `0`, `""`, empty arrays, and empty plain objects as false. Class instances stay true even with no fields, matching Python. Do not run `py_bool` on a value and also assume every plain object is a dict: a `{}` used as a dict is empty-false, which is what we want for `if cat_dict:`.
- `dict.get` returns a stored `None`. It does not fall through to the default. `dict_has` is `key in mapping`. It treats `null` as missing. This code does not use `None` as a key.
- Dict order is insertion order. Build object literals in the same order as the Python dict. String keys keep that order in JS. Integer keys on a plain object are enumerated in numeric order. `soviet_advantage_percent` only has `1944` and `1945`, so that matches. A dict whose int keys were inserted out of order would not.
- `in` on a list of world objects is identity. Use `indexOf` / `===`, not a deep compare.
- Division by zero on a float is `Infinity` in JS and `ZeroDivisionError` in Python. `get_normalized([0, 0])` catches that and returns `[0, 0]`. `AIOptic.get_dispersion_multiplier` does not, and throws when magnification and quality are still 0 at 500 m or more (issue #244).

## Import cycle

`world_builder` imports the AI classes. Those classes import `world_builder` back. At the end of import, `world_builder` loads every module under `engine/object_defs/`, and many of those import `world_builder` again. That is one cycle of about 339 modules.

ES module bindings are live. A cycle loads if neither side reads the other's exports while that module is still evaluating. This code already works that way: `spawn_object` is called from methods and from `create()`, not from the top of the file. The one thing that does run at import is `@register_object`, and that only writes `object_registry`. It does not touch `world_builder`.

So the TypeScript port keeps the same static `import` lines. Do not call across the cycle at module scope. Object definitions are static imports (they have to be, so registration still happens at load, synchronously, the way `importlib` does). Weapons, terrain, and the other early definitions are listed from `world_builder.ts`. Humans are listed from `register_humans.ts` and vehicles from `register_vehicles.ts`, and `world_builder.ts` imports those two. There is no filesystem walk and no `await import()`.

`engine/world_builder.ts` is the full module: spawn helpers, squad lists, sqlite squad and scenario loading, gun lists, and map assembly. Importing the module is the load-time check: the cycle finishes, and the definitions are in `OBJECT_REGISTRY`.

## SQLite

`data/data.sqlite` holds four static tables: `names`, `projectile_data`, `squad_data`, `scenario_data`. The game reads them. It does not update them. `strategic_map` writes a separate save file. That save path is not this layer.

`test/export_game_data.py` reads the database and writes `code/data/game_data.ts`. `code/data/sqlite_data.ts` is the query side (`select_names`, `select_projectile_rows`, and the squad and scenario rows). `npm test` and `npm run bench` regenerate the module first. Node and the browser build import that module. There is no native addon and no WASM.

`name_gen` and `penetration_calculator` call that layer instead of `sqlite3`, including the import-time `load_data()` / `load_projectile_data()`. Campaign saves are a different file. `strategic_map` opens them with `sqlite_connect` in `code/ts_compat/io.ts`. The developer tools open `data/data.sqlite` through `code/ts_compat/tools_db.ts`. In the browser that posts to `POST /__sql`.

## Benchmark

`npm run bench` times the same calls in CPython and in the compiled TypeScript. Each function gets 2000 untimed warm-up calls, then the same iteration count on both sides (200000 for the cheap math, 50000 for collision and `calculate_penetration`). `calculate_penetration` is seeded so both sides take the same random branches. Speedup is Python seconds divided by TypeScript seconds. One run on this machine:

| function | iters | python_s | ts_s | speedup |
|---|---:|---:|---:|---:|
| get_distance | 200000 | 0.0348 | 0.0038 | 9.26x |
| get_rotation | 200000 | 0.0948 | 0.0090 | 10.55x |
| get_normalized_angle | 200000 | 0.0545 | 0.0019 | 28.27x |
| get_vector_rotation | 200000 | 0.0459 | 0.0025 | 18.26x |
| get_heading_from_rotation | 200000 | 0.0284 | 0.0274 | 1.03x |
| get_heading_vector | 200000 | 0.0641 | 0.0027 | 24.19x |
| moveAlongVector | 200000 | 0.1378 | 0.0054 | 25.60x |
| moveTowardsTarget | 200000 | 0.2243 | 0.0100 | 22.38x |
| segment_intersects_circle | 200000 | 0.0784 | 0.0027 | 29.25x |
| calculate_hit_side | 200000 | 0.2675 | 0.0295 | 9.07x |
| checkCollisionCircleOneResult | 50000 | 0.0287 | 0.0031 | 9.36x |
| plate_throws_fragments | 200000 | 0.0173 | 0.0011 | 15.37x |
| overmatch_ratio | 200000 | 0.0129 | 0.0011 | 11.61x |
| calculate_penetration | 50000 | 0.1100 | 0.0186 | 5.93x |

`py_round` stays on doubles unless the scaled value is within `1e-6` of a halfway tie, or the magnitude or digit count is outside the fast range. Those cases use the exact BigInt rounder. A million random values were checked against that exact path, and the near-tie samples (`2.675`, `1.005`, `2.5`, `-2.5`, and others) were checked against CPython. `py_round_int`, `py_mod`, `py_floordiv`, and `py_int` were already a few arithmetic operations and were left as they are.

## What is ported

Every `.py` under `code/` has a matching `.ts`. `npm test` runs the Python and the TypeScript on the same inputs. The module table is the file-by-file status. Every row is `ported`.

The chunks, in merge order:

- #242, chunk 1: toolchain, `code/ts_compat`, and the first leaves (`math_2d`, battlegroup generator, orders, crew-action enum, small helpers).
- #245, chunk 2: static game data exported from `data.sqlite`, `penetration_calculator`, `name_gen`, `spawn_object`, and the coffee-grinder cycle.
- #248, chunk 3A: object definitions for batteries, buildings, components, consumables, containers, effects, wearables, optics, radio, terrain, and vehicle engines, plus `ai_animated_sprite`, `ai_hit_marker`, `ai_building`, `ai_engine`, `ai_radio`, and `ai_dani`.
- #252, chunk 3B: the world grid (`map_square`, `world_area`, `world_grid_square`, `world_grid_manager`), `self_debug_world`, `vehicle_diagnostics`, `tools/armor_thickness.py`, and the simple AIs.
- #255, chunk 3C: `ai_projectile`, `ai_throwable`, `ai_gun`, `ai_gun_multi`, `ai_turret`, `components/projectile`, the two German shovels, and every module under `object_defs/weapons/`.
- #258, chunk 4A: vehicles and vehicle AI (`ai_vehicle`, `ai_human_vehicle`, and the vehicle object definitions).
- #265, chunk 4B: `ai_human` and the human object definitions.
- #259, chunk 4C: the menus (`game_menu`, `strategic_menu`, `world_menu`), `squad_builder`, and the faction AI.
- #267, chunk 5A: `engine/world.py`.
- #269, chunk 5B: `map_generator`, `strategic_map` (including campaign save files), the rest of `world_builder` (squad lists, sqlite loading, gun lists), and `code/ts_compat/io.ts`.
- #272, chunk 5D phase 1: the developer tools (`image_tool`, `projectile_data_tool`, `squad_data_tool`) and `data/query_check.py`.
- #273, chunk 5C: `graphics_2d_pygame`, `twe.ts`, the canvas `pygame_shim`, `web/`, and CI.
- #274: parity fixes (squad-leader engage, and Python `int` / `float` text).
- #275, chunk 5D phase 2: the developer tools in the browser on the canvas shim, and `POST /__sql` (read-only `SELECT` and `PRAGMA query_only`).

`engine/log.ts` uses `node:fs`. Importing it creates `logs/<timestamp>/` in the process working directory, same as the Python module. The game's cwd is `code/`, so Python writes `code/logs/`. A Node test run from the repo root writes `/logs/`, which is gitignored.

## Behavior in the Python that is easy to miss

These are preserved, not "fixed".

- `calculate_acceleration` builds a `results` dict and returns only the number. `GRAVITY` is `-9.8`, a signed acceleration. The `g` argument of `calculate_acceleration` defaults to `+9.81` because rolling resistance uses the magnitude. Those are two constants, not a bug.
- `get_vector_rotation` swaps the axes of a normal rotation matrix so it matches in-game coordinates. `get_rotation` calls `atan2(delta_x, delta_y)`, not `atan2(delta_y, delta_x)`.
- `get_normalized_angle` quantizes to 0.01 degrees via `round(degrees % 360, 2)`.
- `regress_to_zero` uses `if / elif`. A positive value that steps past zero is clamped to 0. A negative value with a large `time_passed` is increased by the whole step and, if it lands past the dead zone, stays positive. `regress_to_zero(-0.1, 1)` returns `0.9`. Issue #243. The port keeps that.
- `AIOptic.get_dispersion_multiplier` raises `ZeroDivisionError` when magnification and quality are still 0 and distance is 500 or more. Issue #244. The port throws the same way.
- `get_optimal_column_count` returns `1` for `amount <= 0`. The ceiling division is `-(-amount // columns)`.
- `calculate_penetration` at exactly `max_distance` (5000) still takes the interpolation branch, which asks for the column `5500`. That column is not in the table. Python raises `KeyError`. The port raises `KeyError` too.
- `get_column_coords` computes a row count and a remainder and never reads them.
- `get_random_constrained_coords_v2` prints, grows `max_size` by 1000, and raises `ValueError` after 10 tries. The spatial hash keeps one generated point per cell; a second point in the same cell replaces the index.
- `cache_check` in `math_2d` is unused.
- `world_radio.add_radio` removes that radio from every channel first, so a radio sits on one frequency. Empty channel lists are left behind. `send_message` on a frequency that was never used raises `KeyError` in Python (a missing property read in TS).
- `engine/_init_.py` is not `__init__.py`. Nothing imports it. It is not the `engine` package.
- `world_builder` imports the AI classes and `map_generator`, and those import `world_builder` back. At the bottom of the file it `importlib`-loads every module under `engine/object_defs/`. That is one cycle of 339 modules. The table lists it as a block: the AI classes and `map_generator`, then `world_builder`, then the object definitions. The TypeScript side is the same cycle. Humans load through `register_humans.ts` and vehicles through `register_vehicles.ts`.

## Module order

Leaves first, `graphics_2d_pygame.py` and `twe.py` last. Generated by `python3 test/analyze_imports.py` from the real imports, plus `world_builder`'s runtime load of `object_defs`. Status is hand-maintained in that script (`PORTED`). Every module below is `ported`: each `.py` has a matching `.ts`. `pygame`, `sqlite3`, and `world_builder cycle` in the notes column are dependencies the row still has. They are not a reason the row is waiting.

| # | status | module | notes |
|---:|---|---|---|
| 1 | ported | `code/ai/ai_battery.py` |  |
| 2 | ported | `code/ai/ai_consumable.py` |  |
| 3 | ported | `code/ai/ai_container.py` |  |
| 4 | ported | `code/ai/ai_human_radio_operator.py` |  |
| 5 | ported | `code/ai/ai_human_vehicle_crew_action.py` |  |
| 6 | ported | `code/ai/ai_magazine.py` |  |
| 7 | ported | `code/ai/ai_medical.py` |  |
| 8 | ported | `code/ai/ai_none.py` |  |
| 9 | ported | `code/ai/ai_optic.py` |  |
| 10 | ported | `code/ai/ai_wearable.py` |  |
| 11 | ported | `code/ai/ai_wheel.py` |  |
| 12 | ported | `code/data/query_check.py` | sqlite3 |
| 13 | ported | `code/engine/_init_.py` | misnamed file, not a package __init__, imported by nothing |
| 14 | ported | `code/engine/battlegroup_generator.py` |  |
| 15 | ported | `code/engine/fire_mission.py` |  |
| 16 | ported | `code/engine/global_finance.py` |  |
| 17 | ported | `code/engine/log.py` |  |
| 18 | ported | `code/engine/map_object.py` |  |
| 19 | ported | `code/engine/math_2d.py` |  |
| 20 | ported | `code/engine/name_gen.py` | sqlite3 |
| 21 | ported | `code/engine/object_registry.py` |  |
| 22 | ported | `code/engine/tactical_order.py` |  |
| 23 | ported | `code/engine/vehicle_order.py` |  |
| 24 | ported | `code/engine/vehicle_role.py` |  |
| 25 | ported | `code/tools/armor_thickness.py` |  |
| 26 | ported | `code/ai/ai_animated_sprite.py` |  |
| 27 | ported | `code/ai/ai_bank.py` |  |
| 28 | ported | `code/ai/ai_building.py` |  |
| 29 | ported | `code/ai/ai_dani.py` |  |
| 30 | ported | `code/ai/ai_engine.py` |  |
| 31 | ported | `code/ai/ai_hit_marker.py` |  |
| 32 | ported | `code/ai/ai_human_command.py` |  |
| 33 | ported | `code/ai/ai_human_squad_leader.py` |  |
| 34 | ported | `code/ai/ai_human_trader.py` |  |
| 35 | ported | `code/ai/ai_human_vehicle_driver.py` |  |
| 36 | ported | `code/ai/ai_map_pointer.py` |  |
| 37 | ported | `code/ai/ai_squad.py` |  |
| 38 | ported | `code/engine/hit_data.py` |  |
| 39 | ported | `code/engine/map_square.py` |  |
| 40 | ported | `code/engine/penetration_calculator.py` | sqlite3 |
| 41 | ported | `code/engine/self_debug_world.py` |  |
| 42 | ported | `code/engine/vehicle_diagnostics.py` |  |
| 43 | ported | `code/engine/world_area.py` |  |
| 44 | ported | `code/engine/world_grid_square.py` |  |
| 45 | ported | `code/engine/world_object.py` |  |
| 46 | ported | `code/engine/world_radio.py` |  |
| 47 | ported | `code/ai/ai_human_vehicle_commander.py` |  |
| 48 | ported | `code/ai/ai_human_vehicle_gunner.py` |  |
| 49 | ported | `code/ai/ai_radio.py` |  |
| 50 | ported | `code/ai/ai_rotor.py` |  |
| 51 | ported | `code/engine/object_defs/batteries/battery_feldfunk_2v.py` |  |
| 52 | ported | `code/engine/object_defs/batteries/battery_vehicle_24v.py` |  |
| 53 | ported | `code/engine/object_defs/batteries/battery_vehicle_6v.py` |  |
| 54 | ported | `code/engine/object_defs/buildings/hangar.py` |  |
| 55 | ported | `code/engine/object_defs/buildings/square_building.py` |  |
| 56 | ported | `code/engine/object_defs/buildings/warehouse.py` |  |
| 57 | ported | `code/engine/object_defs/components/bicycle_pedals.py` |  |
| 58 | ported | `code/engine/object_defs/components/diesel.py` |  |
| 59 | ported | `code/engine/object_defs/components/gas_80_octane.py` |  |
| 60 | ported | `code/engine/object_defs/components/vehicle_fuel_tank.py` |  |
| 61 | ported | `code/engine/object_defs/components/water.py` |  |
| 62 | ported | `code/engine/object_defs/consumables/adler_cheese.py` |  |
| 63 | ported | `code/engine/object_defs/consumables/bandage.py` |  |
| 64 | ported | `code/engine/object_defs/consumables/beer.py` |  |
| 65 | ported | `code/engine/object_defs/consumables/camembert_cheese.py` |  |
| 66 | ported | `code/engine/object_defs/consumables/canned_carrots.py` |  |
| 67 | ported | `code/engine/object_defs/consumables/canned_peas.py` |  |
| 68 | ported | `code/engine/object_defs/consumables/champignon_cheese.py` |  |
| 69 | ported | `code/engine/object_defs/consumables/coffee.py` |  |
| 70 | ported | `code/engine/object_defs/consumables/cucumber.py` |  |
| 71 | ported | `code/engine/object_defs/consumables/german_chicken.py` |  |
| 72 | ported | `code/engine/object_defs/consumables/german_erbsensuppe.py` |  |
| 73 | ported | `code/engine/object_defs/consumables/german_field_rations.py` |  |
| 74 | ported | `code/engine/object_defs/consumables/german_gulaschsuppe.py` |  |
| 75 | ported | `code/engine/object_defs/consumables/german_herrings.py` |  |
| 76 | ported | `code/engine/object_defs/consumables/german_linsen.py` |  |
| 77 | ported | `code/engine/object_defs/consumables/german_officer_first_aid_kit.py` |  |
| 78 | ported | `code/engine/object_defs/consumables/german_rinderbraten.py` |  |
| 79 | ported | `code/engine/object_defs/consumables/german_sardinen.py` |  |
| 80 | ported | `code/engine/object_defs/consumables/german_schmalzfleisch.py` |  |
| 81 | ported | `code/engine/object_defs/consumables/german_tomatencremesuppe.py` |  |
| 82 | ported | `code/engine/object_defs/consumables/german_white_beans.py` |  |
| 83 | ported | `code/engine/object_defs/consumables/green_apple.py` |  |
| 84 | ported | `code/engine/object_defs/consumables/karwendel_cheese.py` |  |
| 85 | ported | `code/engine/object_defs/consumables/kvass.py` |  |
| 86 | ported | `code/engine/object_defs/consumables/pickle.py` |  |
| 87 | ported | `code/engine/object_defs/consumables/potato.py` |  |
| 88 | ported | `code/engine/object_defs/consumables/sauerkraut.py` |  |
| 89 | ported | `code/engine/object_defs/consumables/schnaps.py` |  |
| 90 | ported | `code/engine/object_defs/consumables/schokakola.py` |  |
| 91 | ported | `code/engine/object_defs/consumables/soviet_beef_stew.py` |  |
| 92 | ported | `code/engine/object_defs/consumables/soviet_borscht.py` |  |
| 93 | ported | `code/engine/object_defs/consumables/soviet_chicken.py` |  |
| 94 | ported | `code/engine/object_defs/consumables/soviet_corned_beef.py` |  |
| 95 | ported | `code/engine/object_defs/consumables/soviet_field_rations.py` |  |
| 96 | ported | `code/engine/object_defs/consumables/soviet_herrings.py` |  |
| 97 | ported | `code/engine/object_defs/consumables/soviet_sardines.py` |  |
| 98 | ported | `code/engine/object_defs/consumables/soviet_solyanka.py` |  |
| 99 | ported | `code/engine/object_defs/consumables/soviet_white_beans.py` |  |
| 100 | ported | `code/engine/object_defs/consumables/spam.py` |  |
| 101 | ported | `code/engine/object_defs/consumables/turnip.py` |  |
| 102 | ported | `code/engine/object_defs/consumables/vodka.py` |  |
| 103 | ported | `code/engine/object_defs/consumables/wine.py` |  |
| 104 | ported | `code/engine/object_defs/containers/blue_coffee_cup.py` |  |
| 105 | ported | `code/engine/object_defs/containers/german_drop_canister.py` |  |
| 106 | ported | `code/engine/object_defs/containers/german_mg_ammo_can.py` |  |
| 107 | ported | `code/engine/object_defs/containers/jar.py` |  |
| 108 | ported | `code/engine/object_defs/containers/small_crate.py` |  |
| 109 | ported | `code/engine/object_defs/effects/blood_splatter.py` |  |
| 110 | ported | `code/engine/object_defs/effects/brass.py` |  |
| 111 | ported | `code/engine/object_defs/effects/dirt.py` |  |
| 112 | ported | `code/engine/object_defs/effects/hit_marker.py` |  |
| 113 | ported | `code/engine/object_defs/effects/small_blood.py` |  |
| 114 | ported | `code/engine/object_defs/effects/small_explosion.py` |  |
| 115 | ported | `code/engine/object_defs/effects/small_fire.py` |  |
| 116 | ported | `code/engine/object_defs/effects/small_flash.py` |  |
| 117 | ported | `code/engine/object_defs/effects/small_smoke.py` |  |
| 118 | ported | `code/engine/object_defs/effects/spark.py` |  |
| 119 | ported | `code/engine/object_defs/effects/steel_case.py` |  |
| 120 | ported | `code/engine/object_defs/effects/tank_tracks.py` |  |
| 121 | ported | `code/engine/object_defs/human_wearable/helmet_ssh40.py` |  |
| 122 | ported | `code/engine/object_defs/human_wearable/helmet_stahlhelm.py` |  |
| 123 | ported | `code/engine/object_defs/human_wearable/sn_42_body_armor.py` |  |
| 124 | ported | `code/engine/object_defs/optics/optic_azp_37.py` |  |
| 125 | ported | `code/engine/object_defs/optics/optic_iron_sights.py` |  |
| 126 | ported | `code/engine/object_defs/optics/optic_kfz_2.py` |  |
| 127 | ported | `code/engine/object_defs/optics/optic_rbl_f16.py` |  |
| 128 | ported | `code/engine/object_defs/optics/optic_sfl_zf_1.py` |  |
| 129 | ported | `code/engine/object_defs/optics/optic_sfl_zf_1a.py` |  |
| 130 | ported | `code/engine/object_defs/optics/optic_tmfd_7.py` |  |
| 131 | ported | `code/engine/object_defs/optics/optic_tsh_16.py` |  |
| 132 | ported | `code/engine/object_defs/optics/optic_tsh_17.py` |  |
| 133 | ported | `code/engine/object_defs/optics/optic_tzf_5b.py` |  |
| 134 | ported | `code/engine/object_defs/optics/optic_tzf_5f.py` |  |
| 135 | ported | `code/engine/object_defs/optics/optic_tzf_6.py` |  |
| 136 | ported | `code/engine/object_defs/optics/optic_zf_38.py` |  |
| 137 | ported | `code/engine/object_defs/terrain/bomb_sc250.py` |  |
| 138 | ported | `code/engine/object_defs/terrain/brown_chair.py` |  |
| 139 | ported | `code/engine/object_defs/terrain/coffee_beans.py` |  |
| 140 | ported | `code/engine/object_defs/terrain/concrete_square.py` |  |
| 141 | ported | `code/engine/object_defs/terrain/dani.py` |  |
| 142 | ported | `code/engine/object_defs/terrain/grid_50_foot.py` |  |
| 143 | ported | `code/engine/object_defs/terrain/ground_coffee.py` |  |
| 144 | ported | `code/engine/object_defs/terrain/ground_cover.py` |  |
| 145 | ported | `code/engine/object_defs/terrain/pinus_sylvestris.py` |  |
| 146 | ported | `code/engine/object_defs/terrain/road_300.py` |  |
| 147 | ported | `code/engine/object_defs/terrain/terrain_green.py` |  |
| 148 | ported | `code/engine/object_defs/terrain/terrain_mottled_transparent.py` |  |
| 149 | ported | `code/engine/object_defs/terrain/wood_log.py` |  |
| 150 | ported | `code/engine/object_defs/terrain/wood_quarter.py` |  |
| 151 | ported | `code/engine/object_defs/vehicle_engines/bramo_323_engine.py` |  |
| 152 | ported | `code/engine/object_defs/vehicle_engines/chrysler_flathead_straight_6_engine.py` |  |
| 153 | ported | `code/engine/object_defs/vehicle_engines/deutz_diesel_65hp_engine.py` |  |
| 154 | ported | `code/engine/object_defs/vehicle_engines/gaz_11_engine.py` |  |
| 155 | ported | `code/engine/object_defs/vehicle_engines/gaz_202_engine.py` |  |
| 156 | ported | `code/engine/object_defs/vehicle_engines/gaz_mm_engine.py` |  |
| 157 | ported | `code/engine/object_defs/vehicle_engines/horch_38_v8_engine.py` |  |
| 158 | ported | `code/engine/object_defs/vehicle_engines/jumo_211.py` |  |
| 159 | ported | `code/engine/object_defs/vehicle_engines/kharkiv_v2_34_engine.py` |  |
| 160 | ported | `code/engine/object_defs/vehicle_engines/kharkiv_v2_is_engine.py` |  |
| 161 | ported | `code/engine/object_defs/vehicle_engines/maybach_hl120_trm_engine.py` |  |
| 162 | ported | `code/engine/object_defs/vehicle_engines/maybach_hl230_p45_engine.py` |  |
| 163 | ported | `code/engine/object_defs/vehicle_engines/maybach_hl42_engine.py` |  |
| 164 | ported | `code/engine/object_defs/vehicle_engines/praga_ac_engine.py` |  |
| 165 | ported | `code/engine/object_defs/vehicle_engines/tatra_103_engine.py` |  |
| 166 | ported | `code/engine/object_defs/vehicle_engines/volkswagen_type_82_engine.py` |  |
| 167 | ported | `code/engine/object_defs/vehicle_engines/zis_5_engine.py` |  |
| 168 | ported | `code/engine/object_defs/vehicles/civilian/red_bicycle/bicycle_wheel.py` |  |
| 169 | ported | `code/engine/object_defs/vehicles/german/german_jagdpanzer_38t_hetzer/panzer38t_wheel.py` |  |
| 170 | ported | `code/engine/object_defs/vehicles/german/german_kubelwagen/volkswagen_wheel.py` |  |
| 171 | ported | `code/engine/object_defs/vehicles/german/german_pak40/pak_wheel.py` |  |
| 172 | ported | `code/engine/object_defs/vehicles/german/german_panzer_iv/panzeriv_wheel.py` |  |
| 173 | ported | `code/engine/object_defs/vehicles/german/german_rso/rso_wheel.py` |  |
| 174 | ported | `code/engine/object_defs/vehicles/german/german_sd_kfz_251/251_wheel.py` |  |
| 175 | ported | `code/engine/object_defs/vehicles/german/german_stug_iii/stug_iii_wheel.py` |  |
| 176 | ported | `code/engine/object_defs/vehicles/soviet/soviet_37mm/gun_carriage_wheel.py` |  |
| 177 | ported | `code/engine/object_defs/vehicles/soviet/soviet_dodge_wc/g505_wheel.py` |  |
| 178 | ported | `code/engine/object_defs/vehicles/soviet/soviet_is_2/is_2_wheel.py` |  |
| 179 | ported | `code/engine/object_defs/vehicles/soviet/soviet_t20/t20_wheel.py` |  |
| 180 | ported | `code/engine/object_defs/vehicles/soviet/soviet_t34_76/t34_wheel.py` |  |
| 181 | ported | `code/engine/world_grid_manager.py` |  |
| 182 | ported | `code/ai/ai_human_vehicle.py` |  |
| 183 | ported | `code/engine/object_defs/radio/feldfunk_battery_charger.py` |  |
| 184 | ported | `code/engine/object_defs/vehicles/german/german_fa223/fa_223_rotor.py` |  |
| 185 | ported | `code/ai/ai_coffee_grinder.py` | world_builder cycle |
| 186 | ported | `code/ai/ai_gun.py` | world_builder cycle |
| 187 | ported | `code/ai/ai_gun_multi.py` | world_builder cycle |
| 188 | ported | `code/ai/ai_human.py` | world_builder cycle |
| 189 | ported | `code/ai/ai_projectile.py` | world_builder cycle |
| 190 | ported | `code/ai/ai_throwable.py` | world_builder cycle |
| 191 | ported | `code/ai/ai_turret.py` | world_builder cycle |
| 192 | ported | `code/ai/ai_vehicle.py` | world_builder cycle |
| 193 | ported | `code/engine/map_generator.py` | world_builder cycle |
| 194 | ported | `code/engine/world_builder.py` | sqlite3, world_builder cycle |
| 195 | ported | `code/engine/object_defs/components/coffee_grinder.py` | world_builder cycle |
| 196 | ported | `code/engine/object_defs/components/projectile.py` | world_builder cycle |
| 197 | ported | `code/engine/object_defs/containers/55_gallon_drum.py` | world_builder cycle |
| 198 | ported | `code/engine/object_defs/containers/barrel.py` | world_builder cycle |
| 199 | ported | `code/engine/object_defs/containers/coffee_tin.py` | world_builder cycle |
| 200 | ported | `code/engine/object_defs/containers/crate.py` | world_builder cycle |
| 201 | ported | `code/engine/object_defs/containers/crate_mp40.py` | world_builder cycle |
| 202 | ported | `code/engine/object_defs/containers/crate_random_consumables.py` | world_builder cycle |
| 203 | ported | `code/engine/object_defs/containers/cupboard.py` | world_builder cycle |
| 204 | ported | `code/engine/object_defs/containers/german_fuel_can.py` | world_builder cycle |
| 205 | ported | `code/engine/object_defs/containers/pickle_jar.py` | world_builder cycle |
| 206 | ported | `code/engine/object_defs/humans/civilian/civilian_big_cheese.py` | world_builder cycle |
| 207 | ported | `code/engine/object_defs/humans/civilian/civilian_man.py` | world_builder cycle |
| 208 | ported | `code/engine/object_defs/humans/civilian/civilian_shovel_man.py` | world_builder cycle |
| 209 | ported | `code/engine/object_defs/humans/german/heer/german_afv_crew_expert.py` | world_builder cycle |
| 210 | ported | `code/engine/object_defs/humans/german/heer/german_afv_crew_mp40.py` | world_builder cycle |
| 211 | ported | `code/engine/object_defs/humans/german/heer/german_afv_crew_pistol.py` | world_builder cycle |
| 212 | ported | `code/engine/object_defs/humans/german/heer/german_fg42_type2.py` | world_builder cycle |
| 213 | ported | `code/engine/object_defs/humans/german/heer/german_field_commander.py` | world_builder cycle |
| 214 | ported | `code/engine/object_defs/humans/german/heer/german_g41w.py` | world_builder cycle |
| 215 | ported | `code/engine/object_defs/humans/german/heer/german_k43.py` | world_builder cycle |
| 216 | ported | `code/engine/object_defs/humans/german/heer/german_k43_panzerfaust_100.py` | world_builder cycle |
| 217 | ported | `code/engine/object_defs/humans/german/heer/german_k43_sniper.py` | world_builder cycle |
| 218 | ported | `code/engine/object_defs/humans/german/heer/german_kar98k.py` | world_builder cycle |
| 219 | ported | `code/engine/object_defs/humans/german/heer/german_kar98k_panzerfaust.py` | world_builder cycle |
| 220 | ported | `code/engine/object_defs/humans/german/heer/german_kar98k_schiessbecher.py` | world_builder cycle |
| 221 | ported | `code/engine/object_defs/humans/german/heer/german_kar98k_sniper.py` | world_builder cycle |
| 222 | ported | `code/engine/object_defs/humans/german/heer/german_kar98k_zf41.py` | world_builder cycle |
| 223 | ported | `code/engine/object_defs/humans/german/heer/german_mechanic.py` | world_builder cycle |
| 224 | ported | `code/engine/object_defs/humans/german/heer/german_medic.py` | world_builder cycle |
| 225 | ported | `code/engine/object_defs/humans/german/heer/german_mg34.py` | world_builder cycle |
| 226 | ported | `code/engine/object_defs/humans/german/heer/german_mg42.py` | world_builder cycle |
| 227 | ported | `code/engine/object_defs/humans/german/heer/german_mp3008.py` | world_builder cycle |
| 228 | ported | `code/engine/object_defs/humans/german/heer/german_mp40.py` | world_builder cycle |
| 229 | ported | `code/engine/object_defs/humans/german/heer/german_mp40_feldfunk.py` | world_builder cycle |
| 230 | ported | `code/engine/object_defs/humans/german/heer/german_mp40_feldfunk_charger.py` | world_builder cycle |
| 231 | ported | `code/engine/object_defs/humans/german/heer/german_mp40_molotov.py` | world_builder cycle |
| 232 | ported | `code/engine/object_defs/humans/german/heer/german_mp40_panzerfaust.py` | world_builder cycle |
| 233 | ported | `code/engine/object_defs/humans/german/heer/german_mp40_panzerschreck.py` | world_builder cycle |
| 234 | ported | `code/engine/object_defs/humans/german/heer/german_pilot.py` | world_builder cycle |
| 235 | ported | `code/engine/object_defs/humans/german/heer/german_pistol_panzerschreck.py` | world_builder cycle |
| 236 | ported | `code/engine/object_defs/humans/german/heer/german_soldier.py` | world_builder cycle |
| 237 | ported | `code/engine/object_defs/humans/german/heer/german_stg44.py` | world_builder cycle |
| 238 | ported | `code/engine/object_defs/humans/german/heer/german_stg44_panzerfaust.py` | world_builder cycle |
| 239 | ported | `code/engine/object_defs/humans/german/heer/german_stg44_panzerfaust_100.py` | world_builder cycle |
| 240 | ported | `code/engine/object_defs/humans/german/heer/german_stg44_rpg43.py` | world_builder cycle |
| 241 | ported | `code/engine/object_defs/humans/german/heer/german_vg1_5.py` | world_builder cycle |
| 242 | ported | `code/engine/object_defs/humans/german/luftwaffe/german_luftwaffe_fallschirmjager.py` | world_builder cycle |
| 243 | ported | `code/engine/object_defs/humans/german/luftwaffe/german_luftwaffe_fallschirmjager_fg42_type1.py` | world_builder cycle |
| 244 | ported | `code/engine/object_defs/humans/german/luftwaffe/german_luftwaffe_fallschirmjager_fg42_type2.py` | world_builder cycle |
| 245 | ported | `code/engine/object_defs/humans/german/luftwaffe/german_luftwaffe_fallschirmjager_g41w.py` | world_builder cycle |
| 246 | ported | `code/engine/object_defs/humans/german/luftwaffe/german_luftwaffe_fallschirmjager_k43.py` | world_builder cycle |
| 247 | ported | `code/engine/object_defs/humans/german/luftwaffe/german_luftwaffe_fallschirmjager_kar98k.py` | world_builder cycle |
| 248 | ported | `code/engine/object_defs/humans/german/luftwaffe/german_luftwaffe_fallschirmjager_kar98k_panzerfaust.py` | world_builder cycle |
| 249 | ported | `code/engine/object_defs/humans/german/luftwaffe/german_luftwaffe_fallschirmjager_kar98k_panzerfaust_100.py` | world_builder cycle |
| 250 | ported | `code/engine/object_defs/humans/german/luftwaffe/german_luftwaffe_fallschirmjager_kar98k_schiessbecher.py` | world_builder cycle |
| 251 | ported | `code/engine/object_defs/humans/german/luftwaffe/german_luftwaffe_fallschirmjager_mg34.py` | world_builder cycle |
| 252 | ported | `code/engine/object_defs/humans/german/luftwaffe/german_luftwaffe_fallschirmjager_mg42.py` | world_builder cycle |
| 253 | ported | `code/engine/object_defs/humans/german/luftwaffe/german_luftwaffe_fallschirmjager_mp40.py` | world_builder cycle |
| 254 | ported | `code/engine/object_defs/humans/german/luftwaffe/german_luftwaffe_fallschirmjager_stg44.py` | world_builder cycle |
| 255 | ported | `code/engine/object_defs/humans/german/luftwaffe/german_luftwaffe_ground_crew.py` | world_builder cycle |
| 256 | ported | `code/engine/object_defs/humans/german/luftwaffe/german_luftwaffe_ground_crew_kar98k.py` | world_builder cycle |
| 257 | ported | `code/engine/object_defs/humans/german/luftwaffe/german_luftwaffe_ground_crew_kar98k_panzerfaust.py` | world_builder cycle |
| 258 | ported | `code/engine/object_defs/humans/german/luftwaffe/german_luftwaffe_ground_crew_kar98k_panzerfaust_100.py` | world_builder cycle |
| 259 | ported | `code/engine/object_defs/humans/german/luftwaffe/german_luftwaffe_ground_crew_mg15.py` | world_builder cycle |
| 260 | ported | `code/engine/object_defs/humans/german/luftwaffe/german_luftwaffe_ground_crew_mg34.py` | world_builder cycle |
| 261 | ported | `code/engine/object_defs/humans/german/luftwaffe/german_luftwaffe_ground_crew_mg42.py` | world_builder cycle |
| 262 | ported | `code/engine/object_defs/humans/german/luftwaffe/german_luftwaffe_ground_crew_mp40.py` | world_builder cycle |
| 263 | ported | `code/engine/object_defs/humans/german/luftwaffe/german_luftwaffe_ground_crew_pistol.py` | world_builder cycle |
| 264 | ported | `code/engine/object_defs/humans/german/luftwaffe/german_luftwaffe_ground_crew_ppsh41.py` | world_builder cycle |
| 265 | ported | `code/engine/object_defs/humans/german/waffen_ss/german_waffen_ss_k43.py` | world_builder cycle |
| 266 | ported | `code/engine/object_defs/humans/german/waffen_ss/german_waffen_ss_kar98k.py` | world_builder cycle |
| 267 | ported | `code/engine/object_defs/humans/german/waffen_ss/german_waffen_ss_kar98k_panzerfaust.py` | world_builder cycle |
| 268 | ported | `code/engine/object_defs/humans/german/waffen_ss/german_waffen_ss_mg26t.py` | world_builder cycle |
| 269 | ported | `code/engine/object_defs/humans/german/waffen_ss/german_waffen_ss_mg42.py` | world_builder cycle |
| 270 | ported | `code/engine/object_defs/humans/german/waffen_ss/german_waffen_ss_mp35.py` | world_builder cycle |
| 271 | ported | `code/engine/object_defs/humans/german/waffen_ss/german_waffen_ss_mp35_panzerschreck.py` | world_builder cycle |
| 272 | ported | `code/engine/object_defs/humans/german/waffen_ss/german_waffen_ss_mp40.py` | world_builder cycle |
| 273 | ported | `code/engine/object_defs/humans/german/waffen_ss/german_waffen_ss_ppsh41.py` | world_builder cycle |
| 274 | ported | `code/engine/object_defs/humans/german/waffen_ss/german_waffen_ss_soldier.py` | world_builder cycle |
| 275 | ported | `code/engine/object_defs/humans/german/waffen_ss/german_waffen_ss_stg44.py` | world_builder cycle |
| 276 | ported | `code/engine/object_defs/humans/german/waffen_ss/german_waffen_ss_stg44_panzerfaust.py` | world_builder cycle |
| 277 | ported | `code/engine/object_defs/humans/german/waffen_ss/german_waffen_ss_stg44_panzerfaust_100.py` | world_builder cycle |
| 278 | ported | `code/engine/object_defs/humans/german/waffen_ss/german_waffen_ss_stg44_zf4.py` | world_builder cycle |
| 279 | ported | `code/engine/object_defs/humans/soviet/soviet_afv_crew_tt33.py` | world_builder cycle |
| 280 | ported | `code/engine/object_defs/humans/soviet/soviet_assault_engineer_pps43.py` | world_builder cycle |
| 281 | ported | `code/engine/object_defs/humans/soviet/soviet_dp28.py` | world_builder cycle |
| 282 | ported | `code/engine/object_defs/humans/soviet/soviet_field_commander.py` | world_builder cycle |
| 283 | ported | `code/engine/object_defs/humans/soviet/soviet_mechanic.py` | world_builder cycle |
| 284 | ported | `code/engine/object_defs/humans/soviet/soviet_medic.py` | world_builder cycle |
| 285 | ported | `code/engine/object_defs/humans/soviet/soviet_mosin_nagant.py` | world_builder cycle |
| 286 | ported | `code/engine/object_defs/humans/soviet/soviet_mosin_nagant_sniper.py` | world_builder cycle |
| 287 | ported | `code/engine/object_defs/humans/soviet/soviet_nagant_m1895.py` | world_builder cycle |
| 288 | ported | `code/engine/object_defs/humans/soviet/soviet_pilot.py` | world_builder cycle |
| 289 | ported | `code/engine/object_defs/humans/soviet/soviet_pps43.py` | world_builder cycle |
| 290 | ported | `code/engine/object_defs/humans/soviet/soviet_pps43_molotov.py` | world_builder cycle |
| 291 | ported | `code/engine/object_defs/humans/soviet/soviet_pps43_rpg43.py` | world_builder cycle |
| 292 | ported | `code/engine/object_defs/humans/soviet/soviet_ppsh41.py` | world_builder cycle |
| 293 | ported | `code/engine/object_defs/humans/soviet/soviet_ptrs_41.py` | world_builder cycle |
| 294 | ported | `code/engine/object_defs/humans/soviet/soviet_soldier.py` | world_builder cycle |
| 295 | ported | `code/engine/object_defs/humans/soviet/soviet_svt40.py` | world_builder cycle |
| 296 | ported | `code/engine/object_defs/humans/soviet/soviet_svt40_sniper.py` | world_builder cycle |
| 297 | ported | `code/engine/object_defs/humans/soviet/soviet_tt33.py` | world_builder cycle |
| 298 | ported | `code/engine/object_defs/radio/radio_feldfu_b.py` | world_builder cycle |
| 299 | ported | `code/engine/object_defs/terrain/german_field_shovel.py` | world_builder cycle |
| 300 | ported | `code/engine/object_defs/terrain/german_folding_shovel.py` | world_builder cycle |
| 301 | ported | `code/engine/object_defs/vehicles/civilian/red_bicycle/red_bicycle.py` | world_builder cycle |
| 302 | ported | `code/engine/object_defs/vehicles/german/german_8cm_mortar/german_8cm_mortar.py` | world_builder cycle |
| 303 | ported | `code/engine/object_defs/vehicles/german/german_8cm_mortar/german_8cm_mortar_turret.py` | world_builder cycle |
| 304 | ported | `code/engine/object_defs/vehicles/german/german_fa223/german_fa_223_drache.py` | world_builder cycle |
| 305 | ported | `code/engine/object_defs/vehicles/german/german_ig_18/german_ig_18.py` | world_builder cycle |
| 306 | ported | `code/engine/object_defs/vehicles/german/german_ig_18/ig18_turret.py` | world_builder cycle |
| 307 | ported | `code/engine/object_defs/vehicles/german/german_jagdpanzer_38t_hetzer/german_jagdpanzer_38t_hetzer.py` | world_builder cycle |
| 308 | ported | `code/engine/object_defs/vehicles/german/german_jagdpanzer_38t_hetzer/jagdpanzer_38t_main_gun.py` | world_builder cycle |
| 309 | ported | `code/engine/object_defs/vehicles/german/german_jagdpanzer_38t_hetzer/remote_mg34_turret.py` | world_builder cycle |
| 310 | ported | `code/engine/object_defs/vehicles/german/german_jagdpanzer_iv/german_jagdpanzer_iv.py` | world_builder cycle |
| 311 | ported | `code/engine/object_defs/vehicles/german/german_jagdpanzer_iv/german_jagdpanzer_iv_late.py` | world_builder cycle |
| 312 | ported | `code/engine/object_defs/vehicles/german/german_jagdpanzer_iv/jagdpanzer_iv_main_gun.py` | world_builder cycle |
| 313 | ported | `code/engine/object_defs/vehicles/german/german_jagdpanzer_iv/remote_mg42_turret.py` | world_builder cycle |
| 314 | ported | `code/engine/object_defs/vehicles/german/german_ju88/german_ju88.py` | world_builder cycle |
| 315 | ported | `code/engine/object_defs/vehicles/german/german_kubelwagen/german_kubelwagen.py` | world_builder cycle |
| 316 | ported | `code/engine/object_defs/vehicles/german/german_kubelwagen/german_kubelwagen_camo.py` | world_builder cycle |
| 317 | ported | `code/engine/object_defs/vehicles/german/german_mg151_ground/german_mg151_ground.py` | world_builder cycle |
| 318 | ported | `code/engine/object_defs/vehicles/german/german_mg151_ground/mg151_ground_turret.py` | world_builder cycle |
| 319 | ported | `code/engine/object_defs/vehicles/german/german_military_bicycle/german_military_bicycle.py` | world_builder cycle |
| 320 | ported | `code/engine/object_defs/vehicles/german/german_pak40/german_pak40.py` | world_builder cycle |
| 321 | ported | `code/engine/object_defs/vehicles/german/german_pak40/pak40_turret.py` | world_builder cycle |
| 322 | ported | `code/engine/object_defs/vehicles/german/german_panzer_iv/german_panzer_iv_ausf_g.py` | world_builder cycle |
| 323 | ported | `code/engine/object_defs/vehicles/german/german_panzer_iv/german_panzer_iv_ausf_h.py` | world_builder cycle |
| 324 | ported | `code/engine/object_defs/vehicles/german/german_panzer_iv/german_panzer_iv_ausf_j.py` | world_builder cycle |
| 325 | ported | `code/engine/object_defs/vehicles/german/german_panzer_iv/panzer_iv_g_turret.py` | world_builder cycle |
| 326 | ported | `code/engine/object_defs/vehicles/german/german_panzer_iv/panzer_iv_h_turret.py` | world_builder cycle |
| 327 | ported | `code/engine/object_defs/vehicles/german/german_panzer_iv/panzer_iv_hull_mg.py` | world_builder cycle |
| 328 | ported | `code/engine/object_defs/vehicles/german/german_panzer_iv/panzer_iv_j_turret.py` | world_builder cycle |
| 329 | ported | `code/engine/object_defs/vehicles/german/german_panzer_vi/german_panzer_vi_ausf_e.py` | world_builder cycle |
| 330 | ported | `code/engine/object_defs/vehicles/german/german_panzer_vi/german_panzer_vi_ausf_e_camo1.py` | world_builder cycle |
| 331 | ported | `code/engine/object_defs/vehicles/german/german_panzer_vi/nahverteidigungswaffe_turret.py` | world_builder cycle |
| 332 | ported | `code/engine/object_defs/vehicles/german/german_panzer_vi/panzer_vi_ausf_e_hull_mg.py` | world_builder cycle |
| 333 | ported | `code/engine/object_defs/vehicles/german/german_panzer_vi/panzer_vi_ausf_e_turret.py` | world_builder cycle |
| 334 | ported | `code/engine/object_defs/vehicles/german/german_panzerjager_tiger_p/elefant_turret.py` | world_builder cycle |
| 335 | ported | `code/engine/object_defs/vehicles/german/german_panzerjager_tiger_p/german_panzerjager_tiger_p_elefant.py` | world_builder cycle |
| 336 | ported | `code/engine/object_defs/vehicles/german/german_panzerjager_tiger_p/german_panzerjager_tiger_p_elefant_camo1.py` | world_builder cycle |
| 337 | ported | `code/engine/object_defs/vehicles/german/german_panzerjager_tiger_p/german_panzerjager_tiger_p_elefant_camo2.py` | world_builder cycle |
| 338 | ported | `code/engine/object_defs/vehicles/german/german_rso/german_rso.py` | world_builder cycle |
| 339 | ported | `code/engine/object_defs/vehicles/german/german_rso/german_rso_pak.py` | world_builder cycle |
| 340 | ported | `code/engine/object_defs/vehicles/german/german_sd_kfz_10/german_sd_kfz_10.py` | world_builder cycle |
| 341 | ported | `code/engine/object_defs/vehicles/german/german_sd_kfz_10/german_sd_kfz_10_base.py` | world_builder cycle |
| 342 | ported | `code/engine/object_defs/vehicles/german/german_sd_kfz_10/german_sd_kfz_10_camo.py` | world_builder cycle |
| 343 | ported | `code/engine/object_defs/vehicles/german/german_sd_kfz_222/german_sd_kfz_222.py` | world_builder cycle |
| 344 | ported | `code/engine/object_defs/vehicles/german/german_sd_kfz_222/german_sd_kfz_222_camo.py` | world_builder cycle |
| 345 | ported | `code/engine/object_defs/vehicles/german/german_sd_kfz_222/sd_kfz_222_turret.py` | world_builder cycle |
| 346 | ported | `code/engine/object_defs/vehicles/german/german_sd_kfz_234/234_1_turret.py` | world_builder cycle |
| 347 | ported | `code/engine/object_defs/vehicles/german/german_sd_kfz_234/234_2_turret.py` | world_builder cycle |
| 348 | ported | `code/engine/object_defs/vehicles/german/german_sd_kfz_234/german_sd_kfz_234_1.py` | world_builder cycle |
| 349 | ported | `code/engine/object_defs/vehicles/german/german_sd_kfz_234/german_sd_kfz_234_2.py` | world_builder cycle |
| 350 | ported | `code/engine/object_defs/vehicles/german/german_sd_kfz_234/german_sd_kfz_234_base.py` | world_builder cycle |
| 351 | ported | `code/engine/object_defs/vehicles/german/german_sd_kfz_251/251_21_turret.py` | world_builder cycle |
| 352 | ported | `code/engine/object_defs/vehicles/german/german_sd_kfz_251/251_2_turret.py` | world_builder cycle |
| 353 | ported | `code/engine/object_defs/vehicles/german/german_sd_kfz_251/251_9_late_turret.py` | world_builder cycle |
| 354 | ported | `code/engine/object_defs/vehicles/german/german_sd_kfz_251/251_9_turret.py` | world_builder cycle |
| 355 | ported | `code/engine/object_defs/vehicles/german/german_sd_kfz_251/251_pak40_turret.py` | world_builder cycle |
| 356 | ported | `code/engine/object_defs/vehicles/german/german_sd_kfz_251/german_sd_kfz_251_1.py` | world_builder cycle |
| 357 | ported | `code/engine/object_defs/vehicles/german/german_sd_kfz_251/german_sd_kfz_251_2.py` | world_builder cycle |
| 358 | ported | `code/engine/object_defs/vehicles/german/german_sd_kfz_251/german_sd_kfz_251_21.py` | world_builder cycle |
| 359 | ported | `code/engine/object_defs/vehicles/german/german_sd_kfz_251/german_sd_kfz_251_22.py` | world_builder cycle |
| 360 | ported | `code/engine/object_defs/vehicles/german/german_sd_kfz_251/german_sd_kfz_251_23.py` | world_builder cycle |
| 361 | ported | `code/engine/object_defs/vehicles/german/german_sd_kfz_251/german_sd_kfz_251_9.py` | world_builder cycle |
| 362 | ported | `code/engine/object_defs/vehicles/german/german_sd_kfz_251/german_sd_kfz_251_9_late.py` | world_builder cycle |
| 363 | ported | `code/engine/object_defs/vehicles/german/german_sd_kfz_251/german_sd_kfz_251_base.py` | world_builder cycle |
| 364 | ported | `code/engine/object_defs/vehicles/german/german_sd_kfz_251/sd_kfz_251_mg34_turret.py` | world_builder cycle |
| 365 | ported | `code/engine/object_defs/vehicles/german/german_smg42/german_smg42.py` | world_builder cycle |
| 366 | ported | `code/engine/object_defs/vehicles/german/german_smg42/smg42_turret.py` | world_builder cycle |
| 367 | ported | `code/engine/object_defs/vehicles/german/german_stug_iii/german_stug_iii_ausf_g.py` | world_builder cycle |
| 368 | ported | `code/engine/object_defs/vehicles/german/german_stug_iii/german_stug_iii_ausf_g_camo1.py` | world_builder cycle |
| 369 | ported | `code/engine/object_defs/vehicles/german/german_stug_iii/stug_iii_ausf_g_main_gun.py` | world_builder cycle |
| 370 | ported | `code/engine/object_defs/vehicles/german/german_t34_747r/german_t34_747r.py` | world_builder cycle |
| 371 | ported | `code/engine/object_defs/vehicles/german/german_t34_747r/german_t34_747r_camo.py` | world_builder cycle |
| 372 | ported | `code/engine/object_defs/vehicles/soviet/soviet_37mm/37mm_m1939_61k_turret.py` | world_builder cycle |
| 373 | ported | `code/engine/object_defs/vehicles/soviet/soviet_37mm/soviet_37mm_m1939_61k_aa_gun_carriage.py` | world_builder cycle |
| 374 | ported | `code/engine/object_defs/vehicles/soviet/soviet_82mm_mortar/soviet_82mm_mortar.py` | world_builder cycle |
| 375 | ported | `code/engine/object_defs/vehicles/soviet/soviet_82mm_mortar/soviet_82mm_mortar_turret.py` | world_builder cycle |
| 376 | ported | `code/engine/object_defs/vehicles/soviet/soviet_ba64/ba_64_turret.py` | world_builder cycle |
| 377 | ported | `code/engine/object_defs/vehicles/soviet/soviet_ba64/soviet_ba_64.py` | world_builder cycle |
| 378 | ported | `code/engine/object_defs/vehicles/soviet/soviet_dodge_wc/soviet_dodge_g505_wc.py` | world_builder cycle |
| 379 | ported | `code/engine/object_defs/vehicles/soviet/soviet_gaz_61/soviet_gaz_61.py` | world_builder cycle |
| 380 | ported | `code/engine/object_defs/vehicles/soviet/soviet_is_2/is_2_turret.py` | world_builder cycle |
| 381 | ported | `code/engine/object_defs/vehicles/soviet/soviet_is_2/soviet_is_2.py` | world_builder cycle |
| 382 | ported | `code/engine/object_defs/vehicles/soviet/soviet_su_100/soviet_su_100.py` | world_builder cycle |
| 383 | ported | `code/engine/object_defs/vehicles/soviet/soviet_su_100/su_100_turret.py` | world_builder cycle |
| 384 | ported | `code/engine/object_defs/vehicles/soviet/soviet_su_76/soviet_su_76.py` | world_builder cycle |
| 385 | ported | `code/engine/object_defs/vehicles/soviet/soviet_su_76/su_76_turret.py` | world_builder cycle |
| 386 | ported | `code/engine/object_defs/vehicles/soviet/soviet_su_85/soviet_su_85.py` | world_builder cycle |
| 387 | ported | `code/engine/object_defs/vehicles/soviet/soviet_su_85/soviet_su_85m.py` | world_builder cycle |
| 388 | ported | `code/engine/object_defs/vehicles/soviet/soviet_su_85/su_85_turret.py` | world_builder cycle |
| 389 | ported | `code/engine/object_defs/vehicles/soviet/soviet_su_85/su_85m_turret.py` | world_builder cycle |
| 390 | ported | `code/engine/object_defs/vehicles/soviet/soviet_t20/soviet_t20.py` | world_builder cycle |
| 391 | ported | `code/engine/object_defs/vehicles/soviet/soviet_t20/t20_turret.py` | world_builder cycle |
| 392 | ported | `code/engine/object_defs/vehicles/soviet/soviet_t34_76/soviet_t34_76_model_1943.py` | world_builder cycle |
| 393 | ported | `code/engine/object_defs/vehicles/soviet/soviet_t34_76/t34_76_model_1943_turret.py` | world_builder cycle |
| 394 | ported | `code/engine/object_defs/vehicles/soviet/soviet_t34_76/t34_hull_mg_turret.py` | world_builder cycle |
| 395 | ported | `code/engine/object_defs/vehicles/soviet/soviet_t34_85/soviet_t34_85.py` | world_builder cycle |
| 396 | ported | `code/engine/object_defs/vehicles/soviet/soviet_t34_85/t34_85_turret.py` | world_builder cycle |
| 397 | ported | `code/engine/object_defs/vehicles/soviet/soviet_t70/soviet_t70.py` | world_builder cycle |
| 398 | ported | `code/engine/object_defs/vehicles/soviet/soviet_t70/t70_turret.py` | world_builder cycle |
| 399 | ported | `code/engine/object_defs/vehicles/soviet/soviet_zis_3_76mm_field_gun/soviet_zis_3.py` | world_builder cycle |
| 400 | ported | `code/engine/object_defs/vehicles/soviet/soviet_zis_3_76mm_field_gun/soviet_zis_3_turret.py` | world_builder cycle |
| 401 | ported | `code/engine/object_defs/vehicles/soviet/soviet_zis_5/gimp/soviet_zis_5.py` | world_builder cycle |
| 402 | ported | `code/engine/object_defs/weapons/guns/100mm_d_10.py` | world_builder cycle |
| 403 | ported | `code/engine/object_defs/weapons/guns/122mm_d_25t.py` | world_builder cycle |
| 404 | ported | `code/engine/object_defs/weapons/guns/1911.py` | world_builder cycle |
| 405 | ported | `code/engine/object_defs/weapons/guns/2cm_kwk38_l55.py` | world_builder cycle |
| 406 | ported | `code/engine/object_defs/weapons/guns/37mm_m1939_k61.py` | world_builder cycle |
| 407 | ported | `code/engine/object_defs/weapons/guns/45mm_19k.py` | world_builder cycle |
| 408 | ported | `code/engine/object_defs/weapons/guns/5cm_kwk39_l60.py` | world_builder cycle |
| 409 | ported | `code/engine/object_defs/weapons/guns/75mm_kwk37_l24.py` | world_builder cycle |
| 410 | ported | `code/engine/object_defs/weapons/guns/75mm_kwk40_l43.py` | world_builder cycle |
| 411 | ported | `code/engine/object_defs/weapons/guns/75mm_kwk40_l48.py` | world_builder cycle |
| 412 | ported | `code/engine/object_defs/weapons/guns/75mm_leig18.py` | world_builder cycle |
| 413 | ported | `code/engine/object_defs/weapons/guns/75mm_pak40.py` | world_builder cycle |
| 414 | ported | `code/engine/object_defs/weapons/guns/76mm_m1940_f34.py` | world_builder cycle |
| 415 | ported | `code/engine/object_defs/weapons/guns/7_5cm_pak39_L48.py` | world_builder cycle |
| 416 | ported | `code/engine/object_defs/weapons/guns/82mm_bm37.py` | world_builder cycle |
| 417 | ported | `code/engine/object_defs/weapons/guns/85mm_d_5s.py` | world_builder cycle |
| 418 | ported | `code/engine/object_defs/weapons/guns/85mm_zis_s_53.py` | world_builder cycle |
| 419 | ported | `code/engine/object_defs/weapons/guns/8_8cm_kwk36_l56.py` | world_builder cycle |
| 420 | ported | `code/engine/object_defs/weapons/guns/8_8cm_pak43_l71.py` | world_builder cycle |
| 421 | ported | `code/engine/object_defs/weapons/guns/8cmGrW34.py` | world_builder cycle |
| 422 | ported | `code/engine/object_defs/weapons/guns/c96.py` | world_builder cycle |
| 423 | ported | `code/engine/object_defs/weapons/guns/c96_red_9.py` | world_builder cycle |
| 424 | ported | `code/engine/object_defs/weapons/guns/dp28.py` | world_builder cycle |
| 425 | ported | `code/engine/object_defs/weapons/guns/dtm.py` | world_builder cycle |
| 426 | ported | `code/engine/object_defs/weapons/guns/fg42_type1.py` | world_builder cycle |
| 427 | ported | `code/engine/object_defs/weapons/guns/fg42_type2.py` | world_builder cycle |
| 428 | ported | `code/engine/object_defs/weapons/guns/g41w.py` | world_builder cycle |
| 429 | ported | `code/engine/object_defs/weapons/guns/k43.py` | world_builder cycle |
| 430 | ported | `code/engine/object_defs/weapons/guns/k43_sniper.py` | world_builder cycle |
| 431 | ported | `code/engine/object_defs/weapons/guns/kampfpistole.py` | world_builder cycle |
| 432 | ported | `code/engine/object_defs/weapons/guns/kar98k.py` | world_builder cycle |
| 433 | ported | `code/engine/object_defs/weapons/guns/kar98k_schiessbecher.py` | world_builder cycle |
| 434 | ported | `code/engine/object_defs/weapons/guns/kar98k_sniper.py` | world_builder cycle |
| 435 | ported | `code/engine/object_defs/weapons/guns/kar98k_zf41.py` | world_builder cycle |
| 436 | ported | `code/engine/object_defs/weapons/guns/luger_p08.py` | world_builder cycle |
| 437 | ported | `code/engine/object_defs/weapons/guns/mg15.py` | world_builder cycle |
| 438 | ported | `code/engine/object_defs/weapons/guns/mg151_15.py` | world_builder cycle |
| 439 | ported | `code/engine/object_defs/weapons/guns/mg151_20.py` | world_builder cycle |
| 440 | ported | `code/engine/object_defs/weapons/guns/mg151_drilling.py` | world_builder cycle |
| 441 | ported | `code/engine/object_defs/weapons/guns/mg26t.py` | world_builder cycle |
| 442 | ported | `code/engine/object_defs/weapons/guns/mg34.py` | world_builder cycle |
| 443 | ported | `code/engine/object_defs/weapons/guns/mg42.py` | world_builder cycle |
| 444 | ported | `code/engine/object_defs/weapons/guns/mosin_nagant.py` | world_builder cycle |
| 445 | ported | `code/engine/object_defs/weapons/guns/mosin_nagant_sniper.py` | world_builder cycle |
| 446 | ported | `code/engine/object_defs/weapons/guns/mp3008.py` | world_builder cycle |
| 447 | ported | `code/engine/object_defs/weapons/guns/mp35.py` | world_builder cycle |
| 448 | ported | `code/engine/object_defs/weapons/guns/mp40.py` | world_builder cycle |
| 449 | ported | `code/engine/object_defs/weapons/guns/nagant_m1895.py` | world_builder cycle |
| 450 | ported | `code/engine/object_defs/weapons/guns/nahverteidigungswaffe.py` | world_builder cycle |
| 451 | ported | `code/engine/object_defs/weapons/guns/ppk.py` | world_builder cycle |
| 452 | ported | `code/engine/object_defs/weapons/guns/pps43.py` | world_builder cycle |
| 453 | ported | `code/engine/object_defs/weapons/guns/ppsh41.py` | world_builder cycle |
| 454 | ported | `code/engine/object_defs/weapons/guns/ptrs_41.py` | world_builder cycle |
| 455 | ported | `code/engine/object_defs/weapons/guns/stg44.py` | world_builder cycle |
| 456 | ported | `code/engine/object_defs/weapons/guns/stg44_zf4.py` | world_builder cycle |
| 457 | ported | `code/engine/object_defs/weapons/guns/svt40.py` | world_builder cycle |
| 458 | ported | `code/engine/object_defs/weapons/guns/svt40_sniper.py` | world_builder cycle |
| 459 | ported | `code/engine/object_defs/weapons/guns/tt33.py` | world_builder cycle |
| 460 | ported | `code/engine/object_defs/weapons/guns/vg1_5.py` | world_builder cycle |
| 461 | ported | `code/engine/object_defs/weapons/guns/walther_p38.py` | world_builder cycle |
| 462 | ported | `code/engine/object_defs/weapons/magazines/100mm_d_10_magazine.py` | world_builder cycle |
| 463 | ported | `code/engine/object_defs/weapons/magazines/122mm_d_25t_magazine.py` | world_builder cycle |
| 464 | ported | `code/engine/object_defs/weapons/magazines/1911_magazine.py` | world_builder cycle |
| 465 | ported | `code/engine/object_defs/weapons/magazines/2cm_kwk38_l55_magazine.py` | world_builder cycle |
| 466 | ported | `code/engine/object_defs/weapons/magazines/37mm_m1939_k61_magazine.py` | world_builder cycle |
| 467 | ported | `code/engine/object_defs/weapons/magazines/45mm_19k_magazine.py` | world_builder cycle |
| 468 | ported | `code/engine/object_defs/weapons/magazines/5cm_kwk39_l60_magazine.py` | world_builder cycle |
| 469 | ported | `code/engine/object_defs/weapons/magazines/75mm_kwk37_l24_magazine.py` | world_builder cycle |
| 470 | ported | `code/engine/object_defs/weapons/magazines/75mm_kwk40_l43_magazine.py` | world_builder cycle |
| 471 | ported | `code/engine/object_defs/weapons/magazines/75mm_kwk40_l48_magazine.py` | world_builder cycle |
| 472 | ported | `code/engine/object_defs/weapons/magazines/75mm_leig18_magazine.py` | world_builder cycle |
| 473 | ported | `code/engine/object_defs/weapons/magazines/75mm_pak40_magazine.py` | world_builder cycle |
| 474 | ported | `code/engine/object_defs/weapons/magazines/76mm_m1940_f34_magazine.py` | world_builder cycle |
| 475 | ported | `code/engine/object_defs/weapons/magazines/7_5cm_pak39_L48_magazine.py` | world_builder cycle |
| 476 | ported | `code/engine/object_defs/weapons/magazines/82mm_bm37_magazine.py` | world_builder cycle |
| 477 | ported | `code/engine/object_defs/weapons/magazines/85mm_zis_s_53_magazine.py` | world_builder cycle |
| 478 | ported | `code/engine/object_defs/weapons/magazines/8_8cm_kwk36_l56_magazine.py` | world_builder cycle |
| 479 | ported | `code/engine/object_defs/weapons/magazines/8_8cm_pak43_l71_magazine.py` | world_builder cycle |
| 480 | ported | `code/engine/object_defs/weapons/magazines/GrW34_magazine.py` | world_builder cycle |
| 481 | ported | `code/engine/object_defs/weapons/magazines/c96_magazine.py` | world_builder cycle |
| 482 | ported | `code/engine/object_defs/weapons/magazines/c96_red_9_magazine.py` | world_builder cycle |
| 483 | ported | `code/engine/object_defs/weapons/magazines/dp28_magazine.py` | world_builder cycle |
| 484 | ported | `code/engine/object_defs/weapons/magazines/dtm_magazine.py` | world_builder cycle |
| 485 | ported | `code/engine/object_defs/weapons/magazines/fg42_type1_magazine.py` | world_builder cycle |
| 486 | ported | `code/engine/object_defs/weapons/magazines/fg42_type2_magazine.py` | world_builder cycle |
| 487 | ported | `code/engine/object_defs/weapons/magazines/g41w_magazine.py` | world_builder cycle |
| 488 | ported | `code/engine/object_defs/weapons/magazines/k43_magazine.py` | world_builder cycle |
| 489 | ported | `code/engine/object_defs/weapons/magazines/kampfpistole_magazine.py` | world_builder cycle |
| 490 | ported | `code/engine/object_defs/weapons/magazines/kar98k_magazine.py` | world_builder cycle |
| 491 | ported | `code/engine/object_defs/weapons/magazines/luger_p08_magazine.py` | world_builder cycle |
| 492 | ported | `code/engine/object_defs/weapons/magazines/mg151_15_belt.py` | world_builder cycle |
| 493 | ported | `code/engine/object_defs/weapons/magazines/mg151_20_belt.py` | world_builder cycle |
| 494 | ported | `code/engine/object_defs/weapons/magazines/mg15_drum_magazine.py` | world_builder cycle |
| 495 | ported | `code/engine/object_defs/weapons/magazines/mg26t_magazine.py` | world_builder cycle |
| 496 | ported | `code/engine/object_defs/weapons/magazines/mg34_belt.py` | world_builder cycle |
| 497 | ported | `code/engine/object_defs/weapons/magazines/mg34_drum_magazine.py` | world_builder cycle |
| 498 | ported | `code/engine/object_defs/weapons/magazines/mosin_magazine.py` | world_builder cycle |
| 499 | ported | `code/engine/object_defs/weapons/magazines/mp3008_magazine.py` | world_builder cycle |
| 500 | ported | `code/engine/object_defs/weapons/magazines/mp35_magazine.py` | world_builder cycle |
| 501 | ported | `code/engine/object_defs/weapons/magazines/mp40_magazine.py` | world_builder cycle |
| 502 | ported | `code/engine/object_defs/weapons/magazines/nagant_m1895_magazine.py` | world_builder cycle |
| 503 | ported | `code/engine/object_defs/weapons/magazines/p38_magazine.py` | world_builder cycle |
| 504 | ported | `code/engine/object_defs/weapons/magazines/panzerfaust_100_magazine.py` | world_builder cycle |
| 505 | ported | `code/engine/object_defs/weapons/magazines/panzerfaust_60_magazine.py` | world_builder cycle |
| 506 | ported | `code/engine/object_defs/weapons/magazines/panzerschreck_magazine.py` | world_builder cycle |
| 507 | ported | `code/engine/object_defs/weapons/magazines/ppk_magazine.py` | world_builder cycle |
| 508 | ported | `code/engine/object_defs/weapons/magazines/pps43_magazine.py` | world_builder cycle |
| 509 | ported | `code/engine/object_defs/weapons/magazines/ppsh41_box_magazine.py` | world_builder cycle |
| 510 | ported | `code/engine/object_defs/weapons/magazines/ppsh41_drum_magazine.py` | world_builder cycle |
| 511 | ported | `code/engine/object_defs/weapons/magazines/ptrs_41_magazine.py` | world_builder cycle |
| 512 | ported | `code/engine/object_defs/weapons/magazines/schiessbecher_grenade.py` | world_builder cycle |
| 513 | ported | `code/engine/object_defs/weapons/magazines/schiessbecher_grenade_heat.py` | world_builder cycle |
| 514 | ported | `code/engine/object_defs/weapons/magazines/stg44_magazine.py` | world_builder cycle |
| 515 | ported | `code/engine/object_defs/weapons/magazines/svt40_magazine.py` | world_builder cycle |
| 516 | ported | `code/engine/object_defs/weapons/magazines/tt33_magazine.py` | world_builder cycle |
| 517 | ported | `code/engine/object_defs/weapons/throwables/model24.py` | world_builder cycle |
| 518 | ported | `code/engine/object_defs/weapons/throwables/molotov_cocktail.py` | world_builder cycle |
| 519 | ported | `code/engine/object_defs/weapons/throwables/panzerfaust_100.py` | world_builder cycle |
| 520 | ported | `code/engine/object_defs/weapons/throwables/panzerfaust_60.py` | world_builder cycle |
| 521 | ported | `code/engine/object_defs/weapons/throwables/panzerschreck.py` | world_builder cycle |
| 522 | ported | `code/engine/object_defs/weapons/throwables/rg_42_grenade.py` | world_builder cycle |
| 523 | ported | `code/engine/object_defs/weapons/throwables/rpg43.py` | world_builder cycle |
| 524 | ported | `code/ai/ai_faction_strategic.py` |  |
| 525 | ported | `code/engine/game_menu.py` |  |
| 526 | ported | `code/engine/squad_builder.py` |  |
| 527 | ported | `code/engine/strategic_menu.py` |  |
| 528 | ported | `code/engine/world_menu.py` |  |
| 529 | ported | `code/ai/ai_faction_tactical.py` |  |
| 530 | ported | `code/engine/world.py` |  |
| 531 | ported | `code/engine/strategic_map.py` | sqlite3 |
| 532 | ported | `code/tools/projectile_data_tool.py` | pygame, sqlite3 |
| 533 | ported | `code/tools/squad_data_tool.py` | pygame, sqlite3 |
| 534 | ported | `code/tools/image_tool.py` | pygame |
| 535 | ported | `code/engine/graphics_2d_pygame.py` | pygame |
| 536 | ported | `code/twe.py` | pygame |
