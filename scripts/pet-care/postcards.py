"""The places on the postcards (lib/shop/postcards.ts): a small model of each,
on a table as it were, in three lights. Whoever went is put in front by the
app, at the lower right, so that is left open here.

    Blender -b -P scripts/pet-care/postcards.py -- <out folder> [--draft] [london-dusk tuscany …]"""
import os, sys, math, random
sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from studio import *
from mathutils import noise

HOUR = "morning"
WALL_LIGHT = (1.0, 0.66, 0.30)
LIT = lambda: HOUR != "morning"

# ------------------------------------------------------------------ the air

SKIES = {
    "morning": ((0.50, 0.78, 1.0), (0.14, 0.44, 0.94), (0.03, 0.17, 0.62), 1.15),
    "dusk": ((1.0, 0.50, 0.42), (0.55, 0.30, 0.66), (0.06, 0.10, 0.42), 0.8),
    "night": ((0.040, 0.085, 0.19), (0.012, 0.030, 0.085), (0.004, 0.010, 0.034), 1.0),
}
def air(clouds=0.55, stars=1.0, band=0.0):
    """The sky of the hour: three colours from the horizon up, thin cloud, and stars at night (`band`: the galaxy)."""
    low, mid, top, power = SKIES[HOUR]
    world = bpy.data.worlds.new("air"); bpy.context.scene.world = world
    world.use_nodes = True
    n, l = world.node_tree.nodes, world.node_tree.links
    n.clear()
    def node(kind, **put):
        one = n.new(kind)
        for k, v in put.items(): setattr(one, k, v)
        return one
    where, parts = node("ShaderNodeTexCoord"), node("ShaderNodeSeparateXYZ")
    l.new(where.outputs["Generated"], parts.inputs[0])
    ramp = node("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[0].color = 0.0, (*low, 1)
    ramp.color_ramp.elements[1].position, ramp.color_ramp.elements[1].color = 0.62, (*top, 1)
    middle = ramp.color_ramp.elements.new(0.24); middle.color = (*mid, 1)
    l.new(parts.outputs["Z"], ramp.inputs[0])
    last = ramp.outputs[0]
    def over(amount, color, mode="MIX"):
        nonlocal last
        mix = node("ShaderNodeMix", data_type="RGBA", blend_type=mode)
        mix.inputs["A"].default_value = (0, 0, 0, 1)
        l.new(amount, mix.inputs["Factor"]); l.new(last, mix.inputs["A"])
        mix.inputs["B"].default_value = (*color, 1)
        last = mix.outputs["Result"]
    def band_of(value, a, b):
        reach = node("ShaderNodeMapRange"); reach.inputs["From Min"].default_value, reach.inputs["From Max"].default_value = a, b
        l.new(value, reach.inputs["Value"]); return reach.outputs["Result"]
    def times(a, b):
        m = node("ShaderNodeMath", operation="MULTIPLY"); l.new(a, m.inputs[0])
        if isinstance(b, float): m.inputs[1].default_value = b
        else: l.new(b, m.inputs[1])
        return m.outputs[0]
    if clouds:
        stretch = node("ShaderNodeMapping"); stretch.inputs["Scale"].default_value = (2.2, 2.2, 9)
        puffs = node("ShaderNodeTexNoise"); puffs.inputs["Scale"].default_value, puffs.inputs["Detail"].default_value = 1.5, 9
        l.new(where.outputs["Generated"], stretch.inputs[0]); l.new(stretch.outputs[0], puffs.inputs["Vector"])
        color = {"morning": (0.97, 0.985, 1), "dusk": (1.0, 0.70, 0.68), "night": (0.07, 0.12, 0.22)}[HOUR]
        over(times(band_of(puffs.outputs["Fac"], 0.5, 0.74), clouds), color)
    if HOUR == "night" and stars:
        if band:
            turned = node("ShaderNodeMapping"); turned.inputs["Rotation"].default_value = (0, 0.62, 0)
            l.new(where.outputs["Generated"], turned.inputs[0])
            across = node("ShaderNodeSeparateXYZ"); l.new(turned.outputs[0], across.inputs[0])
            wide = node("ShaderNodeMath", operation="ABSOLUTE"); l.new(across.outputs["X"], wide.inputs[0])
            dust = node("ShaderNodeTexNoise"); dust.inputs["Scale"].default_value, dust.inputs["Detail"].default_value = 7, 12
            l.new(where.outputs["Generated"], dust.inputs["Vector"])
            glow = times(band_of(wide.outputs[0], 0.2, 0.0), band_of(dust.outputs["Fac"], 0.34, 0.72))
            over(times(glow, band), (0.36, 0.52, 0.86), "ADD")
        for scale, size, strength in ((120, 0.05, 2.6), (52, 0.045, 7.0)):
            dots = node("ShaderNodeTexVoronoi"); dots.inputs["Scale"].default_value = scale
            l.new(where.outputs["Generated"], dots.inputs["Vector"])
            over(times(band_of(dots.outputs["Distance"], size, size * 0.4), stars), (strength * 0.8, strength * 0.92, strength), "ADD")
    sky = node("ShaderNodeBackground"); sky.inputs["Strength"].default_value = power
    l.new(last, sky.inputs["Color"])
    l.new(sky.outputs[0], node("ShaderNodeOutputWorld").inputs["Surface"])
    if HOUR == "morning": light("SUN", (-5, -6, 6.5), (0, 0, 0), 4.6, 0.03, (1, 0.95, 0.86))
    elif HOUR == "dusk":
        light("SUN", (-8, -2.5, 2.3), (0, 0, 0), 4.2, 0.03, (1, 0.56, 0.38))
        light("SUN", (4, -8, 6), (0, 0, 0), 0.35, 0.4, (0.6, 0.66, 1))
    else: light("SUN", (-5, -6, 7), (0, 0, 0), 0.55, 0.06, (0.56, 0.74, 1))

def moon(x=-3.4, z=5.6, r=0.42, y=22):
    if HOUR != "night": return
    face = surface("moon", (0.9, 0.95, 1), 1, glow=1.5, glow_color=(0.80, 0.90, 1), vary=0.4, vary_scale=2.2)
    paint(ball((x, y, z), r, sides=48), face)

def lens(at=(0, -11, 2.5), to=(0, 0, 1.55), mm=42, sharp=11.0, stop=1.2):
    one = camera(at, to, mm)
    one.data.dof.use_dof, one.data.dof.focus_distance, one.data.dof.aperture_fstop = True, sharp, stop
    return one

# ---------------------------------------------------------------- the ground

def rough(x, y, size=1.0, seed=0.0, octaves=5):
    return noise.fractal(Vector((x / size, y / size, seed)), 1.0, 2.0, octaves)

def land(x0, x1, y0, y1, n, height, material):
    m = max(2, round(n * (y1 - y0) / (x1 - x0)))
    verts = [(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * j / m, height(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * j / m)) for i in range(n + 1) for j in range(m + 1)]
    faces = [(i * (m + 1) + j, (i + 1) * (m + 1) + j, (i + 1) * (m + 1) + j + 1, i * (m + 1) + j + 1) for i in range(n) for j in range(m)]
    return paint(smooth(mesh("land", verts, faces)), material)

def grow(one, length, count, material):
    """Grass on it, standing up."""
    one.data.materials.append(material)
    pile(one, length, count, 0.012, 2, 0.25)
    one.particle_systems[0].settings.child_type = "INTERPOLATED"
    return one

def water(y0=-12, y1=40, color=(0.02, 0.10, 0.17), wave=0.35, scale=3.2, z=0.0, rough_=0.06, wide=40):
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, (y0 + y1) / 2, z)); one = bpy.context.object
    one.scale = (wide * 2, y1 - y0, 1)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return paint(one, surface("water", color, rough_, bump=("noise", scale, wave)))

def copy(one, at, turn=0.0, size=1.0):
    new = one.copy(); bpy.context.collection.objects.link(new)
    new.location, new.rotation_euler = at, (0, 0, turn)
    new.scale = (size, size, size) if isinstance(size, (int, float)) else size
    return new

def joined(parts, name="group"):
    """One thing of several, so it can be copied."""
    bpy.ops.object.select_all(action="DESELECT")
    for one in parts:
        one.select_set(True); bpy.context.view_layer.objects.active = one
    bpy.ops.object.convert(target="MESH")
    bpy.ops.object.join()
    one = bpy.context.object; one.name = name
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.context.scene.cursor.location = (0, 0, 0); bpy.ops.object.origin_set(type="ORIGIN_CURSOR")
    return one

def leaves(clumps, size, count, material, long=1.6):
    """Foliage: thousands of small leaves through each clump (x, y, z, r[, tall])."""
    verts, faces = [], []
    total = sum(c[3] ** 2 for c in clumps)
    for c in clumps:
        x, y, z, r = c[:4]; tall = c[4] if len(c) > 4 else 1
        for _ in range(max(8, int(count * r * r / total))):
            d = Vector((random.gauss(0, 1), random.gauss(0, 1), random.gauss(0, 1))).normalized()
            far = r * random.uniform(0.62, 1.04) * (1 + 0.28 * noise.noise(d * 2.3 + Vector((x, y, z))))
            at = Vector((x, y, z)) + Vector((d.x * far, d.y * far, d.z * far * tall))
            a = Vector((random.gauss(0, 1), random.gauss(0, 1), random.gauss(0, 1))).normalized()
            b = a.cross(d).normalized() if abs(a.dot(d)) < 0.99 else Vector((1, 0, 0))
            s = size * random.uniform(0.6, 1.25); a = (a - d * a.dot(d) * 0.5) * s * long * 0.5; b = b * s * 0.5
            k = len(verts)
            verts += [tuple(at - a), tuple(at + b * 0.8), tuple(at + a), tuple(at - b * 0.8)]
            faces.append((k, k + 1, k + 2, k + 3))
    return paint(mesh("leaves", verts, faces), material)

def leafy(name, color, vary=0.45):
    m = surface(name, color, 0.55, sheen=0.2)
    n, l = m.node_tree.nodes, m.node_tree.links
    info, mix = n.new("ShaderNodeNewGeometry"), n.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.inputs["A"].default_value = (*[c * (1 - vary) for c in color], 1); mix.inputs["B"].default_value = (*[min(1, c * (1 + vary)) for c in color], 1)
    l.new(info.outputs["Random Per Island"], mix.inputs["Factor"]); l.new(mix.outputs["Result"], n["Principled BSDF"].inputs["Base Color"])
    return m

def cypress(green=None):
    green = green or leafy("cypress", (0.03, 0.075, 0.035))
    trunk = paint(rod((0, 0, 0), (0, 0, 0.3), 0.03), surface("bark", (0.09, 0.06, 0.045), 0.9))
    body = leaves([(0, 0, 0.3 + 0.16 * i, 0.19 * math.sin(math.pi * (0.16 + 0.8 * (i + 0.5) / 10)) ** 0.7, 1.5) for i in range(10)], 0.05, 5200, green)
    return joined([trunk, body], "cypress")

