"""The house behind the lawn: every light the hardware store had, on one roof.

Draws one wide picture from where the visitor stands, with the lights kept apart in groups (windows, two halves of the
coloured strings, the sign, the night), and the distance of every dot. The page puts it up as a relief behind the lawn
and lets the groups blink.

  python house.py out.npz --wide 3072 --spp 96 --threads 3
"""

import argparse
import math
import random
import sys
from pathlib import Path

import bpy  # noqa: I001  (bpy has to come before mathutils)
import numpy as np
from mathutils import Matrix, Vector, noise

LEFT, RIGHT, LOW, HIGH = -0.98, 0.98, -0.20, 0.66       # what the picture shows, at a distance of one metre
EYE, NEAR = Vector((0, -9, 1.7)), 1.0
GROUPS = ("windows", "one", "two", "sign", "night")
COLOURS = {"red": (1, 0.03, 0.02), "green": (0.03, 0.95, 0.10), "blue": (0.05, 0.16, 1), "amber": (1, 0.46, 0.04), "pink": (1, 0.10, 0.42), "warm": (1, 0.66, 0.30), "white": (0.85, 0.92, 1)}
MIX = ["red", "green", "blue", "amber", "pink"]
rnd = random.Random(24)
mats, meshes = {}, {}


def principled(name, colour, rough=0.6, **more):
    if name in mats:
        return mats[name]
    m = mats[name] = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*colour, 1)
    b.inputs["Roughness"].default_value = rough
    for k, v in more.items():
        b.inputs[k.replace("_", " ")].default_value = v
    return m


def glowing(name, colour, power, lit=True):
    if name in mats:
        return mats[name]
    m = mats[name] = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()
    e, out = t.nodes.new("ShaderNodeEmission"), t.nodes.new("ShaderNodeOutputMaterial")
    e.inputs[0].default_value, e.inputs[1].default_value = (*colour, 1), power
    t.links.new(e.outputs[0], out.inputs[0])
    if not lit:
        m.cycles.emission_sampling = "NONE"
    return m


def add(name, data, mat=None, at=None, group=None):
    o = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(o)
    if mat and not data.materials:
        data.materials.append(mat)
    if at is not None:
        o.matrix_world = at if isinstance(at, Matrix) else Matrix.Translation(at)
    if group:
        o.lightgroup = group
    return o


def solid(name, points, faces, mat, smooth=False, at=None, group=None):
    d = bpy.data.meshes.new(name)
    d.from_pydata([tuple(p) for p in points], [], faces)
    d.update()
    if smooth:
        d.shade_smooth()
    return add(name, d, mat, at, group)


def box(name, lo, hi, mat, group=None, bevel=0.0):
    (a, b, c), (x, y, z) = lo, hi
    o = solid(name, [(a, b, c), (x, b, c), (x, y, c), (a, y, c), (a, b, z), (x, b, z), (x, y, z), (a, y, z)], [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], mat, group=group)
    if bevel:
        m = o.modifiers.new("soft", "BEVEL")
        m.width, m.segments = bevel, 3
    return o


def tube(name, points, radius, mat, group=None, closed=False):
    c = bpy.data.curves.new(name, "CURVE")
    c.dimensions, c.bevel_depth, c.bevel_resolution, c.resolution_u = "3D", radius, 3, 1
    s = c.splines.new("POLY")
    s.points.add(len(points) - 1)
    for p, q in zip(s.points, points):
        p.co = (*q, 1)
    s.use_cyclic_u = closed
    return add(name, c, mat, group=group)


def ball_mesh(radius, tall=1.0, fine=2):
    key = (radius, tall, fine)
    if key not in meshes:
        import bmesh
        b, d = bmesh.new(), bpy.data.meshes.new("ball")
        bmesh.ops.create_icosphere(b, subdivisions=fine, radius=radius, matrix=Matrix.Diagonal((1, 1, tall, 1)))
        b.to_mesh(d)
        b.free()
        d.shade_smooth()
        meshes[key] = d
    return meshes[key]


count = [0]


def bulb(at, colour, group, size=0.045, power=2.6, shine=11.0, every=1):
    """One bulb: a small shining ball, and a lamp in the same place that lights what is around it."""
    count[0] += 1
    key = ("bulb", colour, size)
    if key not in meshes:
        d = ball_mesh(size, 1.35).copy()
        d.materials.append(glowing(f"bulb-{colour}", COLOURS[colour], shine, False))
        meshes[key] = d
    o = add("bulb", meshes[key], None, at, group)
    o.visible_diffuse = o.visible_shadow = False
    if count[0] % every == 0:
        lamp(at, COLOURS[colour], power * every, group, 0.05)


def lamp(at, colour, power, group, size=0.05):
    key = ("lamp", colour, power, size)
    if key not in meshes:
        d = meshes[key] = bpy.data.lights.new("lamp", "POINT")
        d.energy, d.color, d.shadow_soft_size = power, colour, size
    o = bpy.data.objects.new("lamp", meshes[key])
    o.location, o.lightgroup = at, group
    o.visible_camera = o.visible_glossy = False
    bpy.context.scene.collection.objects.link(o)
    return o


def along(points, spacing):
    """Places every `spacing` metres along a line."""
    out, left = [], 0.0
    for a, b in zip(points, points[1:]):
        a, b = Vector(a), Vector(b)
        long = (b - a).length
        t = left
        while t < long:
            out.append(a.lerp(b, t / long))
            t += spacing
        left = t - long
    return out


def string(points, colours=None, spacing=0.27, hang=0.05, **more):
    """A string of coloured lights along an edge. Every second bulb belongs to the other half, for the blinking."""
    colours = colours or MIX
    wire = principled("wire", (0.01, 0.03, 0.015), 0.5)
    tube("wire", [Vector(p) + Vector((0, -0.02, 0)) for p in points], 0.012, wire)
    for i, p in enumerate(along(points, spacing)):
        bulb(p + Vector((rnd.uniform(-0.01, 0.01), -0.05, -hang + rnd.uniform(-0.012, 0.012))), colours[i % len(colours)], "one" if i % 2 == 0 else "two", **more)


