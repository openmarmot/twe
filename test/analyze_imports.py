"""Dependency order for the TypeScript port.

Reads every code/**/*.py import (AST, plus world_builder's runtime
importlib walk of engine/object_defs). Prints a markdown table, leaves
first. graphics_2d_pygame and twe are pushed as late as the graph allows.

A cycle through engine.world_builder is real: AI modules and object
definitions import world_builder while it imports them. The table keeps
that cycle as one block. Inside the block, edges that point back at
world_builder are ignored so the list is a usable port order: helpers,
then the AI classes world_builder constructs, then world_builder, then
the object definitions.

Status values are maintained by hand in PORTED / PARTIAL below.
Regenerate the table with: python3 test/analyze_imports.py
"""

import ast
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CODE = ROOT / "code"

PORTED = {
    "engine/math_2d.py": "ported",
    "engine/battlegroup_generator.py": "ported",
    "engine/global_finance.py": "ported",
    "engine/object_registry.py": "ported",
    "engine/tactical_order.py": "ported",
    "engine/vehicle_order.py": "ported",
    "engine/vehicle_role.py": "ported",
    "engine/fire_mission.py": "ported",
    "engine/map_object.py": "ported",
    "engine/hit_data.py": "ported",
    "engine/log.py": "ported",
    "engine/world_radio.py": "ported",
    "engine/name_gen.py": "ported",
    "engine/penetration_calculator.py": "ported",
    "engine/world_object.py": "ported",
    "engine/world_builder.py": "partial",
    "ai/ai_coffee_grinder.py": "ported",
    "engine/object_defs/components/coffee_grinder.py": "ported",
    "engine/object_defs/terrain/ground_coffee.py": "ported",
    "ai/ai_human_vehicle_crew_action.py": "ported",
    "ai/ai_battery.py": "ported",
    "ai/ai_optic.py": "ported",
    "ai/ai_none.py": "ported",
    "ai/ai_consumable.py": "ported",
    "ai/ai_medical.py": "ported",
    "ai/ai_wearable.py": "ported",
    "ai/ai_magazine.py": "ported",
    "ai/ai_wheel.py": "ported",
    "ai/ai_container.py": "ported",
}

files = sorted(CODE.rglob("*.py"))


def module_id(path: Path):
    rel = path.relative_to(CODE).with_suffix("")
    parts = list(rel.parts)
    if parts[-1] == "__init__":
        parts = parts[:-1]
    if not parts:
        return None
    # _init_.py is not a package __init__. Keep it as its own file.
    return ".".join(parts)


mod_of = {}
path_of = {}
for path in files:
    mod = module_id(path)
    if mod is None:
        continue
    mod_of[path] = mod
    path_of[mod] = path.relative_to(ROOT).as_posix()


def resolve(name):
    parts = name.split(".")
    for i in range(len(parts), 0, -1):
        cand = ".".join(parts[:i])
        if cand in path_of:
            return cand
    return None


deps = {mod: set() for mod in path_of}
external = {mod: set() for mod in path_of}


class Visitor(ast.NodeVisitor):
    def __init__(self, current):
        self.current = current

    def add(self, name, level=0):
        if not name and not level:
            return
        if level:
            parts = self.current.split(".")
            pkg = parts[:-1]
            if level - 1 > len(pkg):
                return
            prefix = pkg[: len(pkg) - (level - 1)] if level > 1 else pkg
            full = ".".join(prefix + ([name] if name else []))
        else:
            full = name
        found = resolve(full)
        if found and found != self.current:
            deps[self.current].add(found)
        elif found is None and full:
            external[self.current].add(full.split(".")[0])

    def visit_Import(self, node):
        for alias in node.names:
            self.add(alias.name)

    def visit_ImportFrom(self, node):
        if node.level and not node.module:
            for alias in node.names:
                self.add(alias.name, node.level)
        else:
            self.add(node.module or "", node.level)


for path, mod in mod_of.items():
    tree = ast.parse(path.read_text(encoding="utf-8", errors="replace"))
    Visitor(mod).visit(tree)

# world_builder loads every object definition at the end of import.
dynamic = []
for path in (CODE / "engine" / "object_defs").rglob("*.py"):
    if path.name.startswith("_"):
        continue
    mod = mod_of.get(path)
    if mod:
        deps["engine.world_builder"].add(mod)
        dynamic.append(mod)

# Strongly connected components (Tarjan).
index = 0
stack = []
onstack = set()
indices = {}
low = {}
sccs = []


def strong(node):
    global index
    indices[node] = index
    low[node] = index
    index += 1
    stack.append(node)
    onstack.add(node)
    for nxt in deps[node]:
        if nxt not in indices:
            strong(nxt)
            low[node] = min(low[node], low[nxt])
        elif nxt in onstack:
            low[node] = min(low[node], indices[nxt])
    if low[node] == indices[node]:
        comp = []
        while True:
            nxt = stack.pop()
            onstack.remove(nxt)
            comp.append(nxt)
            if nxt == node:
                break
        sccs.append(comp)


for mod in sorted(path_of):
    if mod not in indices:
        strong(mod)

comp_of = {}
for comp in sccs:
    for mod in comp:
        comp_of[mod] = comp

cycle_mods = set()
for comp in sccs:
    if len(comp) > 1:
        cycle_mods.update(comp)

# Component graph. An edge comp_dep -> comp means comp imports comp_dep,
# so comp_dep is emitted first.
comp_id = {}
for i, comp in enumerate(sccs):
    for mod in comp:
        comp_id[mod] = i