def tree(color, h=1.0, r=0.5, count=5200, size=0.07, seed=1, fruit=None):
    random.seed(seed)
    bark = surface("bark", (0.10, 0.07, 0.05), 0.9, bump=("noise", 30, 0.6))
    parts = [paint(rod((0, 0, 0), (0, 0, h * 0.62), 0.06 * h, 0.035 * h), bark)]
    clumps = []
    for i in range(8):
        a, s = i * 2.4, 0.35 + 0.5 * random.random()
        at = (r * s * math.cos(a), r * s * math.sin(a), h * (0.66 + 0.34 * random.random()))
        clumps.append((*at, r * random.uniform(0.42, 0.62)))
        parts.append(paint(rod((0, 0, h * 0.42), at, 0.03 * h, 0.012 * h, 8), bark))
    parts.append(leaves(clumps, size, count, leafy(f"leaf{seed}", color) if isinstance(color, tuple) else color))
    if fruit:
        for _ in range(26):
            c = random.choice(clumps); d = Vector((random.gauss(0, 1), random.gauss(0, 1) - 0.8, random.gauss(0, 0.8))).normalized()
            parts.append(paint(ball(tuple(Vector(c[:3]) + d * c[3] * 1.02), 0.05 * h, sides=16), fruit))
    return joined(parts, "tree")

# -------------------------------------------------------------- what is built

def windows(x0, x1, z0, z1, cols, rows, y, w, h, lit=0.6, frame=None, turn=None):
    """Panes set in a wall facing us (or, with `turn`, facing +x at x = y)."""
    dark = surface("pane", (0.03, 0.055, 0.085), 0.08, coat=0.6)
    warm = surface("lit", WALL_LIGHT, 0.5, glow=0.5 if HOUR == "night" else 0.7, glow_color=WALL_LIGHT)
    out = []
    for i in range(cols):
        for j in range(rows):
            x, z = x0 + (x1 - x0) * (i + 0.5) / cols, z0 + (z1 - z0) * (j + 0.5) / rows
            at = (x, y, z) if turn is None else (y, x, z)
            size = (w, 0.012, h) if turn is None else (0.012, w, h)
            if frame:
                wide = (w * 1.34, 0.008, h * 1.2) if turn is None else (0.008, w * 1.34, h * 1.2)
                out.append(paint(box(at, wide), frame))
            out.append(paint(box(at, size), warm if LIT() and random.random() < lit else dark))
    return out

def gable(w, d, h, over=0.08, thick=0.05, at=(0, 0, 0), along="x"):
    """A pitched roof, its ridge along x (or y)."""
    a, b = w / 2 + over, d / 2 + over
    if along == "y": a, b = b, a
    drop = over * h / (d / 2)
    v = []
    for s in (0, thick): v += [(-a, -b, -drop + s), (a, -b, -drop + s), (a, 0, h + s), (-a, 0, h + s), (a, b, -drop + s), (-a, b, -drop + s)]
    f = [(0, 1, 2, 3), (3, 2, 4, 5), (6, 9, 8, 7), (9, 11, 10, 8), (0, 6, 7, 1), (5, 4, 10, 11), (1, 7, 8, 2), (2, 8, 10, 4), (0, 3, 9, 6), (3, 5, 11, 9)]
    one = mesh("roof", v, f)
    if along == "y": one.rotation_euler = (0, 0, math.pi / 2)
    one.location = at
    return one

def fill_gable(w, d, h, z, at=(0, 0), along="x"):
    """The wall under it."""
    a, b = (w / 2, d / 2) if along == "x" else (d / 2, w / 2)
    one = mesh("end", [(-a, -b, 0), (-a, b, 0), (-a, 0, h), (a, -b, 0), (a, b, 0), (a, 0, h)], [(0, 2, 1), (3, 4, 5), (0, 3, 5, 2), (1, 2, 5, 4), (0, 1, 4, 3)])
    if along == "y": one.rotation_euler = (0, 0, math.pi / 2)
    one.location = (*at, z)
    return one

def house(w, d, h, wall, roof, pitch=0.35, cols=3, rows=2, along="x", frame=None, lit=0.6, door=None):
    parts = [paint(box((0, 0, h / 2), (w, d, h), soft=0.01), wall), paint(gable(w, d, pitch, at=(0, 0, h), along=along), roof), paint(fill_gable(w, d, pitch, h, along=along), wall)]
    pw, ph = w / cols * 0.42, h / rows * 0.46
    parts += windows(-w / 2 * 0.9, w / 2 * 0.9, h * 0.08, h * 0.96, cols, rows, -d / 2 - 0.004, pw, ph, lit, frame)
    for side in (-1, 1): parts += windows(-d / 2 * 0.9, d / 2 * 0.9, h * 0.08, h * 0.96, max(1, round(cols * d / w)), rows, side * (w / 2 + 0.004), pw, ph, lit, frame, turn=1)
    if door: parts.append(paint(box((w * 0.02, -d / 2 - 0.012, h / rows * 0.32), (pw * 1.25, 0.02, h / rows * 0.64)), door))
    return joined(parts, "house")

def lamp_post(at, h=1.1, color=(0.02, 0.03, 0.045)):
    iron = surface("iron", color, 0.4, metal=0.6)
    paint(rod(at, (at[0], at[1], at[2] + h), 0.022, 0.015), iron)
    paint(rod(at, (at[0], at[1], at[2] + 0.12), 0.05, 0.03), iron)
    top = (at[0], at[1], at[2] + h + 0.06)
    paint(ball(top, 0.065, (1, 1, 1.25), 20), surface("lamp", (0.95, 0.96, 1), 0.3, glow=5 if LIT() else 0.2, glow_color=WALL_LIGHT))
    paint(rod((top[0], top[1], top[2] + 0.07), (top[0], top[1], top[2] + 0.13), 0.06, 0.012), iron)
    if LIT(): light("POINT", (top[0], top[1] - 0.1, top[2]), (0, 0, 0), 9, 0.07, WALL_LIGHT)

def stone(color=(0.52, 0.53, 0.52), name="stone", grain=26, strength=0.45, vary=0.18):
    return surface(name, color, 0.85, bump=("noise", grain, strength), vary=vary, vary_scale=5)

def far_hills(z=1.6, y=26, color=(0.10, 0.20, 0.22), seed=3.0, wide=26, size=6.0):
    haze = {"morning": (0.42, 0.62, 0.80), "dusk": (0.46, 0.34, 0.52), "night": (0.02, 0.045, 0.09)}[HOUR]
    mixed = tuple(c * 0.4 + h * 0.6 for c, h in zip(color, haze))
    land(-wide, wide, y - 4, y + 6, 120, lambda x, yy: -0.4 + z * max(0, math.cos((yy - y) / 2.6)) * (0.62 + 0.55 * rough(x, yy * 0.3, size, seed)), surface("far", mixed, 1, vary=0.2, vary_scale=0.6))

def paving(color=(0.42, 0.45, 0.48), y0=-12, y1=-3.2, z=0.0, scale=3.4, wide=14):
    return land(-wide, wide, y0, y1, 90, lambda x, y: z + 0.012 * rough(x, y, 0.5), surface("paving", color, 0.72, bump=("voronoi", scale, 0.3), vary=0.2, vary_scale=3))

# ---------------------------------------------------------------- the places

def london():
    lens(to=(0, 0, 1.75)); air(0.8)
    water(-2.6, 30, (0.03, 0.07, 0.09), 0.5, 2.4)
    paving((0.33, 0.35, 0.37), -12, -2.7, 0.16)
    wall = surface("gold stone", (0.56, 0.46, 0.31), 0.8, bump=("wave", 9, 0.35), vary=0.12)
    roof = surface("lead", (0.13, 0.17, 0.21), 0.5, metal=0.3, bump=("wave", 14, 0.3))
    # The long front, its pinnacles, and the tower of the clock.
    for p in (box((3.0, 2.4, 0.72), (7.6, 1.1, 1.3)), box((3.0, 2.3, 0.05), (8.4, 1.6, 0.2))): paint(p, wall)
    paint(gable(7.6, 1.1, 0.42, at=(3.0, 2.4, 1.36)), roof)
    windows(-0.75, 6.75, 0.3, 1.3, 30, 3, 1.846, 0.11, 0.24, 0.55)
    for i in range(16):
        x = -0.78 + i * 0.504
        paint(box((x, 1.82, 0.78), (0.07, 0.1, 1.42)), wall); paint(rod((x, 1.82, 1.48), (x, 1.82, 1.8), 0.05, 0.004, 8), wall)
    tx, ty = -1.75, 2.0
    for z, w, h in ((1.5, 0.92, 3.0), (3.28, 1.02, 0.72), (3.72, 0.86, 0.26)): paint(box((tx, ty, z), (w, w, h), soft=0.015), wall)
    for i in range(5):
        for side in (0, 1):
            o = -0.34 + i * 0.17
            paint(box((tx + (o if not side else 0.47), ty - (0.47 if not side else o), 1.55), (0.05, 0.05, 2.7)), wall)
    dial = surface("dial", (0.93, 0.95, 0.96), 0.4, glow=0.9 if LIT() else 0.0, glow_color=(1, 0.90, 0.66))
    dark = surface("hands", (0.01, 0.02, 0.05), 0.4)
    for turn in (0, 1):
        def on(a, b, c): return (tx + a, ty - 0.52 - c, 3.28 + b) if not turn else (tx + 0.52 + c, ty + a, 3.28 + b)
        paint(rod(on(0, 0, 0.0), on(0, 0, 0.012), 0.33, sides=48), dark); paint(rod(on(0, 0, 0.0), on(0, 0, 0.02), 0.3, sides=48), dial)
        for k in range(12):
            a = k / 12 * math.tau; paint(rod(on(0.24 * math.sin(a), 0.24 * math.cos(a), 0.024), on(0.28 * math.sin(a), 0.28 * math.cos(a), 0.024), 0.008, sides=6), dark)
        paint(rod(on(0, 0, 0.03), on(0.12, 0.1, 0.03), 0.013, 0.008, 8), dark); paint(rod(on(0, 0, 0.034), on(-0.03, 0.24, 0.034), 0.01, 0.005, 8), dark)
    paint(rod((tx, ty, 3.84), (tx, ty, 4.35), 0.6, 0.3, 4), roof).rotation_euler = (0, 0, math.pi / 4)
    paint(box((tx, ty, 4.42), (0.4, 0.4, 0.2)), wall)
    paint(rod((tx, ty, 4.5), (tx, ty, 5.35), 0.34, 0.01, 4), roof).rotation_euler = (0, 0, math.pi / 4)
    for x in (-0.44, 0.44): paint(rod((tx + x, ty - 0.44, 3.84), (tx + x, ty - 0.44, 4.15), 0.05, 0.004, 8), wall)
    # The bridge, away to the left.
    span = stone((0.34, 0.42, 0.40), "span")
    paint(box((-6.2, 1.2, 0.7), (7.4, 0.5, 0.16)), span)
    for i in range(5):
        paint(box((-3.1 - i * 1.5, 1.2, 0.3), (0.2, 0.62, 0.8)), span)
        lamp_post((-3.1 - i * 1.5, 0.98, 0.78), 0.34)
    # A red letter box, on this side.
    red = surface("post office red", (0.50, 0.012, 0.018), 0.28, coat=0.8)
    lathe([(0, 0), (0.25, 0), (0.25, 0.1), (0.22, 0.13), (0.22, 1.02), (0.26, 1.06), (0.26, 1.13), (0.2, 1.2), (0.1, 1.25), (0, 1.26)], at=(-2.0, -4.3, 0.16)).data.materials.append(red)
    paint(box((-2.0, -4.52, 1.06), (0.2, 0.05, 0.035)), dark); paint(box((-2.0, -4.525, 0.86), (0.13, 0.03, 0.1)), surface("notice", (0.9, 0.92, 0.94), 0.5))
    lamp_post((-3.1, -3.3, 0.16), 1.9)
    for x in (-5.5, 0.6, 3.1, 5.6): paint(rod((x, -2.9, 0.16), (x, -2.9, 0.56), 0.035), dark)
    for z in (0.34, 0.52): paint(rod((-9, -2.9, z), (9, -2.9, z), 0.014), dark)