def icicles(a, b, spacing=0.16):
    """The white curtain of small lights that hangs from a gutter."""
    wire = principled("wire-white", (0.7, 0.72, 0.75), 0.5)
    tube("wire", [a, b], 0.01, wire)
    for i, p in enumerate(along([a, b], spacing)):
        n = [2, 4, 3, 5, 2, 3, 6, 3][i % 8]
        tube("wire", [p, p - Vector((0, 0, 0.085 * n))], 0.004, wire)
        for k in range(1, n + 1):
            bulb(p + Vector((rnd.uniform(-0.012, 0.012), -0.02, -0.085 * k)), "warm", "windows", 0.022, 0.42, 9.0, 3)


# ---------------------------------------------------------------- the building

def siding(name, x0, x1, y, z0, z1, mat, peak=None, board=0.17, holes=()):
    """Clapboards on a wall that looks at the street. With `peak`, the wall ends in a gable. `holes`: (x0, x1, z0, z1)."""
    points, faces = [], []
    n = math.ceil((max(z1, peak or 0) - z0) / board)
    for i in range(n):
        a, b = z0 + i * board, z0 + (i + 1) * board
        def width(z):
            if z <= z1 or not peak:
                return x0, x1
            t = min(1, (z - z1) / (peak - z1))
            m = (x0 + x1) / 2
            return x0 + (m - x0) * t, x1 + (m - x1) * t
        if not peak and a >= z1:
            break
        b = b if peak else min(b, z1)
        (l0, r0), (l1, r1) = width(a), width(b)
        pieces, at = [], (l0, l1)
        for p, q, r, s in sorted(h for h in holes if h[2] < (a + b) / 2 < h[3]):
            pieces.append((*at, p, p))
            at = (q, q)
        for u0, u1, v0, v1 in [*pieces, (*at, r0, r1)]:
            k = len(points)
            points += [(u0, y - 0.028, a), (v0, y - 0.028, a), (v1, y - 0.004, b), (u1, y - 0.004, b), (u0, y, a), (v0, y, a)]
            faces += [(k, k + 1, k + 2, k + 3), (k + 4, k + 5, k + 1, k)]
    return solid(name, points, faces, mat)


def snow_sheet(name, corner, u, v, thick, step=0.16, seed=0.0, droop=0.12):
    """Snow that lies on a flat piece: thick in the middle, round at the edges, a little uneven."""
    corner, u, v = Vector(corner), Vector(u), Vector(v)
    n = u.cross(v).normalized()
    if n.z < 0:
        n = -n
    a, b = max(4, round(u.length / step)), max(4, round(v.length / step))
    points, faces = [], []
    for j in range(b + 1):
        for i in range(a + 1):
            s, t = i / a, j / b
            edge = min(s * u.length, (1 - s) * u.length, t * v.length, (1 - t) * v.length)
            round_ = math.sqrt(max(0, 1 - (1 - min(1, edge / (thick * 1.3))) ** 2))
            p = corner + u * s + v * t
            points.append(p + n * (thick * round_ * (0.82 + 0.42 * noise.noise(p * 0.9 + Vector((seed, 0, 0)))) + 0.02 * noise.noise(p * 3.1)) - Vector((0, 0, droop * (1 - min(1, edge / 0.12)) * 0.4)))
    for j in range(b):
        for i in range(a):
            k = j * (a + 1) + i
            faces.append((k, k + 1, k + a + 2, k + a + 1))
    return solid(name, points, faces, principled("snow", (0.86, 0.89, 0.95), 0.55, Specular_IOR_Level=0.3), True)