comp_deps = defaultdict(set)  # comp -> comps it depends on
comp_children = defaultdict(set)
for mod, items in deps.items():
    for item in items:
        if comp_id[item] != comp_id[mod]:
            comp_deps[comp_id[mod]].add(comp_id[item])
            comp_children[comp_id[item]].add(comp_id[mod])

depth = {}


def get_depth(mod, seen=None):
    if mod in depth:
        return depth[mod]
    if seen is None:
        seen = set()
    if mod in seen:
        return 0
    seen.add(mod)
    outside = [item for item in deps[mod] if item in path_of and item not in cycle_mods]
    if mod in cycle_mods:
        depth[mod] = 1 + (max(get_depth(item, seen) for item in outside) if outside else 0)
    elif not deps[mod]:
        depth[mod] = 0
    else:
        depth[mod] = 1 + max(get_depth(item, seen) for item in deps[mod] if item in path_of)
    seen.remove(mod)
    return depth[mod]


for mod in path_of:
    get_depth(mod)


def comp_late(cid):
    late = 0
    for mod in sccs[cid]:
        if mod == "twe":
            late = max(late, 3)
        elif mod == "engine.graphics_2d_pygame":
            late = max(late, 2)
        elif "pygame" in external[mod]:
            late = max(late, 1)
    return late

def comp_key(cid):
    # Leaves (depth 0) stay ahead of modules that only just became ready.
    # pygame modules, the renderer, and twe.py wait behind everything else
    # that is already unblocked.
    d = max(depth[mod] for mod in sccs[cid])
    first = sorted(path_of[mod] for mod in sccs[cid])[0]
    return (comp_late(cid), d, first)

indeg = {i: len(comp_deps[i]) for i in range(len(sccs))}
ready = sorted([i for i in range(len(sccs)) if indeg[i] == 0], key=comp_key)
comp_order = []
while ready:
    cid = ready.pop(0)
    comp_order.append(cid)
    for child in comp_children[cid]:
        indeg[child] -= 1
        if indeg[child] == 0:
            ready.append(child)
    ready.sort(key=comp_key)

if len(comp_order) != len(sccs):
    raise SystemExit("component graph is still cyclic")


def order_cycle(members):
    """AI and map code, then world_builder, then object_defs.

    Edges back into world_builder are what close the cycle. Ignoring
    them only for this inner list puts callees before world_builder
    and object definitions after it.
    """
    members = set(members)
    head = sorted(mod for mod in members if not mod.startswith("engine.object_defs."))
    inner_deps = {}
    for mod in head:
        inner_deps[mod] = {
            item for item in deps[mod]
            if item in head and item != "engine.world_builder"
        }
    indeg_inner = {mod: len(inner_deps[mod]) for mod in head}
    children = defaultdict(set)
    for mod, items in inner_deps.items():
        for item in items:
            children[item].add(mod)
    ready_inner = sorted([mod for mod in head if indeg_inner[mod] == 0], key=lambda m: path_of[m])
    ordered = []
    while ready_inner:
        mod = ready_inner.pop(0)
        ordered.append(mod)
        for child in children[mod]:
            indeg_inner[child] -= 1
            if indeg_inner[child] == 0:
                ready_inner.append(child)
        ready_inner.sort(key=lambda m: path_of[m])
    if len(ordered) != len(head):
        leftover = [mod for mod in head if mod not in set(ordered)]
        ordered.extend(sorted(leftover, key=lambda m: path_of[m]))
    if "engine.world_builder" in ordered:
        ordered.remove("engine.world_builder")
        ordered.append("engine.world_builder")
    objects = sorted(
        (mod for mod in members if mod.startswith("engine.object_defs.")),
        key=lambda m: path_of[m],
    )
    return ordered + objects


order = []
for cid in comp_order:
    comp = sccs[cid]
    if len(comp) == 1:
        order.append(comp[0])
    else:
        order.extend(order_cycle(comp))

if len(order) != len(path_of) or len(set(order)) != len(path_of):
    raise SystemExit("order lost modules: %d vs %d" % (len(order), len(path_of)))


def status_of(mod):
    rel = path_of[mod][len("code/"):]
    return PORTED.get(rel, "not-started")


def notes_of(mod):
    notes = []
    if "pygame" in external[mod]:
        notes.append("pygame")
    if "sqlite3" in external[mod]:
        notes.append("sqlite3")
    if mod in cycle_mods:
        notes.append("world_builder cycle")
    if mod == "engine.world_builder":
        notes.append("partial: spawn_object and the coffee-grinder cycle only")
    if mod == "engine._init_":
        notes.append("misnamed file, not a package __init__, imported by nothing")
    if not deps[mod] and mod not in cycle_mods and "pygame" not in external[mod] and "sqlite3" not in external[mod]:
        if status_of(mod) == "not-started":
            notes.append("leaf")
    return ", ".join(notes)


print("| # | status | module | notes |")
print("|---:|---|---|---|")
for i, mod in enumerate(order, 1):
    print("| %d | %s | `%s` | %s |" % (i, status_of(mod), path_of[mod], notes_of(mod)))

print()
print("modules %d" % len(order))
print("cycle %d" % len(cycle_mods))
print("dynamic object defs %d" % len(dynamic))
print("ported %d" % sum(1 for mod in order if status_of(mod) == "ported"))
print("partial %d" % sum(1 for mod in order if status_of(mod) == "partial"))
print("pygame %d" % sum(1 for mod in order if "pygame" in external[mod]))
print("sqlite %d" % sum(1 for mod in order if "sqlite3" in external[mod]))