def cornwall():
    lens((0, -11, 2.2), (0, 0, 1.6)); air(0.75)
    water(-12, 60, (0.015, 0.12, 0.16), 0.9, 1.5)
    def cliff(x, y):
        edge = max((x + 1.1 + 0.45 * rough(x, y, 1.4, 4)) * 0.9 + 0.12 * (y - 2), (0.75 + 0.3 * rough(x, 3.0, 1.1, 8) - y) * 1.1)
        top = 1.35 + 0.1 * rough(x, y, 2, 2)
        return top / (1 + math.exp(edge * 7)) + 0.12 * rough(x, y, 0.35, 7) * (1 if abs(edge) < 0.7 else 0.25) - 0.16
    rock = land(-9, 2.2, -1.2, 7, 230, cliff, surface("rock", (0.16, 0.15, 0.14), 0.9, bump=("voronoi", 7, 1), vary=0.4, vary_scale=5))
    green = land(-9, -1.4, 0.6, 7, 130, lambda x, y: cliff(x, y) + (0.03 if cliff(x, y) > 1.06 else -0.3), surface("turf", (0.055, 0.13, 0.035), 0.95, vary=0.4, vary_scale=3))
    grow(green, 0.07, 9000, leafy("blades", (0.10, 0.22, 0.05)))
    for i in range(16):
        x, y = random.uniform(-1.6, 1.9), random.uniform(-1.6, 2.5)
        s = random.uniform(0.12, 0.42)
        one = ball((x, y, 0.0), s, (1.2, 0.9, 0.62), 24); paint(one, rock.data.materials[0])
        mod = one.modifiers.new("rough", "DISPLACE"); t = bpy.data.textures.new("r", "CLOUDS"); t.noise_scale = 0.3; mod.texture, mod.strength = t, s * 0.7
        foam = ball((x, y - 0.05, 0.0), s * 1.35, (1.2, 1, 0.05), 24); paint(foam, surface("foam", (0.9, 0.95, 0.97), 0.8, alpha=0.5, bump=("noise", 12, 1)))
    white, band = surface("whitewash", (0.86, 0.88, 0.9), 0.55, bump=("noise", 24, 0.12)), surface("band", (0.03, 0.10, 0.28), 0.45)
    x, y, z = -2.75, 2.0, 1.16
    lathe([(0.42, 0), (0.42, 0.1), (0.36, 0.12), (0.235, 2.0), (0.33, 2.06), (0.33, 2.12), (0, 2.12)], at=(x, y, z)).data.materials.append(white)
    for a, b in ((0.55, 0.95), (1.4, 1.75)):
        r = lambda h: 0.36 - (h - 0.12) * 0.0665 + 0.004
        lathe([(r(a), a), (r(b), b)], at=(x, y, z)).data.materials.append(band)
    for i in range(14):
        a = i / 14 * math.tau; p = (x + 0.31 * math.cos(a), y + 0.31 * math.sin(a), z + 2.12); paint(rod(p, (p[0], p[1], p[2] + 0.14), 0.008, sides=6), band)
    lathe([(0.305, 2.26), (0.318, 2.26), (0.318, 2.275), (0.305, 2.275)], at=(x, y, z)).data.materials.append(band)
    lathe([(0.19, 2.12), (0.19, 2.46)], at=(x, y, z)).data.materials.append(pane("lantern", (0.85, 0.95, 1), 0.06, 0.6))
    paint(ball((x, y, z + 2.28), 0.09), surface("beam", (1, 0.95, 0.8), glow=70 if HOUR == "night" else 18 if HOUR == "dusk" else 2, glow_color=(1, 0.93, 0.75)))
    lathe([(0.25, 2.44), (0.2, 2.52), (0.06, 2.68), (0.02, 2.8), (0, 2.8)], at=(x, y, z)).data.materials.append(band)
    if LIT(): light("POINT", (x, y - 0.3, z + 2.3), (0, 0, 0), 60, 0.1, (1, 0.9, 0.7))
    home = house(0.95, 0.6, 0.42, white, surface("slate", (0.09, 0.12, 0.16), 0.6, bump=("wave", 10, 0.5)), 0.28, 3, 1, door=band); home.location = (x - 1.15, y + 0.1, z - 0.02)
    gull = surface("gull", (0.92, 0.94, 0.96), 0.7)
    for gx, gy, gz, s in ((0.5, 1, 3.5, 1), (1.5, 2, 3.95, 0.8), (-0.6, 3, 4.25, 0.7), (2.9, 4, 3.3, 0.7)):
        one = mesh("gull", [(-0.34, 0.05, 0.06), (-0.16, 0, 0.13), (0, -0.05, 0.02), (0.16, 0, 0.13), (0.34, 0.05, 0.06), (0, 0.13, 0.02), (-0.16, 0.08, 0.12), (0.16, 0.08, 0.12)], [(0, 1, 6), (1, 2, 5, 6), (2, 3, 7, 5), (3, 4, 7)])
        one.location, one.scale, one.rotation_euler = (gx, gy, gz), (s * 0.8,) * 3, (0.5, 0.15, random.uniform(-0.5, 0.5)); paint(one, gull)
    far_hills(0.7, 34, (0.1, 0.2, 0.18), 8)
    if HOUR != "night":
        sand = land(-12, 12, -12, -5.4, 120, lambda x, y: 0.13 * max(0, (-5.6 - y)) ** 0.8 - 0.02 + 0.012 * rough(x, y, 0.5), surface("sand", (0.52, 0.45, 0.34), 0.95, bump=("noise", 60, 0.3)))
    else: land(-12, 12, -12, -5.4, 120, lambda x, y: 0.13 * max(0, (-5.6 - y)) ** 0.8 - 0.02 + 0.012 * rough(x, y, 0.5), surface("sand", (0.38, 0.36, 0.33), 0.95, bump=("noise", 60, 0.3)))

def lanterns(points, r=0.085, color=(0.72, 0.02, 0.015)):
    """Red lanterns along a line, lit from dusk."""
    cloth = surface("lantern", color, 0.5, glow=0.6 if HOUR == "night" else 0.7 if LIT() else 0.08, glow_color=(1.0, 0.04, 0.008), bump=("wave", 12, 0.5))
    cap = surface("cap", (0.5, 0.33, 0.08), 0.35, metal=0.7)
    one = joined([paint(ball((0, 0, 0), r, (1, 1, 0.84), 20), cloth)] + [paint(rod((0, 0, s * r * 0.78 - 0.01), (0, 0, s * r * 0.78 + 0.01), r * 0.42, sides=14), cap) for s in (-1, 1)] + [paint(rod((0, 0, -r), (0, 0, -r * 1.9), 0.006, 0.016, 6), cloth)], "lantern")
    for p in points: copy(one, p)
    one.location = (0, 0, -50)
    if LIT():
        for p in points[::3]: light("POINT", (p[0], p[1] - 0.16, p[2] - 0.05), (0, 0, 0), 3.6, 0.08, (1, 0.34, 0.16))

def jiufen():
    lens((0.4, -10.5, 2.0), (0, 0, 2.1)); air(0.7)
    steps = stone((0.30, 0.32, 0.33), "steps", 30, 0.6)
    for i in range(26): paint(box((0.15 + 0.012 * i, -4.6 + i * 0.3, 0.07 + i * 0.13), (1.9 - i * 0.012, 0.34, 0.16), soft=0.014), steps)
    land(-14, 14, -12, -4.5, 90, lambda x, y: 0.01 * rough(x, y, 0.4), surface("wet paving", (0.20, 0.23, 0.25), 0.24, bump=("voronoi", 2.6, 0.5), vary=0.25))
    wood, pale = surface("old wood", (0.13, 0.055, 0.03), 0.55, bump=("wave", 7, 0.3), vary=0.3), stone((0.44, 0.45, 0.43), "plaster", 18, 0.25)
    tile = surface("tile", (0.06, 0.085, 0.10), 0.5, bump=("wave", 11, 0.7)); green = surface("green", (0.03, 0.16, 0.13), 0.45)
    rows = []
    for side in (-1, 1):
        for i in range(4):
            y, base = -3.5 + i * 1.9, 0.12 + i * 0.82
            x = side * (2.15 + 0.1 * i) + 0.15
            for floor in range(3 if i else 2):
                z = base + floor * 0.92
                paint(box((x, y, z + 0.44), (2.1, 1.7, 0.88)), pale if (floor + i) % 3 == 0 else wood)
                inner = x - side * 1.055
                windows(y - 0.75, y + 0.75, z + 0.16, z + 0.8, 4, 1, inner, 0.26, 0.5, 0.62, green, turn=1)
                windows(x - 0.95, x + 0.95, z + 0.16, z + 0.8, 5, 1, y - 0.856, 0.24, 0.5, 0.62, green)
                paint(box((x - side * 0.14, y, z + 0.9), (2.34, 1.94, 0.045)), tile)
                edge = x - side * 1.28
                rows += [(edge, y - 0.8 + k * 0.4, z + 0.76) for k in range(5)]
                rows += [(x - 0.95 + k * 0.475, y - 0.96, z + 0.76) for k in range(5)] if i == 0 else []
            paint(gable(2.2, 1.8, 0.42, 0.14, at=(x, y, base + (3 if i else 2) * 0.92)), tile)
    lanterns(rows)
    string = surface("string", (0.02, 0.02, 0.02), 0.9); across = []
    for y, z in ((-2.9, 2.35), (-1.0, 3.05), (1.0, 3.9), (2.9, 4.6)):
        pts = [(0.15 + (k / 8 - 0.5) * 2.3, y, z - 0.26 * math.sin(math.pi * k / 8)) for k in range(9)]
        paint(tube(pts, 0.006), string); across += [(p[0], p[1], p[2] - 0.09) for p in pts[1:-1]]
    lanterns(across, 0.07)
    far_hills(4.6, 24, (0.05, 0.15, 0.11), 5)
    land(-12, 12, 3.5, 12, 70, lambda x, y: 2.4 + 0.42 * (y - 3.5) + 0.5 * rough(x, y, 2.6, 2), surface("slope", (0.035, 0.10, 0.05), 0.95, bump=("voronoi", 4, 1), vary=0.5, vary_scale=3))
    moon(-2.2, 9.6, 0.5, 26)