def window(x, z, w, h, y, shade=0.0, power=5.0, frame="green", room=False):
    white = principled("trim", (0.78, 0.78, 0.76), 0.45)
    for lo, hi in (((x - w / 2 - 0.11, z - h / 2 - 0.10), (x - w / 2, z + h / 2 + 0.12)), ((x + w / 2, z - h / 2 - 0.10), (x + w / 2 + 0.11, z + h / 2 + 0.12)), ((x - w / 2 - 0.16, z + h / 2), (x + w / 2 + 0.16, z + h / 2 + 0.14)), ((x - w / 2 - 0.2, z - h / 2 - 0.13), (x + w / 2 + 0.2, z - h / 2))):
        box("trim", (lo[0], y - 0.09, lo[1]), (hi[0], y + 0.02, hi[1]), white)
    for k in range(1, 3 if w > 1.5 else 2):
        q = x - w / 2 + w * k / (3 if w > 1.5 else 2)
        box("bar", (q - 0.02, y - 0.05, z - h / 2), (q + 0.02, y, z + h / 2), white)
    box("bar", (x - w / 2, y - 0.05, z - 0.02), (x + w / 2, y, z + 0.02), white)
    snow_sheet("sill", (x - w / 2 - 0.2, y - 0.17, z - h / 2 + 0.0), (w + 0.4, 0, 0), (0, 0.16, 0), 0.07, 0.05)
    if room:
        # A living room: warm wall, a tree with its own lights
        warm = principled("wall-inside", (0.75, 0.52, 0.30), 0.9)
        for lo, hi in (((x - w / 2 - 0.4, y + 2.2, z - h / 2 - 0.5), (x + w / 2 + 0.4, y + 2.3, z + h / 2 + 0.5)), ((x - w / 2 - 0.5, y + 0.1, z - h / 2 - 0.6), (x + w / 2 + 0.5, y + 2.3, z - h / 2 - 0.5)), ((x - w / 2 - 0.5, y + 0.1, z - h / 2 - 0.6), (x - w / 2 - 0.4, y + 2.3, z + h / 2 + 0.5)), ((x + w / 2 + 0.4, y + 0.1, z - h / 2 - 0.6), (x + w / 2 + 0.5, y + 2.3, z + h / 2 + 0.5))):
            box("inside", lo, hi, warm)
        lamp((x - 0.55, y + 1.0, z + 0.55), COLOURS["warm"], 42, "windows", 0.12)
        green = principled("tree", (0.02, 0.10, 0.03), 0.8)
        for k in range(4):
            cone((x + 0.35, y + 1.1, z - 0.75 + 0.33 * k), 0.55 - 0.11 * k, 0.5, green)
        for k in range(26):
            a, t = k * 2.4, k / 26
            bulb(Vector((x + 0.35 + (0.52 - 0.45 * t) * math.cos(a), y + 1.1 - abs((0.52 - 0.45 * t) * math.sin(a)), z - 0.7 + 1.35 * t)), MIX[k % 5], "one" if k % 2 else "two", 0.028, 0.5, 9)
        bulb(Vector((x + 0.35, y + 1.0, z + 0.72)), "amber", "windows", 0.07, 2, 12)
    else:
        solid("pane", [(x - w / 2, y + 0.02, z - h / 2), (x + w / 2, y + 0.02, z - h / 2), (x + w / 2, y + 0.02, z + h / 2), (x - w / 2, y + 0.02, z + h / 2)], [(0, 1, 2, 3)], glowing(f"pane{power}", (1, 0.60, 0.24), power), group="windows")
        cloth = principled("curtain", (0.62, 0.40, 0.22), 0.9, Transmission_Weight=0.0)
        for side in (-1, 1):
            n, pts, fc = 14, [], []
            for i in range(n + 1):
                t = i / n
                q = x + side * (w / 2 - t * w * (0.24 + shade))
                pts += [(q, y + 0.0 + 0.018 * math.sin(i * 1.9), z + h / 2), (q + side * 0.03 * t, y + 0.0 + 0.018 * math.sin(i * 1.9 + 0.4), z - h / 2)]
                if i:
                    fc.append((2 * i - 2, 2 * i, 2 * i + 1, 2 * i - 1))
            solid("curtain", pts, fc, glowing("curtain-lit", (1, 0.42, 0.14), power * 0.42), True, group="windows")
    if frame:
        e = 0.17
        string([(x - w / 2 - e, y - 0.1, z - h / 2 - e + 0.05), (x - w / 2 - e, y - 0.1, z + h / 2 + e), (x + w / 2 + e, y - 0.1, z + h / 2 + e), (x + w / 2 + e, y - 0.1, z - h / 2 - e + 0.05)], [frame] if isinstance(frame, str) else frame, 0.2, 0.0, size=0.036, power=1.5)


def cone(at, radius, high, mat, sides=28):
    pts = [(at[0], at[1], at[2] + high)] + [(at[0] + radius * (1 + 0.12 * (i % 2)) * math.cos(math.tau * i / sides), at[1] + radius * (1 + 0.12 * (i % 2)) * math.sin(math.tau * i / sides), at[2]) for i in range(sides)]
    return solid("cone", pts, [(0, 1 + i, 1 + (i + 1) % sides) for i in range(sides)], mat, True)


def wreath(at, radius, power=1.2):
    green = principled("wreath", (0.015, 0.07, 0.02), 0.85)
    for k in range(120):
        a, t = rnd.uniform(0, math.tau), rnd.uniform(0, math.tau)
        p = Vector(at) + Vector(((radius + 0.07 * math.cos(t)) * math.cos(a), -0.05 + 0.06 * math.sin(t), (radius + 0.07 * math.cos(t)) * math.sin(a)))
        d = Vector((rnd.uniform(-1, 1), rnd.uniform(-0.6, 0.2), rnd.uniform(-1, 1))).normalized() * 0.12
        solid("twig", [p - d * 0.4 + Vector((0, 0, 0.02)), p + d, p - d * 0.4 - Vector((0, 0, 0.02))], [(0, 1, 2)], green)
    for k in range(round(radius * 24)):
        a = math.tau * k / round(radius * 24)
        bulb(Vector(at) + Vector((radius * math.cos(a), -0.14, radius * math.sin(a))), MIX[k % 5], "one" if k % 2 else "two", 0.024, power * 0.5, 9)
    red = principled("bow", (0.55, 0.01, 0.015), 0.35)
    for s in (-1, 1):
        solid("bow", [Vector(at) + Vector(v) for v in ((0, -0.18, -radius), (s * 0.24, -0.2, -radius + 0.12), (s * 0.24, -0.2, -radius - 0.10), (s * 0.05, -0.18, -radius - 0.03), (s * 0.16, -0.18, -radius - 0.38), (s * 0.03, -0.18, -radius - 0.36))], [(0, 1, 2), (0, 4, 5)], red)


LETTERS = {                                                # lines of each letter in a box 1 high, and how wide it is
    "L": (0.56, [[(0, 1), (0, 0), (0.56, 0)]]),
    "E": (0.58, [[(0.58, 1), (0, 1), (0, 0), (0.58, 0)], [(0, 0.5), (0.48, 0.5)]]),
    "T": (0.70, [[(0, 1), (0.70, 1)], [(0.35, 1), (0.35, 0)]]),
    "D": (0.66, [[(0, 0), (0, 1), (0.30, 1), (0.52, 0.90), (0.65, 0.68), (0.66, 0.5), (0.65, 0.32), (0.52, 0.10), (0.30, 0), (0, 0)]]),
    "O": (0.74, [[(0.37 + 0.37 * math.sin(a), 0.5 + 0.5 * math.cos(a)) for a in [math.tau * i / 28 for i in range(29)]]]),
    "W": (0.98, [[(0, 1), (0.24, 0), (0.49, 0.78), (0.74, 0), (0.98, 1)]]),
    "N": (0.68, [[(0, 0), (0, 1), (0.68, 0), (0.68, 1)]]),
}