def pingxi():
    lens((0.3, -11, 2.2), (0, 0, 2.0)); air(0.7)
    def valley(x, y): return 0.02 * rough(x, y, 0.6) + max(0, abs(x + 0.9) - 3.1) ** 1.35 * 0.55 * (1 + 0.25 * rough(x, y, 2.4, 3)) * (0.4 + 0.6 * min(1, max(0, (y + 7) / 7)))
    ground = land(-14, 14, -12, 22, 150, valley, surface("earth", (0.07, 0.10, 0.045), 0.95, vary=0.4, vary_scale=2.5))
    grow(ground, 0.1, 15000, leafy("blades", (0.08, 0.19, 0.05)))
    gravel = surface("gravel", (0.27, 0.28, 0.29), 0.95, bump=("voronoi", 20, 1), vary=0.4, vary_scale=30)
    land(-1.75, -0.05, -12, 24, 24, lambda x, y: 0.10 - 0.09 * abs(x + 0.9) + 0.02 * rough(x, y, 0.12), gravel)
    sleeper, rail = surface("sleeper", (0.16, 0.12, 0.09), 0.9, bump=("wave", 12, 0.5)), surface("rail", (0.42, 0.44, 0.47), 0.22, metal=0.95)
    for i in range(96): paint(box((-0.9, -12 + i * 0.36, 0.115), (1.06, 0.15, 0.05), soft=0.008), sleeper)
    for x in (-1.26, -0.54): paint(box((x, 6, 0.17), (0.05, 36, 0.07)), rail)
    roof = surface("sheet roof", (0.10, 0.22, 0.30), 0.45, metal=0.3, bump=("wave", 10, 0.6)); wall = stone((0.55, 0.56, 0.54), "wall", 16, 0.2); brick = surface("brick", (0.30, 0.13, 0.10), 0.8, bump=("voronoi", 16, 0.4), vary=0.25)
    for i, (x, y) in enumerate(((-3.0, -0.6), (-3.1, 1.5), (-3.0, 3.7), (-3.1, 6), (1.35, 1.2), (1.3, 3.5), (1.35, 5.8), (1.3, 8.2), (-3.0, 8.4))):
        one = house(1.55, 1.9, 1.15 + 0.3 * (i % 3), brick if i % 3 == 1 else wall, roof, 0.3, 3, 2, "y", lit=0.75, door=surface("door", (0.05, 0.12, 0.17), 0.5)); one.location = (x, y, 0.05)
        paint(box((x + (0.95 if x < 0 else -0.95), y, 0.98), (0.5, 1.8, 0.03), (0, 0.16 if x < 0 else -0.16, 0)), roof)
    paper = lambda k: surface(f"paper{k}", ((0.86, 0.30, 0.22), (0.92, 0.72, 0.42), (0.80, 0.42, 0.52), (0.50, 0.66, 0.88))[k], 0.7, glow=(0.42 if HOUR == "night" else 0.55 if HOUR == "dusk" else 0.2), glow_color=((1, 0.16, 0.04), (1, 0.50, 0.12), (1, 0.20, 0.20), (0.20, 0.46, 1))[k])
    skins = [paper(k) for k in range(4)]
    random.seed(12)
    for i in range(19):
        far = random.uniform(0, 1); y = -1.5 + far * 17
        x, z = -0.9 + random.uniform(-1, 1) * (1.5 + far * 4.6), 2.5 + random.uniform(0.0, 1.0) * (1.5 + far * 6.6)
        s = random.uniform(0.85, 1.15) * (1.0 if i else 1.35)
        if i == 0: x, y, z = -1.35, -2.2, 2.75
        lathe([(0.17, -0.3), (0.235, 0.0), (0.25, 0.2), (0.2, 0.34), (0, 0.38)], 6, (x, y, z)).data.materials.append(skins[i % 4])
        bpy.context.scene.objects[-1].scale = (s, s, s)
        if LIT() and i < 5: light("POINT", (x, y - 0.05, z - 0.45), (0, 0, 0), 14, 0.1, (1, 0.6, 0.3))
    dark = leafy("forest", (0.035, 0.095, 0.04)); one = tree(dark, 1.7, 0.75, 4200, 0.12, 3)
    for i in range(46):
        x = random.choice((-1, 1)) * random.uniform(3.9, 9) - 0.9; y = random.uniform(0.5, 17); copy(one, (x, y, valley(x, y) - 0.1), random.uniform(0, 6), random.uniform(0.8, 1.5))
    one.location = (0, 0, -50)
    far_hills(4.2, 27, (0.05, 0.15, 0.10), 6)

def provence():
    lens((0.2, -11, 2.5), (0, 0, 1.45)); air(0.5)
    earth = land(-16, 16, -12, 24, 130, lambda x, y: 0.03 * rough(x, y, 1.0) + 0.016 * max(0, y) ** 1.3, surface("earth", (0.40, 0.29, 0.19), 0.95, bump=("noise", 20, 0.8), vary=0.2))
    grey, purple = leafy("stems", (0.14, 0.21, 0.11), 0.3), leafy("lavender", (0.20, 0.10, 0.46), 0.4)
    verts, faces, flowers, blooms = [], [], [], []
    random.seed(3)
    for row in range(-11, 12):
        foot = row * 1.02 - 0.35
        y = -7.2
        while y < 17:
            x = foot + random.gauss(0, 0.1); z = 0.016 * max(0, y) ** 1.3
            lean = Vector((random.gauss(x - foot, 0.05) * 1.1, random.gauss(0, 0.11), random.uniform(0.24, 0.38)))
            for quad, out, width, a, b in ((verts, faces, 0.007, 0, 0.72), (flowers, blooms, 0.026, 0.62, 1.05)):
                k = len(quad); side = Vector((width, 0, 0)) if random.random() < 0.5 else Vector((width * 0.5, width * 0.8, 0))
                p0, p1 = Vector((x, y, z)) + lean * a, Vector((x, y, z)) + lean * b
                quad += [tuple(p0 - side), tuple(p0 + side), tuple(p1 + side * 0.5), tuple(p1 - side * 0.5)]; out.append((k, k + 1, k + 2, k + 3))
            y += 0.0062 * (1 + max(0, y + 5) * 0.11)
    paint(mesh("stems", verts, faces), grey); paint(mesh("blooms", flowers, blooms), purple)
    wall = stone((0.58, 0.50, 0.40), "farm wall", 15, 0.7, 0.25); roof = surface("roof", (0.44, 0.24, 0.17), 0.8, bump=("wave", 12, 0.9), vary=0.25); blue = surface("shutter", (0.16, 0.30, 0.46), 0.5)
    one = house(2.3, 1.3, 1.15, wall, roof, 0.38, 4, 2, frame=blue, door=blue); one.location = (-2.3, 7.5, 0.12)
    two = house(1.3, 1.2, 0.85, wall, roof, 0.3, 2, 1, frame=blue); two.location = (-0.5, 7.7, 0.12)
    c = cypress()
    for x, y, s in ((-4.0, 7.3, 1.35), (-4.5, 8.0, 1.6), (0.55, 7.9, 1.5), (1.0, 8.4, 1.2), (6.5, 12, 1.5), (7.1, 12.2, 1.3)): copy(c, (x, y, 0.16), random.uniform(0, 6), s)
    c.location = (0, 0, -50)
    t = tree((0.10, 0.19, 0.05), 1.5, 0.75, 6000, 0.09, 5); t.location = (-5.9, 9, 0.2); copy(t, (4.4, 12, 0.3), 2, 1.1)
    far_hills(2.7, 26, (0.22, 0.27, 0.30), 11)

def paris():
    lens((0, -11, 2.0), (0, 0, 2.15)); air(0.7)
    water(-3.4, 2.1, (0.035, 0.085, 0.085), 0.6, 2.0, -0.35)
    paving((0.44, 0.43, 0.41), -12, -3.5, 0.0, 4.2)
    quay = stone((0.50, 0.47, 0.41), "quay", 12, 0.5)
    paint(box((0, 2.3, -0.05), (40, 0.5, 0.62)), quay); paint(box((0, -3.45, -0.14), (40, 0.24, 0.36)), quay)
    lawn = land(-20, 20, 2.5, 26, 60, lambda x, y: 0.24, surface("lawn", (0.08, 0.17, 0.045), 0.95, vary=0.3, vary_scale=2)); grow(lawn, 0.05, 7000, leafy("blades", (0.11, 0.24, 0.06)))
    iron = surface("iron", (0.25, 0.17, 0.115), 0.5, metal=0.45, glow=0.16 if HOUR == "night" else 0.0, glow_color=(1, 0.52, 0.16))
    cx, cy, base = -1.3, 6.5, 0.24
    half = lambda z: 1.62 * math.exp(-z * 0.60) + 0.05
    levels = [0, 0.35, 0.72, 1.1, 1.32, 1.66, 2.0, 2.32, 2.5, 2.85, 3.2, 3.55, 3.9, 4.25, 4.6, 4.95, 5.3, 5.6]
    bars = []
    def bar(a, b, r): bars.append(rod((cx + a[0], cy + a[1], base + a[2]), (cx + b[0], cy + b[1], base + b[2]), r, sides=5))
    for a, b in zip(levels, levels[1:]):
        ha, hb = half(a), half(b); la, lb = (0.52 * math.exp(-a * 0.42)) if a < 2.5 else ha * 2, (0.52 * math.exp(-b * 0.42)) if b < 2.5 else hb * 2
        r = 0.032 * math.exp(-a * 0.16)
        for sx in (-1, 1):
            for sy in (-1, 1):
                A = [(sx * (ha - i * la), sy * (ha - j * la), a) for i, j in ((0, 0), (1, 0), (1, 1), (0, 1))]; B = [(sx * (hb - i * lb), sy * (hb - j * lb), b) for i, j in ((0, 0), (1, 0), (1, 1), (0, 1))]
                for k in range(4):
                    bar(A[k], B[k], r); bar(A[k], B[(k + 1) % 4], r * 0.45); bar(A[(k + 1) % 4], B[k], r * 0.45); bar(B[k], B[(k + 1) % 4], r * 0.5)
    for z, t in ((1.21, 0.14), (2.42, 0.1), (5.5, 0.08)):
        h = half(z) + 0.1; bars.append(box((cx, cy, base + z), (h * 2, h * 2, t)))
    for side in (-1, 1):
        for axis in (0, 1):
            pts = []
            for i in range(13):
                a = math.pi * i / 12; u, z = 0.98 * math.cos(a), 0.1 + 0.95 * math.sin(a); o = side * half(z) * 0.98
                pts.append((u, o, z) if not axis else (o, u, z))
            for p, q in zip(pts, pts[1:]): bar(p, q, 0.03)
    bar((0, 0, 5.5), (0, 0, 6.2), 0.03)
    paint(joined(bars, "tower"), iron)
    if HOUR == "night":
        for z in (0.5, 1.6, 3.0): light("POINT", (cx, cy - 0.3, base + z), (0, 0, 0), 60, 0.3, (1, 0.62, 0.28))
    wall = surface("cream stone", (0.60, 0.55, 0.47), 0.8, bump=("wave", 6, 0.15), vary=0.08); zinc = surface("zinc", (0.20, 0.26, 0.32), 0.45, metal=0.4); frame = surface("frame", (0.72, 0.70, 0.66), 0.7)
    for x, y, w, h in ((-8.6, 6.5, 3.0, 2.0), (-5.6, 7.6, 2.5, 1.8), (3.3, 8, 2.6, 1.8), (6.0, 7, 2.6, 2.0), (8.9, 6.2, 2.8, 2.1)):
        paint(box((x, y, base + h / 2), (w, 1.6, h)), wall); paint(box((x, y, base + h + 0.03), (w + 0.12, 1.72, 0.06)), frame)
        top = rod((x, y, base + h + 0.06), (x, y, base + h + 0.5), 0.7071, 0.56, 4); top.rotation_euler = (0, 0, math.pi / 4); paint(top, zinc)
        top.scale = (1, 1, 1); bpy.context.view_layer.update()
        top.data.transform(__import__("mathutils").Matrix.Rotation(math.pi / 4, 4, "Z")); top.rotation_euler = (0, 0, 0); top.scale = (w, 1.6, 1)
        windows(x - w * 0.46, x + w * 0.46, base + 0.1, base + h * 0.98, round(w * 3), 4, y - 0.806, 0.14, h * 0.15, 0.5, frame)
        windows(x - w * 0.4, x + w * 0.4, base + h + 0.12, base + h + 0.4, round(w * 1.8), 1, y - 0.77, 0.12, 0.2, 0.5, frame)
    t = tree((0.09, 0.19, 0.05), 0.95, 0.46, 3800, 0.065, 4)
    for i in range(15):
        x = -9.5 + i * 1.32
        if abs(x - cx) > 1.0: copy(t, (x, 3.1 + 0.2 * (i % 2), 0.22), i * 1.7, 0.9 + 0.2 * (i % 3) / 2)
    t.location = (0, 0, -50)
    # A bridge over the river, at the right.
    for i in range(5):
        x0 = 2.2 + i * 1.7
        pts = [(x0 + 0.85 - 0.7 * math.cos(math.pi * k / 10), -0.6, -0.36 + 0.56 * math.sin(math.pi * k / 10)) for k in range(11)]
        v, f = [], []
        for y in (-1.0, -0.2):
            for p in pts: v += [(p[0], y, p[2]), (p[0], y, 0.36)]
        n = len(pts) * 2
        for k in range(len(pts) - 1): f += [(k * 2, k * 2 + 2, k * 2 + 3, k * 2 + 1), (n + k * 2, n + k * 2 + 1, n + k * 2 + 3, n + k * 2 + 2), (k * 2, n + k * 2, n + k * 2 + 2, k * 2 + 2)]
        paint(mesh("arch", v, f), quay); paint(box((x0, -0.6, 0.0), (0.3, 0.94, 0.8)), quay); lamp_post((x0, -0.95, 0.5), 0.42)
    paint(box((7, -0.6, 0.4), (10.2, 0.92, 0.1)), quay)
    lamp_post((-3.6, -3.85, 0.0), 1.55)

def venice():
    lens((0.2, -10.5, 2.1), (0, 0, 1.75)); air(0.6)
    water(-14, 40, (0.02, 0.13, 0.13), 0.75, 2.3)
    white = surface("istria", (0.72, 0.72, 0.70), 0.7, bump=("noise", 18, 0.2)); roof = surface("roof", (0.42, 0.20, 0.13), 0.8, bump=("wave", 12, 0.8), vary=0.25); green = surface("green shutter", (0.05, 0.16, 0.13), 0.55)
    colors = ((0.56, 0.27, 0.21), (0.66, 0.50, 0.30), (0.60, 0.36, 0.33), (0.66, 0.60, 0.50), (0.48, 0.20, 0.16))
    random.seed(9)
    for side in (-1, 1):
        y = -4.4 if side < 0 else -1.2
        for i in range(6):
            d, h = random.uniform(1.9, 2.5), random.uniform(2.3, 3.5); x = side * (3.5 + 0.1 * i) - 0.4
            wall = surface(f"stucco{side}{i}", colors[(i * 2 + (side > 0)) % 5], 0.85, bump=("noise", 9, 0.35), vary=0.22, vary_scale=2)
            paint(box((x, y + d / 2, h / 2), (2.8, d, h)), wall); paint(gable(2.8, d, 0.36, 0.1, at=(x, y + d / 2, h)), roof); paint(box((x, y + d / 2, 0.1), (2.9, d + 0.08, 0.5)), white)
            face = x - side * 1.406
            for row in range(3):
                z0 = 0.5 + row * (h - 0.6) / 3
                windows(y + 0.15, y + d - 0.15, z0, z0 + (h - 0.6) / 3 * 0.9, 4, 1, face, 0.24, 0.46, 0.62, white if row == 1 else green, turn=1)
                if row == 1:
                    for k in range(4): paint(ball((face, y + 0.15 + (d - 0.3) * (k + 0.5) / 4, z0 + (h - 0.6) / 6 * 0.9 + 0.26), 0.13, (0.1, 1, 0.9), 16), white)
                    paint(box((face - side * 0.08, y + d / 2, z0 - 0.02), (0.2, d * 0.8, 0.05)), white)
            windows(x - 1.2, x + 1.2, 0.6, h * 0.95, 4, 3, y - 0.006, 0.24, 0.4, 0.6, green)
            y += d + 0.03
    # The bridge at the end, and the bell tower behind it.
    v, f = [], []
    for yy in (7.0, 7.8):
        for k in range(21):
            a = k / 20; x = -2.6 + 4.7 * a; low = 0.0 + 1.12 * math.sin(math.pi * a) ** 0.6; v += [(x, yy, low), (x, yy, 0.62 + 1.0 * math.sin(math.pi * a))]
    for k in range(20): f += [(k * 2, k * 2 + 2, k * 2 + 3, k * 2 + 1), (42 + k * 2, 42 + k * 2 + 1, 42 + k * 2 + 3, 42 + k * 2 + 2), (k * 2, 42 + k * 2, 42 + k * 2 + 2, k * 2 + 2), (k * 2 + 1, k * 2 + 3, 42 + k * 2 + 3, 42 + k * 2 + 1)]
    paint(mesh("bridge", v, f), white)
    for k in range(25):
        a = k / 24; x = -2.6 + 4.7 * a; z = 0.62 + math.sin(math.pi * a); paint(rod((x, 7.0, z), (x, 7.0, z + 0.2), 0.03, sides=8), white)
    paint(tube([(-2.6 + 4.7 * k / 12, 7.0, 0.83 + math.sin(math.pi * k / 12)) for k in range(13)], 0.03), white)
    brick = surface("brick", (0.42, 0.18, 0.13), 0.85, bump=("voronoi", 9, 0.4), vary=0.2)
    paint(box((-0.9, 15, 2.5), (1.15, 1.15, 5.0)), brick); paint(box((-0.9, 15, 5.3), (1.25, 1.25, 0.8)), white)
    windows(-1.4, -0.4, 5.05, 5.6, 4, 1, 14.37, 0.15, 0.5, 0.2); paint(box((-0.9, 15, 5.95), (1.1, 1.1, 0.5)), brick)
    spire = rod((-0.9, 15, 6.2), (-0.9, 15, 7.5), 0.8, 0.01, 4); spire.rotation_euler = (0, 0, math.pi / 4); paint(spire, surface("copper", (0.10, 0.30, 0.25), 0.6))
    # A gondola, and the striped posts.
    black, gold = surface("lacquer", (0.008, 0.01, 0.016), 0.12, coat=1), surface("brass", (0.6, 0.42, 0.14), 0.25, metal=1)
    hull_v, hull_f = [], []
    for i in range(33):
        s = i / 32 * 2 - 1; w = 0.25 * (1 - abs(s) ** 2.4); lift = 0.1 + 0.55 * max(0, abs(s) - 0.55) ** 1.5 * 2
        for o, z in ((-1, 0.17), (-0.72, 0.0), (0.72, 0.0), (1, 0.17)): hull_v.append((o * w, s * 1.75, z + lift - 0.06))
    for i in range(32):
        for j in range(3): hull_f.append((i * 4 + j, i * 4 + j + 1, i * 4 + j + 5, i * 4 + j + 4))
    hull = paint(smooth(mesh("hull", hull_v, hull_f)), black); mod = hull.modifiers.new("t", "SOLIDIFY"); mod.thickness = 0.02
    parts = [hull, paint(box((0, 0.1, 0.17), (0.3, 0.5, 0.1), soft=0.03), surface("seat", (0.05, 0.14, 0.42), 0.8, sheen=0.8)), paint(box((0, 0.42, 0.27), (0.3, 0.06, 0.24), soft=0.02), black)]
    parts.append(paint(tube([(0, -1.72, 0.45), (0, -1.86, 0.62), (0, -1.84, 0.84), (0, -1.7, 0.9)], 0.022), gold))
    boat = joined(parts, "gondola"); boat.location, boat.rotation_euler, boat.scale = (-0.75, -2.6, 0.0), (0, 0, 0.55), (1.15, 1.15, 1.15)
    for x, y, h, c in ((-1.95, -4.1, 1.5, 0), (-2.0, -2.2, 1.35, 1), (-1.9, -0.6, 1.2, 0), (1.35, 0.3, 1.2, 1), (1.4, 2.4, 1.1, 0)):
        for k in range(9): paint(rod((x, y, h * k / 9), (x, y, h * (k + 1) / 9), 0.045, sides=14), white if k % 2 else surface("stripe", ((0.05, 0.14, 0.42), (0.42, 0.03, 0.05))[c], 0.5))
        paint(ball((x, y, h + 0.03), 0.06, sides=16), gold)
    far_hills(0.3, 36)
    paving((0.46, 0.46, 0.45), -14, -6.2, 0.2, 3.0)
    paint(box((0, -6.2, 0.06), (40, 0.2, 0.34), soft=0.02), white)