def sign(text, middle, high, lean=0.10):
    """LET DOWN in light bulbs, on a frame on the roof."""
    red, steel, gap = principled("tray", (0.42, 0.006, 0.012), 0.35), principled("steel", (0.10, 0.10, 0.11), 0.5, Metallic=0.6), 0.31
    wide = sum(LETTERS[c][0] if c != " " else 0.34 for c in text) * high + gap * (len(text) - 1)
    x = middle[0] - wide / 2
    def place(u, v, out=0.0):
        return Vector((x + u * high, middle[1] + lean * v * high - out, middle[2] + v * high))
    for c in text:
        if c == " ":
            x += 0.34 * high + gap
            continue
        w, lines = LETTERS[c]
        for line in lines:
            pts = [place(u, v) for u, v in line]
            t = tube("tray", pts, 0.17, red, closed=line[0] == line[-1])
            t.data.bevel_resolution = 2
            for q in (pts[0], pts[-1]):
                add("cap", ball_mesh(0.17), red, q)
            for q in along(pts, 0.185):
                bulb(q - Vector((0, 0.19, 0)), "amber", "sign", 0.058, 5.0, 15.0)
        for u in (0.05, w - 0.05):
            tube("leg", [place(u, 0.4, -0.2), place(u, -0.28, -0.7)], 0.03, steel)
            tube("leg", [place(u, 0.0, -0.05), place(u, -0.35, -0.05)], 0.03, steel)
        x += w * high + gap
    return wide


def bush(at, r, lights=70):
    leaf = principled("bush", (0.02, 0.055, 0.02), 0.9)
    at = Vector(at)
    d = ball_mesh(1.0, 1.0, 4).copy()
    for v in d.vertices:
        p = v.co.copy()
        v.co = Vector((p.x * r[0], p.y * r[1], p.z * r[2])) * (1 + 0.16 * noise.noise(p * 3.2 + at) + 0.07 * noise.noise(p * 9 + at))
    add("bush", d, leaf, at)
    s = ball_mesh(1.0, 1.0, 4).copy()
    for v in s.vertices:
        p = v.co.copy()
        up = max(0, p.z - 0.30)
        v.co = Vector((p.x * r[0], p.y * r[1], p.z * r[2])) * (1.0 + 0.16 * noise.noise(p * 3.2 + at) + (0.13 * min(1, up * 3) if up else -0.12))
    s.shade_smooth()
    add("bush-snow", s, principled("snow", (0.86, 0.89, 0.95), 0.55), at + Vector((0, 0, 0.02)))
    k = 0
    for i in range(lights * 3):
        z = 0.9 - 1.5 * (i + 0.5) / (lights * 3)
        a = i * 2.39996
        q = Vector((math.sqrt(max(0, 1 - z * z)) * math.cos(a), math.sqrt(max(0, 1 - z * z)) * math.sin(a), z))
        if q.y > 0.35:
            continue
        k += 1
        bulb(at + Vector((q.x * r[0], q.y * r[1], q.z * r[2])) * 1.13, MIX[k % 5], "one" if k % 2 else "two", 0.026, 0.55, 8.5, 2)


def cane(at, high=1.15, turn=1):
    """A plastic candy cane with a lamp in it."""
    m = mats.get("cane")
    if not m:
        m = glowing("cane", (1, 1, 1), 1.0)
        t = m.node_tree
        g, s, w, r, e = t.nodes.new("ShaderNodeNewGeometry"), t.nodes.new("ShaderNodeSeparateXYZ"), t.nodes.new("ShaderNodeMath"), t.nodes.new("ShaderNodeMath"), next(n for n in t.nodes if n.type == "EMISSION")
        f, c, a = t.nodes.new("ShaderNodeMath"), t.nodes.new("ShaderNodeMixRGB"), t.nodes.new("ShaderNodeMath")
        a.operation, w.operation, w.inputs[1].default_value, f.operation, r.operation, r.inputs[1].default_value = "ADD", "MULTIPLY", 5.2, "FRACT", "GREATER_THAN", 0.5
        t.links.new(g.outputs[0], s.inputs[0]); t.links.new(s.outputs[2], a.inputs[0]); t.links.new(s.outputs[0], a.inputs[1]); t.links.new(a.outputs[0], w.inputs[0]); t.links.new(w.outputs[0], f.inputs[0]); t.links.new(f.outputs[0], r.inputs[0]); t.links.new(r.outputs[0], c.inputs[0])
        c.inputs[1].default_value, c.inputs[2].default_value = (1, 0.80, 0.62, 1), (1, 0.02, 0.02, 1)
        t.links.new(c.outputs[0], e.inputs[0])
        e.inputs[1].default_value = 1.5
    pts = [Vector(at) + Vector((0, 0, z)) for z in (0, high * 0.5, high)] + [Vector(at) + Vector((turn * (0.17 - 0.17 * math.cos(a)), 0, high + 0.17 * math.sin(a))) for a in [math.pi * i / 10 * 1.1 for i in range(1, 11)]]
    tube("cane", pts, 0.055, m, "windows")


def candle(at, high=1.25):
    """The hollow plastic candle that stands beside every such front door."""
    body = glowing("candle", (1, 0.05, 0.03), 1.1)
    tube("candle", [Vector(at), Vector(at) + Vector((0, 0, high))], 0.13, body, "windows")
    add("top", ball_mesh(0.14, 0.5), glowing("wax", (1, 0.62, 0.36), 1.6), Vector(at) + Vector((0, 0, high)), "windows")
    bulb(Vector(at) + Vector((0, 0, high + 0.2)), "amber", "windows", 0.085, 7, 14)
    white = principled("trim", (0.78, 0.78, 0.76), 0.45)
    box("foot", (at[0] - 0.2, at[1] - 0.2, at[2]), (at[0] + 0.2, at[1] + 0.2, at[2] + 0.12), white, bevel=0.03)


def pine(at, high, r, mat):
    n = 9
    for k in range(n):
        t = k / n
        cone((at[0], at[1], at[2] + high * (0.10 + 0.86 * t)), r * (1 - t) ** 0.85 + 0.12, high * 0.24, mat, 34)
        if at[1] < 32:
            cone((at[0], at[1], at[2] + high * (0.135 + 0.86 * t)), (r * (1 - t) ** 0.85 + 0.12) * 0.72, high * 0.215, principled("snow-far", (0.62, 0.66, 0.76), 0.7), 34)