def tuscany():
    lens((0, -11, 2.9), (0, 0, 1.5)); air(0.5)
    def hill(x, y): return 0.055 * max(0, y + 4) ** 1.12 * 0.9 + 0.62 * math.sin(x * 0.42 + y * 0.28 + 1.2) * min(1, max(0, (y + 5) / 6)) + 0.3 * math.sin(x * 0.2 - y * 0.55) * min(1, max(0, (y + 4) / 5)) + 0.01 * rough(x, y, 0.7)
    field = land(-18, 18, -12, 28, 200, hill, surface("fields", (0.20, 0.27, 0.07), 0.95, bump=("wave", 3.2, 0.5), vary=0.45, vary_scale=0.45)); grow(field, 0.05, 15000, leafy("blades", (0.24, 0.32, 0.09)))
    path = lambda s: (-3.1 + 2.3 * math.sin(s * 5.2 + 0.5) * (1 - s * 0.45), -4.2 + s * 14.5)
    v, f = [], []
    for i in range(121):
        s = i / 120; x, y = path(s); w = 0.24
        for o in (-w, -w / 3, w / 3, w): v.append((x + o, y, hill(x + o, y) + 0.035))
    for i in range(120):
        for j in range(3): f.append((i * 4 + j, i * 4 + j + 1, i * 4 + j + 5, i * 4 + j + 4))
    paint(smooth(mesh("road", v, f)), surface("road", (0.62, 0.55, 0.44), 0.95, bump=("noise", 30, 0.4)))
    c = cypress()
    for i in range(24):
        s = i / 24; x, y = path(s); x += 0.42 * (1 if i % 2 else -1); copy(c, (x, y, hill(x, y) - 0.03), i, 1.0 + 0.16 * math.sin(i * 2.1))
    hx, hy = path(1.0); hz = hill(hx, hy)
    wall = stone((0.60, 0.46, 0.32), "farm", 14, 0.5, 0.2); roof = surface("roof", (0.42, 0.22, 0.14), 0.8, bump=("wave", 12, 0.9), vary=0.25)
    for w, d, h, ox, oy in ((1.8, 1.1, 0.95, 0.2, 0.8), (1.0, 1.0, 1.5, -0.9, 0.9), (1.1, 0.9, 0.7, 1.5, 0.7)):
        one = house(w, d, h, wall, roof, 0.28, 3, 2); one.location = (hx + ox, hy + oy, hz - 0.1)
    for ox, oy, s in ((-1.9, 0.9, 1.5), (-1.6, 1.7, 1.8), (2.4, 0.9, 1.5), (2.8, 1.6, 1.7)): copy(c, (hx + ox, hy + oy, hz - 0.15), ox, s)
    c.location = (0, 0, -50)
    vine, post = leafy("vine", (0.11, 0.22, 0.045)), surface("post", (0.20, 0.15, 0.11), 0.9); random.seed(4)
    clumps = []
    for row in range(8):
        for k in range(30):
            x, y = 2.0 + k * 0.27 + row * 0.12, -0.4 + row * 0.82 - k * 0.05; clumps.append((x, y, hill(x, y) + 0.2, 0.13))
            if k % 5 == 0: paint(rod((x, y, hill(x, y)), (x, y, hill(x, y) + 0.38), 0.012, sides=6), post)
    leaves(clumps, 0.06, 26000, vine)
    if HOUR == "night":
        spark = surface("firefly", (0.8, 1, 0.5), glow=60, glow_color=(0.78, 1, 0.42))
        for _ in range(90):
            x, y = random.uniform(-6, 6), random.uniform(-6.5, 6); paint(ball((x, y, hill(x, y) + random.uniform(0.15, 1.0)), 0.014, sides=8), spark)
    far_hills(2.4, 32, (0.16, 0.24, 0.2), 13)

def mancha():
    lens((0, -11, 1.9), (0, 0, 1.95)); air(0.6)
    def ridge(x, y): return 0.02 * rough(x, y, 0.8) + 0.85 * math.exp(-((y - 3) / 3.4) ** 2) * (1 + 0.16 * math.sin(x * 0.6)) + 0.06 * rough(x, y, 2.5, 4)
    ground = land(-18, 18, -12, 26, 170, ridge, surface("dry earth", (0.42, 0.31, 0.17), 0.95, bump=("noise", 14, 0.7), vary=0.3)); grow(ground, 0.13, 22000, leafy("straw", (0.50, 0.38, 0.17), 0.35))
    white, cap, wood, blue = surface("limewash", (0.84, 0.85, 0.86), 0.75, bump=("noise", 14, 0.3), vary=0.05), surface("thatch", (0.055, 0.06, 0.075), 0.8, bump=("wave", 14, 0.7)), surface("oak", (0.17, 0.11, 0.07), 0.8), surface("blue", (0.05, 0.16, 0.42), 0.6)
    sail = surface("sailcloth", (0.78, 0.79, 0.77), 0.9, bump=("noise", 40, 0.2))
    for x, y, s, turn in ((-2.5, 1.4, 1.28, 0.35), (0.7, 4.2, 1.05, 1.0), (3.6, 6.2, 0.98, 0.2), (-6.0, 5.4, 1.0, 0.75)):
        z = ridge(x, y) - 0.05
        parts = [lathe([(0.56, 0), (0.56, 0.12), (0.53, 0.13), (0.49, 1.5), (0.52, 1.54), (0, 1.54)]), lathe([(0.57, 1.52), (0.54, 1.56), (0.28, 1.95), (0.02, 2.2), (0, 2.2)]), lathe([(0.562, 0), (0.562, 0.13), (0.54, 0.132)])]
        for p, m in zip(parts, (white, cap, blue)): paint(p, m)
        parts.append(paint(box((0, -0.53, 0.33), (0.24, 0.05, 0.5), soft=0.01), blue)); parts += windows(-0.3, 0.3, 1.15, 1.42, 3, 1, -0.505, 0.07, 0.1, 1.0, blue)
        hub = Vector((0, -0.72, 1.62)); parts.append(paint(rod((0, -0.3, 1.66), tuple(hub), 0.05, sides=12), wood))
        for k in range(4):
            a = turn + k * math.pi / 2; d, e = Vector((math.cos(a), 0, math.sin(a))), Vector((-math.sin(a), 0, math.cos(a)))
            parts.append(paint(rod(tuple(hub), tuple(hub + d * 1.55), 0.028, 0.016, 8), wood))
            for o in (0.03, 0.17, 0.31): parts.append(paint(rod(tuple(hub + d * 0.35 + e * o), tuple(hub + d * 1.52 + e * o), 0.009, sides=6), wood))
            for m in range(9): parts.append(paint(rod(tuple(hub + d * (0.36 + m * 0.145)), tuple(hub + d * (0.36 + m * 0.145) + e * 0.31), 0.008, sides=6), wood))
            cloth = [hub + d * 0.5 + e * 0.02, hub + d * 1.5 + e * 0.02, hub + d * 1.5 + e * 0.3, hub + d * 0.5 + e * 0.3]
            parts.append(paint(mesh("sail", [tuple(p + Vector((0, 0.015, 0))) for p in cloth], [(0, 1, 2, 3)]), sail))
        one = joined(parts, "mill"); one.location, one.scale, one.rotation_euler = (x, y, z), (s, s, s), (0, 0, random.uniform(-0.25, 0.35))
    rock = stone((0.42, 0.39, 0.34), "boulder", 10, 0.9)
    for _ in range(26):
        x, y, s = random.uniform(-7, 7), random.uniform(-6.5, 3), random.uniform(0.05, 0.2); paint(ball((x, y, ridge(x, y)), s, (1.3, 1, 0.7), 12), rock)
    bush = leafy("thyme", (0.16, 0.20, 0.10)); random.seed(8)
    leaves([(x, y, ridge(x, y) + 0.05, random.uniform(0.1, 0.24), 0.7) for x, y in ((random.uniform(-7, 7), random.uniform(-6, 4)) for _ in range(30))], 0.05, 16000, bush)
    far_hills(0.8, 36, (0.3, 0.24, 0.17), 15); moon(1.9, 7.4, 0.5, 26)

def uyuni():
    lens((0, -11, 1.75), (0, 0, 1.7)); air(0.2 if HOUR == "night" else 0.85, 1.5, 0.34)
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 14, 0)); flat = bpy.context.object; flat.scale = (90, 60, 1); bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    paint(flat, surface("film of water", (0.50, 0.62, 0.72), 0.015, metal=0.9, bump=("noise", 0.5, 0.012)))
    salt = surface("salt", (0.86, 0.90, 0.95), 0.75, sub=0.15, bump=("noise", 40, 0.6))
    # Ridges of salt between the plates, nearest to us where the water ends.
    def crust(x, y):
        d = noise.voronoi(Vector((x * 0.85, y * 0.85, 0.3)))[0]; edge = d[1] - d[0]
        return 0.05 * math.exp(-(edge / 0.055) ** 2) + 0.006 * rough(x, y, 0.15) + 0.028 - 0.018 * max(0, (y + 7.5)) 
    land(-9, 9, -12, -5.6, 420, crust, salt)
    for x, y, s in ((-3.4, 1.5, 1.0), (-1.3, 3.4, 0.9), (-5.9, 3.0, 1.1), (1.3, 5.5, 0.95), (3.9, 7.5, 1), (-3.0, 7.6, 1), (6.6, 10, 1)):
        one = lathe([(0, 1.02), (0.06, 0.96), (0.32, 0.62), (0.66, 0.24), (0.86, 0.05), (0.95, 0)], 72, (x, y, -0.01)); one.scale = (s, s, s * 0.95); paint(one, salt)
        mod = one.modifiers.new("rough", "DISPLACE"); t = bpy.data.textures.new("r", "CLOUDS"); t.noise_scale = 0.16; mod.texture, mod.strength = t, 0.09
        under = copy(one, (x, y, 0.005), 0, (s, s, -s * 0.95)); bpy.data.objects.remove(under)
    far_hills(2.2, 40, (0.22, 0.2, 0.3), 21, 34, 9)

def miyajima():
    lens((0, -11, 1.9), (0, 0, 1.75)); air(0.7)
    water(-12, 60, (0.015, 0.09, 0.14), 0.45, 1.8)
    red, black, gold = surface("vermilion", (0.56, 0.065, 0.02), 0.45, coat=0.25, bump=("wave", 4, 0.1), vary=0.14), surface("cypress bark", (0.05, 0.05, 0.055), 0.75, bump=("wave", 15, 0.6)), surface("gold", (0.7, 0.5, 0.16), 0.3, metal=1)
    x, y = -1.0, 2.2
    for s in (-1, 1):
        paint(rod((x + s * 1.28, y, -0.2), (x + s * 1.1, y, 2.72), 0.2, 0.155), red); paint(rod((x + s * 1.28, y, -0.2), (x + s * 1.265, y, 0.16), 0.24, 0.23), black)
        for o in (-1, 1):
            paint(rod((x + s * 1.28, y + o * 0.78, -0.2), (x + s * 1.24, y + o * 0.7, 1.34), 0.105, 0.09), red); paint(rod((x + s * 1.28, y + o * 0.78, 1.34), (x + s * 1.28, y + o * 0.78, 1.42), 0.15, 0.11), black)
        for z in (0.62, 1.12): paint(box((x + s * 1.255, y, z), (0.09, 1.86, 0.12), soft=0.01), red)
    paint(box((x, y, 2.16), (3.15, 0.16, 0.2), soft=0.01), red); paint(box((x, y - 0.02, 2.48), (0.42, 0.2, 0.44), soft=0.01), red); paint(box((x, y - 0.13, 2.48), (0.3, 0.02, 0.32)), gold)
    def beam(z, half, up, w, t, m):
        v, f = [], []
        for i in range(25):
            s = i / 24 * 2 - 1; lift = up * abs(s) ** 2.6
            v += [(x + s * half, y - w / 2, z + lift), (x + s * half, y + w / 2, z + lift), (x + s * half, y + w / 2, z + lift + t), (x + s * half, y - w / 2, z + lift + t)]
        for i in range(24):
            for j in range(4): f.append((i * 4 + j, i * 4 + (j + 1) % 4, (i + 1) * 4 + (j + 1) % 4, (i + 1) * 4 + j))
        f += [(0, 3, 2, 1), (96, 97, 98, 99)]; paint(mesh("beam", v, f), m)
    beam(2.7, 1.95, 0.2, 0.26, 0.17, red); beam(2.87, 2.1, 0.22, 0.34, 0.09, red); beam(2.96, 2.22, 0.24, 0.56, 0.09, black)
    # The island behind, and its pagoda.
    isle = lambda xx, yy: 3.3 * math.exp(-((xx + 5.5) / 5.5) ** 2 - ((yy - 15) / 3.6) ** 2) + 2.0 * math.exp(-((xx - 6.5) / 5) ** 2 - ((yy - 17) / 3.4) ** 2) + 0.32 * rough(xx, yy, 1.5, 5) - 0.42
    land(-18, 18, 9, 23, 170, isle, surface("wooded", (0.045, 0.11, 0.05), 0.95, bump=("voronoi", 3.6, 1), vary=0.45, vary_scale=2))
    t = tree((0.05, 0.13, 0.05), 0.9, 0.5, 1500, 0.13, 6)
    for _ in range(110):
        xx, yy = random.uniform(-14, 13), random.uniform(10.2, 16); z = isle(xx, yy)
        if z > 0.1: copy(t, (xx, yy, z - 0.15), random.uniform(0, 6), random.uniform(0.7, 1.2))
    t.location = (0, 0, -50)
    wall = surface("white wall", (0.75, 0.74, 0.70), 0.8); px, py = 3.3, 11.2; pz = 0.35
    for i in range(5):
        w, z = 0.95 - i * 0.1, pz + i * 0.5; paint(box((px, py, z + 0.2), (w * 0.62, w * 0.62, 0.42)), red if i % 2 else wall)
        r = rod((px, py, z + 0.38), (px, py, z + 0.56), w * 0.92, w * 0.42, 4); r.rotation_euler = (0, 0, math.pi / 4); paint(r, black)
    paint(rod((px, py, pz + 2.5), (px, py, pz + 3.1), 0.03, 0.01), gold)
    if LIT():
        for s in (-1, 1): light("SPOT", (x + s * 2.0, y - 3.2, 0.2), (x + s * 0.6, y, 2.2), 260, 0.1, (1, 0.72, 0.42))
        glow = surface("lit", WALL_LIGHT, glow=7, glow_color=WALL_LIGHT)
        for i in range(9): paint(box((1.3 + i * 0.62, 10.5, 0.36), (0.13, 0.13, 0.18)), glow)
    sand = land(-12, 12, -12, -5.3, 130, lambda xx, yy: 0.12 * max(0, (-5.5 - yy)) ** 0.8 - 0.02 + 0.012 * rough(xx, yy, 0.4), surface("wet sand", (0.34, 0.31, 0.26), 0.35, bump=("noise", 50, 0.3)))
    moon(3.7, 7.5, 0.5, 28)

def fuji():
    lens((0, -11, 2.0), (0, 0, 2.0)); air(0.55)
    water(-12, 22, (0.02, 0.10, 0.18), 0.22, 1.1)
    def cone(x, y):
        r = math.hypot((x + 0.8) * 0.9, (y - 26) * 0.9); z = 7.6 * math.exp(-r / 4.6) - 0.55; crater = 5.35 + 0.12 * rough(x, y, 0.6, 3)
        # Its foot goes down behind the far shore, and never through it.
        return min(z, crater) + 0.1 * rough(x, y, 0.9, 5) * min(1, max(0, z)) - 2.4 * max(0, min(1, (20 - y) / 3.2))
    m = surface("mountain", (0.07, 0.13, 0.24), 0.9, bump=("noise", 6, 0.8))
    n, l = m.node_tree.nodes, m.node_tree.links
    where, parts, wander, add, ramp = (n.new(k) for k in ("ShaderNodeTexCoord", "ShaderNodeSeparateXYZ", "ShaderNodeTexNoise", "ShaderNodeMath", "ShaderNodeValToRGB"))
    wander.inputs["Scale"].default_value, wander.inputs["Detail"].default_value = 2.2, 8
    add.operation, add.inputs[2].default_value, add.inputs[1].default_value = "MULTIPLY_ADD", 0, 2.6
    l.new(where.outputs["Object"], parts.inputs[0]); l.new(where.outputs["Object"], wander.inputs["Vector"]); l.new(wander.outputs["Fac"], add.inputs[0]); l.new(parts.outputs["Z"], add.inputs[2])
    reach = n.new("ShaderNodeMapRange"); reach.inputs["From Min"].default_value, reach.inputs["From Max"].default_value = 4.0, 4.5; l.new(add.outputs[0], reach.inputs["Value"]); l.new(reach.outputs["Result"], ramp.inputs[0])
    ramp.color_ramp.elements[0].color, ramp.color_ramp.elements[1].color = ((0.085, 0.15, 0.27, 1) if HOUR != "night" else (0.05, 0.08, 0.14, 1)), (0.86, 0.91, 0.97, 1); l.new(ramp.outputs[0], n["Principled BSDF"].inputs["Base Color"])
    land(-19, 17, 15, 34, 300, cone, m)
    shore = lambda x, y: 0.55 * math.exp(-((y - 16) / 1.4) ** 2) * (0.8 + 0.6 * rough(x, y, 2, 6)) + 0.06 - 0.3 * math.exp(-(y - 13) * 4)
    land(-20, 20, 13, 19, 160, shore, surface("far shore", (0.05, 0.11, 0.07), 0.95, bump=("voronoi", 4, 1), vary=0.5, vary_scale=3))
    if LIT():
        lit = surface("lit", WALL_LIGHT, glow=9, glow_color=WALL_LIGHT); random.seed(2)
        for _ in range(46): paint(box((random.uniform(-11, 9), random.uniform(13.8, 15), random.uniform(0.06, 0.3)), (0.06, 0.04, 0.05)), lit)
    land(-14, 14, -12, -4.9, 120, lambda x, y: 0.26 * (1 - math.exp(-max(0, -5 - y) * 1.4)) - 0.04 + 0.02 * rough(x, y, 0.5), surface("bank", (0.07, 0.11, 0.045), 0.95, vary=0.3))
    grow(bpy.context.scene.objects[-1], 0.09, 15000, leafy("blades", (0.10, 0.23, 0.06)))
    # A branch of cherry, over our heads from the left.
    random.seed(21)
    bark = surface("cherry bark", (0.07, 0.045, 0.045), 0.8, bump=("wave", 9, 0.6)); petals = leafy("petals", (0.90, 0.62, 0.70), 0.14); knots = []
    def branch(a, way, long, r, deep):
        pts, at = [a], Vector(a)
        for _ in range(6):
            way = (way + Vector((random.gauss(0, 0.16), random.gauss(0, 0.1), random.gauss(0, 0.16)))).normalized(); at = at + way * long / 6; pts.append(tuple(at))
            if deep < 2: knots.append((*at, random.uniform(0.07, 0.15)))
        paint(tube(pts, r), bark)
        if deep:
            for p in pts[1:]:
                for _ in range(2): branch(p, (way + Vector((random.gauss(0, 0.7), random.gauss(0, 0.5), random.gauss(-0.1, 0.6)))).normalized(), long * random.uniform(0.36, 0.56), r * 0.5, deep - 1)
    branch((-4.6, -4.2, 4.15), Vector((1, 0.05, -0.1)), 3.6, 0.05, 2); branch((-4.6, -4.6, 3.3), Vector((1, 0.1, 0.12)), 1.9, 0.035, 2)
    leaves(knots, 0.055, 24000, petals, 1.1)
    for _ in range(40):
        x, y = random.uniform(-4, 4), random.uniform(-7, -4); paint(ball((x, y, random.uniform(0.3, 3.4)), 0.022, (1, 0.8, 0.25), 8), petals)
    moon(3.4, 8.8, 0.5, 30)