def bare_tree(at, high, mat, seed):
    r = random.Random(seed)
    def limb(p, d, long, thick, deep):
        pts = [p]
        for _ in range(4):
            d = (d + Vector((r.uniform(-0.16, 0.16), r.uniform(-0.16, 0.16), r.uniform(-0.03, 0.12)))).normalized()
            pts.append(pts[-1] + d * long / 4)
        tube("limb", pts, thick, mat)
        if deep:
            for _ in range(3 if deep > 1 else 4):
                q = pts[r.choice([2, 3, 4])]
                limb(q, (d + Vector((r.uniform(-0.9, 0.9), r.uniform(-0.7, 0.7), r.uniform(-0.1, 0.55)))).normalized(), long * r.uniform(0.55, 0.75), thick * 0.55, deep - 1)
    limb(Vector(at), Vector((0, 0, 1)), high * 0.45, high * 0.022, 3)


def ground(x, y):
    return 0.10 * noise.noise(Vector((x * 0.25, y * 0.25, 4))) + 0.05 * noise.noise(Vector((x * 0.9, y * 0.9, 1))) + 0.28 * max(0, min(1, (y - 5.5) / 4)) ** 2


OPEN = [(-3.15, 4.42, 1.12, 1.35), (-0.75, 4.42, 1.12, 1.35), (2.75, 4.42, 1.12, 1.35), (5.15, 4.42, 1.12, 1.35), (-2.95, 1.72, 1.9, 1.35), (4.2, 1.72, 2.5, 1.5)]


def scene():
    wall, trim = principled("siding", (0.50, 0.56, 0.55), 0.55), principled("trim", (0.78, 0.78, 0.76), 0.45)
    dark, snow = principled("shingle", (0.03, 0.03, 0.035), 0.9), principled("snow", (0.86, 0.89, 0.95), 0.55, Specular_IOR_Level=0.3)

    # The lawn, rising a little towards the house
    n, m, pts, faces = 220, 130, [], []
    for j in range(m + 1):
        for i in range(n + 1):
            x, y = -34 + 68 * i / n, NEAR + (41 - NEAR) * (j / m) ** 1.5
            pts.append((x, y, ground(x, y)))
    for j in range(m):
        for i in range(n):
            k = j * (n + 1) + i
            faces.append((k, k + 1, k + n + 2, k + n + 1))
    solid("lawn", pts, faces, snow, True)

    # Main house
    siding("front", -4.5, 6.5, 11.5, 0.2, 5.65, wall, holes=[(x - w / 2, x + w / 2, z - h / 2, z + h / 2) for x, z, w, h in OPEN])
    box("body", (-4.5, 14.1, 0), (6.5, 18.5, 5.65), wall)
    box("floor", (-4.5, 11.52, 2.95), (6.5, 14.1, 3.05), wall)
    for x in (-4.5, 6.4):
        box("side", (x, 11.52, 0), (x + 0.1, 14.1, 5.65), wall)
    for x in (-4.5, 6.5):
        box("corner", (x - 0.09, 11.42, 0.2), (x + 0.09, 11.6, 5.65), trim)
    y0, y1, top, eave = 11.5 - 0.5, 15.0, 8.35, 5.62
    for side in (1,):
        solid("roof", [(-5.0, y0, eave), (7.0, y0, eave), (7.0, y1, top), (-5.0, y1, top), (-5.0, 19.0, eave), (7.0, 19.0, eave)], [(0, 1, 2, 3), (3, 2, 5, 4)], dark)
    solid("gable", [(6.5, 11.5, 5.6), (6.5, 18.5, 5.6), (6.5, 15, 8.3), (-4.5, 11.5, 5.6), (-4.5, 18.5, 5.6), (-4.5, 15, 8.3)], [(0, 1, 2), (3, 4, 5)], wall)
    box("gutter", (-5.0, y0 - 0.12, eave - 0.14), (7.0, y0, eave + 0.03), trim)
    snow_sheet("roof-snow", (-5.02, y0 - 0.02, eave + 0.02), (12.04, 0, 0), (0, y1 - y0, top - eave), 0.24, 0.15, 3)
    box("chimney", (3.9, 14.2, 7.4), (4.9, 15.1, 9.7), principled("brick", (0.22, 0.07, 0.05), 0.9))
    box("chimney-top", (3.8, 14.1, 9.6), (5.0, 15.2, 9.78), trim)
    snow_sheet("chimney-snow", (3.78, 14.08, 9.78), (1.24, 0, 0), (0, 1.14, 0), 0.16, 0.08, 5)
    red, black, fur = principled("trousers", (0.55, 0.012, 0.018), 0.7), principled("boot", (0.012, 0.012, 0.014), 0.25), principled("fur", (0.85, 0.85, 0.85), 0.9)
    for s in (-1, 1):                                       # somebody got stuck
        a, b, c = Vector((4.4 + 0.18 * s, 14.55, 9.8)), Vector((4.4 + 0.34 * s, 14.4, 10.45)), Vector((4.4 + 0.42 * s + 0.12, 14.3, 11.05))
        tube("leg", [a, b, c], 0.17, red)
        add("cuff", ball_mesh(0.215, 0.55), fur, c)
        tube("boot", [c, c + Vector((0.02, -0.02, 0.24)), c + Vector((0.05, -0.30, 0.34))], 0.14, black)
    for i, (x, col) in enumerate(((-3.15, "red"), (-0.75, "green"), (2.75, "blue"), (5.15, "red"))):
        window(x, 4.42, 1.12, 1.35, 11.5, [0, 0.12, 0.02, 0.2][i], [4.2, 2.2, 5.0, 3.0][i], col)
    box("vent", (0.55, 11.44, 4.0), (1.45, 11.5, 4.9), trim)

    # Porch
    box("porch-floor", (-4.5, 9.55, 0.0), (6.5, 11.5, 0.42), principled("boards", (0.28, 0.24, 0.21), 0.7))
    solid("porch-roof", [(-4.8, 9.2, 2.92), (6.8, 9.2, 2.92), (6.8, 11.5, 3.42), (-4.8, 11.5, 3.42), (-4.8, 9.2, 2.80), (6.8, 9.2, 2.80), (6.8, 11.5, 3.30), (-4.8, 11.5, 3.30)], [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2)], trim)
    snow_sheet("porch-snow", (-4.82, 9.16, 2.92), (11.64, 0, 0), (0, 2.34, 0.50), 0.22, 0.13, 8)
    box("beam", (-4.6, 9.45, 2.58), (6.6, 9.66, 2.82), trim)
    posts = (-4.3, -1.72, -0.05, 2.05, 4.25, 6.3)
    for i, x in enumerate(posts):
        box("post", (x - 0.09, 9.47, 0.42), (x + 0.09, 9.65, 2.6), trim)
        q = [Vector((x + 0.125 * math.cos(a), 9.56 + 0.125 * math.sin(a), 0.5 + 2.02 * k / 90)) for k in range(91) for a in [k * 0.42]]
        string(q, ["red", "white"], 0.13, 0.0, size=0.026, power=0.55)
    for a, b in zip(posts, posts[1:]):
        if a > -0.1 and b < 2.1:
            continue
        for z in (0.62, 1.32):
            box("rail", (a + 0.09, 9.52, z), (b - 0.09, 9.60, z + 0.07), trim)
        for k in range(1, int((b - a) / 0.14)):
            box("baluster", (a + 0.14 * k - 0.018, 9.54, 0.66), (a + 0.14 * k + 0.018, 9.58, 1.34), trim)
        n = 24
        swag = [Vector((a + (b - a) * t, 9.48, 1.42 - 0.34 * 4 * t * (1 - t))) for t in [k / n for k in range(n + 1)]]
        tube("garland", swag, 0.06, principled("wreath", (0.015, 0.07, 0.02), 0.85))
        string([p + Vector((0, -0.05, 0.03)) for p in swag], None, 0.15, 0.0, size=0.026, power=0.7)
    box("door", (0.55, 11.40, 0.42), (1.45, 11.46, 2.55), principled("door", (0.42, 0.012, 0.018), 0.3))
    for lo, hi in (((0.42, 0.42), (0.55, 2.68)), ((1.45, 0.42), (1.58, 2.68)), ((0.42, 2.55), (1.58, 2.70))):
        box("frame", (lo[0], 11.36, lo[1]), (hi[0], 11.5, hi[1]), trim)
    wreath((1.0, 11.38, 1.75), 0.26, 1.6)
    add("knob", ball_mesh(0.035), principled("brass", (0.8, 0.5, 0.15), 0.25, Metallic=1.0), (1.36, 11.36, 1.35))
    window(-2.95, 1.72, 1.9, 1.35, 11.5, 0.03, 4.6, None)
    window(4.2, 1.72, 2.5, 1.5, 11.5, 0, 0, None, True)
    lamp((1.0, 10.3, 2.5), COLOURS["warm"], 26, "windows", 0.12)
    for s in range(3):
        box("step", (0.1, 9.55 - 0.32 * (s + 1), 0), (1.9, 9.55 - 0.32 * s, 0.42 - 0.14 * s), principled("stone", (0.32, 0.32, 0.33), 0.8))
    for x in (-0.25, 2.25):
        candle((x, 8.95, ground(x, 8.95) + 0.02))

    # Garage
    siding("garage-front", -10.6, -4.5, 9.4, 0.2, 2.95, wall, 5.35)
    box("garage", (-10.6, 9.42, 0), (-4.5, 16, 2.95), wall)
    m0, pk = -7.55, 5.45
    solid("garage-roof", [(-11.05, 8.95, 2.72), (m0, 8.95, pk), (m0, 16, pk), (-11.05, 16, 2.72), (-4.05, 8.95, 2.72), (-4.05, 16, 2.72)], [(0, 1, 2, 3), (1, 4, 5, 2)], dark)
    for s, x in ((-1, -11.05), (1, -4.05)):
        a, b = Vector((x, 8.92, 2.72)), Vector((m0, 8.92, pk))
        d = (b - a).normalized()
        nn = Vector((-d.z, 0, d.x)) * (1 if s < 0 else -1)
        solid("rake", [a, b, b - nn * 0.0 + Vector((0, 0, -0.26)), a + Vector((0, 0, -0.26)), a + Vector((0, 0.08, 0)), b + Vector((0, 0.08, 0))], [(0, 1, 2, 3), (0, 4, 5, 1)], trim)
        snow_sheet("garage-snow", (x, 8.9, 2.76), (m0 - x, 0, pk - 2.72), (0, 7.1, 0), 0.22, 0.14, 12 + s)
        string([a + Vector((0, -0.05, -0.02)), b + Vector((0, -0.05, -0.02))], None, 0.27)
    box("garage-door", (-9.75, 9.34, 0.2), (-5.35, 9.42, 2.55), trim)
    for r_ in range(4):
        for c_ in range(6):
            box("panel", (-9.65 + 0.735 * c_, 9.31, 0.28 + 0.575 * r_), (-9.02 + 0.735 * c_, 9.35, 0.72 + 0.575 * r_), trim, bevel=0.02)
    string([(-9.93, 9.3, 0.3), (-9.93, 9.3, 2.72), (-5.17, 9.3, 2.72), (-5.17, 9.3, 0.3)], ["green", "red"], 0.25, 0.0)
    wreath((m0, 9.32, 3.95), 0.5, 1.6)
    for x in (-10.2, -4.92):
        lamp((x, 9.1, 2.05), COLOURS["warm"], 8, "windows", 0.06)
        add("carriage", ball_mesh(0.09, 1.5), glowing("carriage", (1, 0.6, 0.25), 5, False), (x, 9.22, 2.0), "windows")

    # Strings on every edge there is
    string([(-5.0, y0 - 0.14, eave - 0.05), (7.0, y0 - 0.14, eave - 0.05)])
    string([(-5.0, y1 - 0.05, top + 0.20), (7.0, y1 - 0.05, top + 0.20)], None, 0.3, -0.05)
    string([(-5.05, y0 - 0.05, eave + 0.1), (-5.05, y1, top + 0.2)], ["blue"], 0.27)
    string([(7.05, y0 - 0.05, eave + 0.1), (7.05, y1, top + 0.2)], ["blue"], 0.27)
    icicles(Vector((-4.75, 9.14, 2.84)), Vector((6.75, 9.14, 2.84)))
    string([(-4.8, 9.12, 2.98), (6.8, 9.12, 2.98)], ["red", "green"], 0.24, -0.02)
    sign("LET DOWN", Vector((1.0, 12.30, 7.06)), 1.50)
    for i, x in enumerate((-3.7, -2.7, -1.7, 3.1, 4.1, 5.1)):
        bush((x, 8.75 + 0.12 * (i % 2), ground(x, 8.7) + 0.35), (0.62, 0.5, 0.55), 46)
    for x in (7.5, 8.35):
        bush((x, 9.6, ground(x, 9.6) + 0.45), (0.6, 0.55, 0.75), 60)
    for i in range(3):
        for x, t in ((-0.75, 1), (2.75, -1)):
            y = 7.7 - 1.45 * i
            cane((x, y, ground(x, y) - 0.02), 1.0, t)
    # Wires that carry all this: from the pole at the street to the corner of the roof
    pole = principled("pole", (0.06, 0.04, 0.03), 0.9)
    tube("pole", [(-13.2, 12, 0), (-13.2, 12, 9.6)], 0.13, pole)
    tube("arm", [(-14.1, 12, 9.0), (-12.3, 12, 9.0)], 0.06, pole)
    for k in range(3):
        a, b = Vector((-14.0 + 0.8 * k, 12, 9.1)), Vector((-4.8, 11.4 + 0.1 * k, 5.9))
        tube("cable", [a.lerp(b, t) - Vector((0, 0, 0.9 * 4 * t * (1 - t))) for t in [i / 16 for i in range(17)]], 0.018, pole)
        tube("cable", [Vector((-14.0 + 0.8 * k, 12, 9.1)).lerp(Vector((-40, 11, 9.4)), t) - Vector((0, 0, 1.2 * 4 * t * (1 - t))) for t in [i / 12 for i in range(13)]], 0.018, pole)

    # Gary's house on the right: one window, one wreath, one candle. That is enough.
    gw, gt = principled("gary", (0.30, 0.25, 0.20), 0.7), principled("gary-trim", (0.5, 0.48, 0.44), 0.6)
    siding("gary-front", 12.6, 20.6, 13.2, 0.3, 3.3, gw, 6.2)
    box("gary-body", (12.6, 13.22, 0), (20.6, 22, 3.3), gw)
    for s, x in ((-1, 12.1), (1, 21.1)):
        solid("gary-roof", [(x, 12.75, 2.95), (16.6, 12.75, 6.35), (16.6, 22, 6.35), (x, 22, 2.95)], [(0, 1, 2, 3)], dark)
        snow_sheet("gary-snow", (x, 12.7, 3.0), (16.6 - x, 0, 3.38), (0, 9.2, 0), 0.24, 0.22, 20 + s)
    solid("gary-pane", [(14.0, 13.12, 1.15), (15.3, 13.12, 1.15), (15.3, 13.12, 2.45), (14.0, 13.12, 2.45)], [(0, 1, 2, 3)], glowing("gary-pane", (1, 0.56, 0.22), 1.1), group="windows")
    for lo, hi in (((13.88, 1.05), (14.0, 2.55)), ((15.3, 1.05), (15.42, 2.55)), ((13.85, 2.45), (15.45, 2.58)), ((13.85, 1.02), (15.45, 1.15)), ((14.62, 1.15), (14.68, 2.45)), ((14.0, 1.77), (15.3, 1.83))):
        box("gary-trim", (lo[0], 13.02, lo[1]), (hi[0], 13.14, hi[1]), gt)
    box("gary-door", (17.4, 13.08, 0.35), (18.4, 13.18, 2.45), principled("gary-door", (0.05, 0.09, 0.07), 0.5))
    add("gary-candle", ball_mesh(0.045, 1.6), glowing("gary-candle", (1, 0.7, 0.4), 14, False), (14.65, 13.0, 1.42), "windows")
    lamp((17.9, 12.4, 2.7), COLOURS["warm"], 9, "windows", 0.06)

    # The fence between them
    wood = principled("fence", (0.20, 0.15, 0.11), 0.85)
    for k in range(64):
        y = 1.6 + 0.165 * k
        x = 9.55 + 0.02 * math.sin(k * 1.7)
        h = 1.62 + 0.03 * math.sin(k * 2.3) + ground(x, y)
        box("board", (x - 0.012, y, 0), (x + 0.012, y + 0.15, h), wood)
    for z in (0.5, 1.35):
        box("fence-rail", (9.5, 1.6, z), (9.54, 12.2, z + 0.09), wood)
    snow_sheet("fence-snow", (9.49, 1.6, 1.66), (0.12, 0, 0), (0, 10.5, 0.1), 0.055, 0.045, 31, 0.02)

    # The other neighbour, and the end of the street
    box("left-body", (-27, 15, 0), (-17.5, 23, 3.4), principled("left", (0.16, 0.17, 0.20), 0.8))
    solid("left-roof", [(-27.5, 14.4, 3.2), (-17, 14.4, 3.2), (-17, 19, 6.2), (-27.5, 19, 6.2)], [(0, 1, 2, 3)], dark)
    snow_sheet("left-snow", (-27.5, 14.4, 3.25), (10.5, 0, 0), (0, 4.6, 3.0), 0.22, 0.25, 40)
    solid("tv", [(-20.2, 14.95, 1.2), (-18.9, 14.95, 1.2), (-18.9, 14.95, 2.3), (-20.2, 14.95, 2.3)], [(0, 1, 2, 3)], glowing("tv", (0.30, 0.48, 1), 0.8), group="two")
    needle, bark = principled("needle", (0.012, 0.03, 0.02), 0.95), principled("bark", (0.05, 0.035, 0.028), 0.9)
    for x, y, h, r in ((-15.2, 19, 9.5, 2.3), (-12.4, 24, 12, 2.8), (9.8, 22, 11, 2.6), (12.4, 27, 13.5, 3.0), (24.5, 21, 10, 2.5), (-24, 28, 12, 3), (-31, 24, 10, 2.8), (28, 27, 12, 3)):
        pine((x, y, 0), h, r, needle)
    far = principled("far", (0.010, 0.016, 0.022), 1.0)
    for k in range(46):
        x = -62 + 2.75 * k + rnd.uniform(-0.8, 0.8)
        cone((x, 44 + rnd.uniform(-3, 3), -0.5), rnd.uniform(1.8, 2.8), rnd.uniform(6, 11), far, 14)
    bare_tree((-16.2, 11.6, 0), 10.5, bark, 5)
    bare_tree((22.6, 12.5, 0), 9.5, bark, 11)