def hanok(w, d, h):
    """A tiled house with its eaves turned up."""
    wall, wood, tile, door = surface("hanji wall", (0.70, 0.69, 0.65), 0.85), surface("pine", (0.20, 0.10, 0.055), 0.6), surface("giwa", (0.055, 0.07, 0.085), 0.55, bump=("wave", 13, 0.9)), surface("paper door", (0.78, 0.74, 0.64), 0.8, glow=0.5 if LIT() else 0, glow_color=WALL_LIGHT)
    parts = [paint(box((0, 0, 0.09), (w + 0.1, d + 0.1, 0.18)), stone((0.45, 0.45, 0.44), "plinth", 14, 0.6)), paint(box((0, 0, 0.18 + h / 2), (w, d, h)), wall)]
    bays = max(2, round(w / 0.5))
    for i in range(bays + 1): parts.append(paint(box((-w / 2 + w * i / bays, -d / 2, 0.18 + h / 2), (0.05, 0.05, h)), wood))
    for z in (0.2, 0.18 + h * 0.96): parts.append(paint(box((0, -d / 2, z), (w, 0.05, 0.05)), wood))
    for i in range(bays):
        x = -w / 2 + w * (i + 0.5) / bays; ww = w / bays * 0.66; parts.append(paint(box((x, -d / 2 - 0.008, 0.2 + h * 0.48), (ww, 0.02, h * 0.74)), door))
        for k in range(1, 4): parts.append(paint(box((x - ww / 2 + ww * k / 4, -d / 2 - 0.022, 0.2 + h * 0.48), (0.008, 0.01, h * 0.74)), wood))
        for k in range(1, 5): parts.append(paint(box((x, -d / 2 - 0.022, 0.2 + h * 0.11 + h * 0.74 * k / 5), (ww, 0.01, 0.008)), wood))
    a, b, rise, top = w / 2 + 0.24, d / 2 + 0.26, 0.36, 0.18 + h
    def roof(u, v):
        x, y = u * 2, v * 2; side = abs(y)
        return (x * a, y * b, top + rise * (1 - side) ** 1.35 + 0.15 * abs(x) ** 4 * (0.35 + 0.65 * side) + 0.03)
    over = paint(sheet(1, 1, 36, roof), tile); mod = over.modifiers.new("t", "SOLIDIFY"); mod.thickness = -0.06; parts.append(over)
    for k in range(int(a * 2 / 0.11)):
        x = -a + 0.055 + k * 0.11; u = x / a / 2
        for s in (-1, 1):
            pts = [roof(u, s * (0.5 - 0.5 * i / 5)) for i in range(6)]; parts.append(paint(tube([(p[0], p[1], p[2] + 0.014) for p in pts], 0.021), tile))
    ridge = [roof(-0.5 + i / 10, 0) for i in range(11)]; parts.append(paint(tube([(p[0], p[1], p[2] + 0.05) for p in ridge], 0.055), tile)); parts.append(paint(tube([(p[0], p[1], p[2] + 0.11) for p in ridge], 0.03), surface("ridge lime", (0.55, 0.56, 0.56), 0.8)))
    return joined(parts, "hanok")

def bukchon():
    lens((0.2, -11, 3.0), (0, 0, 1.95)); air(0.6)
    slope = lambda y: 0.2 * max(0, y + 4.5)
    land(-16, 16, -12, 14, 120, lambda x, y: slope(y) + 0.006 * rough(x, y, 0.4), surface("lane", (0.40, 0.40, 0.39), 0.8, bump=("voronoi", 3.6, 0.25), vary=0.15))
    homes = [hanok(2.5, 1.35, 0.72), hanok(1.9, 1.3, 0.68)]
    wall, cap = surface("stone wall", (0.46, 0.44, 0.41), 0.9, bump=("voronoi", 6, 1), vary=0.3, vary_scale=9), surface("giwa", (0.055, 0.07, 0.085), 0.55, bump=("wave", 13, 0.9))
    for i in range(6):
        y = -2.6 + i * 2.15; z = slope(y) + 0.02
        for side in (-1, 1):
            one = homes[(i + (side > 0)) % 2]; copy(one, (side * 2.75 - 0.15 * side * (i % 2) - 0.2, y + 0.55, z + 0.34), side * 0.05, 1)
            copy(homes[i % 2], (side * 5.7 - 0.2, y + 0.9, z + 0.4), side * -0.04, 1); copy(homes[(i + 1) % 2], (side * 8.5 - 0.2, y + 0.4, z + 0.4), 0.03, 1)
            x = side * 1.22 - 0.2
            paint(box((x, y + 0.5, z + 0.3), (0.16, 2.1, 0.86)), wall); paint(gable(0.3, 2.14, 0.08, 0.04, at=(x, y + 0.5, z + 0.74), along="y") if False else box((x, y + 0.5, z + 0.77), (0.3, 2.14, 0.07), soft=0.03), cap)
            paint(box((side * 2.9 - 0.2, y - 0.52, z + 0.2), (3.3, 0.16, 0.66)), wall); paint(box((side * 2.9 - 0.2, y - 0.52, z + 0.56), (3.3, 0.3, 0.07), soft=0.03), cap)
    for one in homes: one.location = (0, 0, -50)
    pine = tree((0.045, 0.12, 0.05), 1.3, 0.6, 4200, 0.07, 9); maple = tree((0.40, 0.10, 0.045) if HOUR != "morning" else (0.10, 0.22, 0.06), 1.2, 0.55, 4200, 0.07, 10)
    for x, y, one in ((-4.3, -1.8, pine), (4.0, -2.1, maple), (-4.4, 2.8, maple), (4.3, 2.4, pine), (-7.1, 4.5, pine), (7.0, 5.5, maple)): copy(one, (x, y, slope(y)), x, 1)
    pine.location = maple.location = (0, 0, -50)
    if LIT():
        for i in range(5): light("POINT", (-0.2 + 0.7 * (-1) ** i, -2.5 + i * 2.1, slope(-2.5 + i * 2.1) + 0.95), (0, 0, 0), 16, 0.1, WALL_LIGHT)
    far_hills(4.4, 28, (0.08, 0.16, 0.13), 17)
    steel = surface("tower", (0.62, 0.66, 0.70), 0.5, metal=0.3); paint(rod((-0.3, 26, 3.4), (-0.3, 26, 6.1), 0.14, 0.1), steel); paint(rod((-0.3, 26, 5.2), (-0.3, 26, 5.6), 0.34, 0.4), steel); paint(rod((-0.3, 26, 6.1), (-0.3, 26, 7.6), 0.05, 0.015), steel)
    moon(3.2, 8.6, 0.72, 27)

def jeju():
    lens((0, -11, 2.3), (0, 0, 1.55)); air(0.65)
    water(3.5, 60, (0.015, 0.13, 0.19), 0.6, 1.2)
    ground = lambda x, y: 0.03 * rough(x, y, 0.8) + 0.02
    g = land(-16, 16, -12, 5.0, 150, lambda x, y: ground(x, y) - max(0, y - 3.3) * 0.3, surface("earth", (0.07, 0.075, 0.05), 0.95, vary=0.4)); grow(g, 0.1, 20000, leafy("blades", (0.12, 0.27, 0.06)))
    # The crater by the sea.
    def crater(x, y):
        r = math.hypot((x + 1.9) / 1.35, y - 17); rim = 2.5 + 0.35 * math.sin(math.atan2(y - 17, x + 1.9) * 9) * 0.5
        return (rim / (1 + math.exp((r - 2.75) * 3.4)) - 0.75 * math.exp(-(r / 1.4) ** 2)) + 0.2 * rough(x, y, 0.7, 2) * (1 if r < 3.6 else 0.1) - 0.14
    land(-9, 6, 11, 22, 240, crater, surface("tuff", (0.16, 0.19, 0.12), 0.95, bump=("noise", 5, 1), vary=0.45, vary_scale=1.6))
    far_hills(0.5, 42, (0.1, 0.18, 0.2), 9)
    basalt = surface("basalt", (0.055, 0.058, 0.065), 0.95, bump=("noise", 26, 1), vary=0.35, vary_scale=8); random.seed(6)
    bits = []
    for k in range(5):
        one = ball((0, 0, 0), 0.15, (1.25, 0.95, 0.85), 14); mod = one.modifiers.new("rough", "DISPLACE"); t = bpy.data.textures.new("r", "CLOUDS"); t.noise_scale = 0.14; mod.texture, mod.strength = t, 0.14; paint(one, basalt); one.location = (k, 0, -50); bits.append(one)
    def wall(x0, y0, x1, y1):
        n = int(math.hypot(x1 - x0, y1 - y0) / 0.25)
        for i in range(n):
            for row in range(3):
                s = (i + 0.5 * (row % 2)) / n; x, y = x0 + (x1 - x0) * s, y0 + (y1 - y0) * s; one = copy(random.choice(bits), (x + random.gauss(0, 0.02), y + random.gauss(0, 0.03), ground(x, y) + 0.1 + row * 0.2), random.uniform(0, 6), random.uniform(0.85, 1.15)); one.rotation_euler = (random.uniform(0, 6), random.uniform(0, 6), 0)
    wall(-9, -2.3, -0.9, -1.5); wall(0.6, -1.3, 9, -0.6); wall(-9, 2.5, 9, 2.9); wall(-3.6, -1.7, -3.1, 2.6)
    fruit = surface("tangerine", (0.86, 0.27, 0.02), 0.4, coat=0.3, bump=("noise", 60, 0.15)); one = tree((0.045, 0.15, 0.04), 1.15, 0.58, 5600, 0.08, 13, fruit)
    for x, y, s in ((-5.6, -0.7, 1), (-4.5, 0.9, 1.05), (-2.1, -0.2, 1.12), (-1.0, 1.3, 1), (-6.6, 1.2, 1), (2.1, 0.5, 1), (3.6, 1.3, 1.05), (5.2, 0.5, 1.1), (6.7, 1.4, 1)): copy(one, (x, y, 0.02), x * 3, s)
    one.location = (0, 0, -50)
    # The grandfather of stone.
    x, y = -2.15, -4.0
    lathe([(0, 0), (0.3, 0), (0.33, 0.2), (0.31, 0.62), (0.24, 0.8), (0.29, 0.9), (0.31, 1.1), (0.3, 1.27), (0.36, 1.3), (0.36, 1.35), (0.27, 1.38), (0.25, 1.5), (0.15, 1.58), (0, 1.6)], at=(x, y, 0.02)).data.materials.append(basalt)
    for s in (-1, 1):
        paint(ball((x + s * 0.11, y - 0.26, 1.15), 0.065, (1, 0.7, 1), 16), basalt); paint(ball((x + s * 0.14, y - 0.27, 0.45 + 0.1 * s), 0.13, (1.35, 0.55, 0.6), 16), basalt)
    paint(ball((x, y - 0.29, 1.04), 0.06, (0.9, 0.8, 1.5), 16), basalt); paint(box((x, y - 0.27, 0.93), (0.14, 0.05, 0.025), soft=0.01), basalt)
    if HOUR == "night": light("AREA", (-5, -8, 3), (x, y, 0.8), 40, 1.5, (0.6, 0.76, 1))
    moon(3.6, 7.2, 0.5, 30)

PLACES = {f.__name__: f for f in (london, cornwall, jiufen, pingxi, provence, paris, venice, tuscany, mancha, uyuni, miyajima, fuji, bukchon, jeju)}
EXPOSURE = {"morning": 0.2, "dusk": 0.5, "night": 0.95}

def make(place, hour, out, draft):
    global HOUR
    HOUR = hour
    fresh(480 if draft else 960, 320 if draft else 640, 24 if draft else 60, False, EXPOSURE[hour], "AgX - Medium High Contrast" if hour == "night" else "AgX - Punchy")
    PLACES[place]()
    save(f"{out}/{place}-{hour}.png")
    bpy.ops.outliner.orphans_purge(do_recursive=True)

if __name__ == "__main__":
    folder, names = arguments()
    draft = "--draft" in names; names = [n for n in names if n != "--draft"] or list(PLACES)
    for name in names:
        place, _, hour = name.partition("-")
        for one in ([hour] if hour else SKIES): make(place, one, folder, draft)