def main():
    global NEAR
    a = argparse.ArgumentParser()
    a.add_argument("out", type=Path)
    a.add_argument("--wide", type=int, default=3072)
    a.add_argument("--spp", type=int, default=96)
    a.add_argument("--threads", type=int, default=3)
    a.add_argument("--passes", type=int, default=1)
    a.add_argument("--lawn", action="store_true", help="the light on the lawn, seen from above, for the snow the page draws itself")
    o = a.parse_args(sys.argv[1:])
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    from shoot import clean, read

    bpy.ops.wm.read_factory_settings(use_empty=True)
    s, c = bpy.context.scene, bpy.context.scene.cycles
    s.render.engine, c.device, s.render.threads_mode, s.render.threads = "CYCLES", "CPU", "FIXED", o.threads
    s.render.resolution_x, s.render.resolution_y = o.wide, round(o.wide * (HIGH - LOW) / (RIGHT - LEFT))
    s.render.film_transparent = True
    c.samples, c.use_adaptive_sampling, c.adaptive_threshold, c.use_denoising, c.use_light_tree = o.spp, True, 0.02, False, True
    c.max_bounces, c.diffuse_bounces, c.glossy_bounces, c.transmission_bounces, c.transparent_max_bounces, c.sample_clamp_indirect, c.sample_clamp_direct = 4, 3, 2, 2, 4, 4.0, 0.0
    c.caustics_reflective = c.caustics_refractive = False
    s.view_settings.view_transform = "Raw"
    cam = bpy.data.cameras.new("eye")
    cam.sensor_fit, cam.sensor_width, cam.lens, cam.clip_end = "HORIZONTAL", 36, 36 / (RIGHT - LEFT), 200
    cam.shift_x, cam.shift_y = (LEFT + RIGHT) / 2 / (RIGHT - LEFT), (LOW + HIGH) / 2 / (RIGHT - LEFT)
    eye = bpy.data.objects.new("eye", cam)
    eye.location, eye.rotation_euler = EYE, (math.pi / 2, 0, 0)
    s.collection.objects.link(eye)
    s.camera = eye
    if o.lawn:                                                # 32 metres wide, from 11 metres in front of the figures to 9 behind them
        NEAR = -13.0
        cam.type, cam.ortho_scale, cam.shift_x, cam.shift_y = "ORTHO", 32, 0, 0
        eye.location, eye.rotation_euler = (0, -1, 30), (0, 0, 0)
        s.render.resolution_y = round(o.wide * 20 / 32)
    w = s.world = bpy.data.worlds.new("night")
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value, w.node_tree.nodes["Background"].inputs[1].default_value = (0.20, 0.30, 0.72, 1), 0.05
    w.lightgroup = "night"
    lay = s.view_layers[0]
    lay.use_pass_z = True
    lay.cycles.denoising_store_passes = True
    for g in GROUPS:
        lay.lightgroups.add(name=g)
    s.render.image_settings.media_type, s.render.image_settings.file_format, s.render.image_settings.color_depth = "MULTI_LAYER_IMAGE", "OPEN_EXR_MULTILAYER", "16"
    scene()
    sun = bpy.data.lights.new("moon", "SUN")                  # the street lamp's side: a weak cool light over the roofs
    sun.energy, sun.color, sun.angle = 0.045, (0.55, 0.68, 1), 0.05
    m = bpy.data.objects.new("moon", sun)
    m.rotation_euler, m.lightgroup = (math.radians(52), 0, math.radians(-38)), "night"
    s.collection.objects.link(m)
    street = lamp((-6.5, -8.5, 5.4), (1, 0.72, 0.42), 260, "night", 0.2)
    street.name = "street"
    print("bulbs", count[0], "objects", len(s.objects), flush=True)

    total = {}
    for n in range(o.passes):
        c.seed = 5 + n
        s.render.filepath = str(o.out.with_suffix(".exr"))
        bpy.ops.render.render(write_still=True)
        for k, v in read(s.render.filepath).items():
            total[k] = total.get(k, 0) + v.astype(np.float32) / o.passes
        print("pass", n + 1, flush=True)
    pick = lambda name, letters: np.stack([total[f"{name}.{k}"] for k in letters], -1)
    albedo, normal = pick("Denoising Albedo", "RGB"), pick("Denoising Normal", "XYZ")
    out = {g: np.maximum(clean(np.maximum(pick(f"Combined_{g}", "RGB"), 0), albedo, normal), 0).astype(np.float16) for g in GROUPS}
    out["alpha"] = total["Combined.A"].astype(np.float16)
    out["far"] = total[next(k for k in total if k.startswith(("Depth", "Z")))].astype(np.float32)
    np.savez(o.out, **out)
    print("done", {k: v.shape for k, v in out.items()}, flush=True)


if __name__ == "__main__":
    main()
