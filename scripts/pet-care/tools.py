"""今天的小狀況's nine things (lib/shop/petSituations.ts) and what is rubbed off,
each alone on nothing, lit from the upper left as her studio is."""
import os, sys, math, random
sys.path.insert(0, os.path.dirname(__file__))
from studio import *

def studio(size=2.5, at=(0, -6, 2.6), to=(0, 0, 0)):
    scene = fresh(560, 560, 110, True, -0.35)
    world = bpy.data.worlds.new("world"); scene.world = world; world.use_nodes = True
    world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.72, 0.82, 0.95, 1)
    world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.55
    camera(at, to, scale=size)
    light("AREA", (-3.2, -3.4, 5), (0, 0, 0), 420, 2.4)
    light("AREA", (4, -2, 2), (0, 0, 0), 90, 3, (0.75, 0.87, 1))
    light("AREA", (1, 4, 3), (0, 0, 0), 240, 2, (0.85, 0.93, 1))
    return scene

def towel():
    studio(2.5, (0, -5, 4.2))
    def fold(u, v): return 0.16 * math.sin(u * 9 + v * 2) * (0.5 + v) + 0.07 * math.sin(v * 13 + u * 3) + 0.05 * math.sin((u + v) * 21)
    cloth = sheet(1.95, 1.5, 90, fold)
    stripe = surface("stripe", SKY, 0.9, sheen=0.6)
    paint(cloth, surface("towel", (0.62, 0.82, 0.94), 0.95, sheen=0.5, bump=("noise", 90, 0.5)), stripe)
    for face in cloth.data.polygons:
        v = face.center[1]
        if 0.42 < abs(v) < 0.47 or 0.52 < abs(v) < 0.6: face.material_index = 1
    cloth.modifiers.new("thick", "SOLIDIFY").thickness = 0.05
    pile(cloth, 0.014, 16000, 0.004, 1, 1.2)
    cloth.rotation_euler = (0.1, 0.05, 0.5)

def blanket():
    studio(2.6, (0, -5, 4))
    layers = [(NAVY, 0.0, 1.7, 1.25), ((0.02, 0.075, 0.25), 0.17, 1.66, 1.2), (NAVY, 0.34, 1.62, 1.16)]
    for i, (color, z, w, d) in enumerate(layers):
        def soft(u, v, z=z, i=i):
            edge = max(abs(u), abs(v)) * 2
            return z + 0.15 * (1 - edge ** 8) + 0.02 * math.sin(u * 11 + i) + 0.016 * math.sin(v * 13 + i * 2)
        one = sheet(w, d, 60, soft)
        paint(one, surface(f"wool{i}", color, 0.95, sheen=0.5, bump=("voronoi", 26, 0.6)))
        pile(one, 0.016, 16000, 0.005, 1, 1.2)
        one.rotation_euler = (0, 0, 0.38)
    random.seed(4)
    for k in range(15):
        a, r = k * 2.4, 0.11 + 0.125 * math.sqrt(k)
        x, y = r * math.cos(a) * 1.15, r * math.sin(a) * 0.9
        # Turned with the blanket they are knitted into.
        star = ball((x * math.cos(0.38) - y * math.sin(0.38), x * math.sin(0.38) + y * math.cos(0.38), 0.53), 0.028, (1, 1, 0.5), 12)
        paint(star, surface(f"star{k}", ICE, 0.6, sheen=0.4))

def comb():
    studio(2.4, (0, -3.4, 5.2))
    wood = surface("wood", (0.46, 0.27, 0.13), 0.38, coat=0.35, bump=("wave", 5, 0.1), vary=0.28, vary_scale=3)
    parts = [box((0, 0.3, 0), (1.9, 0.34, 0.13), soft=0.06)]
    for i in range(23):
        x = -0.86 + i * 0.0782
        wide = 0.045 if 0 < i < 22 else 0.08
        parts.append(box((x, -0.2, 0), (wide, 0.78, 0.085), soft=0.018))
    for p in parts: paint(p, wood); p.rotation_euler = (0, 0, 0)
    holder = bpy.data.objects.new("holder", None); bpy.context.collection.objects.link(holder)
    for p in parts: p.parent = holder
    for k, x in enumerate((-0.62, -0.5, -0.38)):
        paint(ball((x, 0.32, 0.065), 0.034, (1, 1, 0.5)), surface(f"inlay{k}", ICE, 0.25, coat=0.6)).parent = holder
    holder.rotation_euler = (0.1, 0, 0.5)

def sponge():
    studio(2.3, (0, -5, 3.3))
    body = box((0, 0, 0), (1.5, 0.95, 0.56))
    mod = body.modifiers.new("round", "BEVEL"); mod.width, mod.segments = 0.17, 5
    remesh = body.modifiers.new("fine", "REMESH"); remesh.mode, remesh.octree_depth = "SMOOTH", 7
    for scale, depth in ((0.15, 0.13), (0.055, 0.045)):
        t = bpy.data.textures.new(f"holes{scale}", "VORONOI"); t.noise_scale, t.noise_intensity = scale, 1.1
        d = body.modifiers.new(f"holes{scale}", "DISPLACE"); d.texture, d.strength, d.mid_level = t, depth, 0.55
        d.texture_coords = "LOCAL"
    paint(body, surface("sponge", (0.52, 0.76, 0.86), 0.9, sub=0.35, vary=0.12)); smooth(body)
    body.rotation_euler = (0.12, 0.1, 0.45)
    foam = surface("foam", (0.8, 0.93, 1), 0.12, coat=0.5)
    random.seed(3)
    for _ in range(70):
        a = random.uniform(0, math.tau); r = random.uniform(0.25, 0.78)
        x, y = r * math.cos(a) * 0.95, r * math.sin(a) * 0.55
        paint(ball((x, y - 0.05, 0.28 + random.uniform(-0.02, 0.08) - 0.12 * r), random.uniform(0.03, 0.1), sides=20), foam)

def glass():
    studio(2.4, (0, -6, 2.1))
    clear = pane("glass", (0.9, 0.96, 1), 0.07, 0.95)
    lathe([(0, -0.84), (0.44, -0.84), (0.5, -0.8), (0.62, 0.78), (0.6, 0.8), (0.58, 0.78), (0.46, -0.66), (0.4, -0.7), (0, -0.7)]).data.materials.append(clear)
    water = lathe([(0, -0.69), (0.4, -0.69), (0.45, -0.65), (0.545, 0.42), (0, 0.42)])
    paint(water, pane("water", (0.42, 0.72, 0.93), 0.06, 0.4))
    straw = tube([(-0.2, 0, -0.62), (0.05, 0, 0.1), (0.3, 0, 0.85), (0.42, 0, 1.1), (0.7, 0, 1.16)], 0.045)
    straw.data.materials.append(surface("straw", SKY, 0.3, coat=0.5))

def lantern():
    studio(2.9, (0, -6, 1.7))
    steel = surface("steel", (0.05, 0.08, 0.14), 0.32, metal=0.85, bump=("noise", 40, 0.05))
    for z, r, h in ((-0.95, 0.56, 0.12), (-0.83, 0.48, 0.12), (0.5, 0.5, 0.1)):
        bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=r, depth=h, location=(0, 0, z), rotation=(0, 0, 0.26)); paint(bpy.context.object, steel)
        m = bpy.context.object.modifiers.new("soft", "BEVEL"); m.width, m.segments = 0.02, 3
    bpy.ops.mesh.primitive_cone_add(vertices=6, radius1=0.56, radius2=0.16, depth=0.4, location=(0, 0, 0.75), rotation=(0, 0, 0.26)); paint(bpy.context.object, steel)
    for i in range(6):
        a = i / 6 * math.tau + 0.26
        x, y = 0.45 * math.cos(a), 0.45 * math.sin(a)
        paint(rod((x, y, -0.8), (x, y, 0.5), 0.024), steel)
    bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=0.43, depth=1.28, location=(0, 0, -0.15), rotation=(0, 0, 0.26))
    paint(bpy.context.object, surface("pane", (0.8, 0.92, 1), 0.3, glass=0.95, alpha=0.5))
    bpy.ops.mesh.primitive_torus_add(major_radius=0.2, minor_radius=0.026, location=(0, 0, 1.13), rotation=(math.pi / 2, 0, 0)); paint(smooth(bpy.context.object), steel)
    paint(ball((0, 0, -0.22), 0.2), surface("light", (0.75, 0.92, 1), glow=26, glow_color=(0.62, 0.86, 1)))
    light("POINT", (0, 0, -0.2), (0, 0, 0), 60, 0.2, (0.66, 0.87, 1))

def fan():
    studio(2.5, (0, -6, 0.6), (0, 0, 0.1))
    n, r0, r1, spread = 22, 0.42, 1.42, math.radians(150)
    verts, faces = [], []
    for i in range(n * 2 + 1):
        a = -spread / 2 + spread * i / (n * 2)
        y = 0.045 * (1 if i % 2 else -1)
        verts += [(r0 * math.sin(a), y * 0.5, r0 * math.cos(a)), (r1 * math.sin(a), y, r1 * math.cos(a))]
    for i in range(n * 2): faces.append((i * 2, i * 2 + 2, i * 2 + 3, i * 2 + 1))
    paper = mesh("paper", verts, faces)
    m = surface("paper", NAVY, 0.7, sheen=0.3)
    nodes, links = m.node_tree.nodes, m.node_tree.links
    # Waves of ice along its edge, and a moon: by where it is, so that they run over the folds.
    where, apart, ramp = nodes.new("ShaderNodeTexCoord"), nodes.new("ShaderNodeSeparateXYZ"), nodes.new("ShaderNodeValToRGB")
    flat, length = nodes.new("ShaderNodeVectorMath"), nodes.new("ShaderNodeVectorMath")
    flat.operation, length.operation = "MULTIPLY", "LENGTH"
    flat.inputs[1].default_value = (1, 0, 1)
    links.new(where.outputs["Object"], flat.inputs[0]); links.new(flat.outputs[0], length.inputs[0]); links.new(length.outputs["Value"], ramp.inputs["Fac"])
    ramp.color_ramp.interpolation = "LINEAR"
    e = ramp.color_ramp.elements
    e[0].position, e[0].color = 0.0, (*SKY, 1); e[1].position, e[1].color = 1.0, (*NAVY, 1)
    scale = nodes.new("ShaderNodeMath"); scale.operation = "DIVIDE"; scale.inputs[1].default_value = 1.45
    links.new(length.outputs["Value"], scale.inputs[0]); links.new(scale.outputs[0], ramp.inputs["Fac"])
    for at, color in ((0.3, ICE), (0.52, SKY), (0.9, NAVY), (0.94, ICE), (0.98, ICE)):
        x = e.new(at); x.color = (*color, 1)
    links.new(ramp.outputs["Color"], nodes["Principled BSDF"].inputs["Base Color"])
    paint(paper, m)
    paper.modifiers.new("thick", "SOLIDIFY").thickness = 0.006
    wood = surface("ribs", (0.5, 0.31, 0.16), 0.4, coat=0.3)
    for i in range(n + 1):
        a = -spread / 2 + spread * i / n
        end = 1.44 if i in (0, n) else 0.62
        paint(rod((0, -0.02, -0.06), (end * math.sin(a), -0.035, end * math.cos(a)), 0.03 if i in (0, n) else 0.014, sides=8), wood)
    paint(ball((0, -0.06, -0.03), 0.055), surface("pin", (0.7, 0.75, 0.8), 0.2, metal=1))
    for o in list(bpy.context.collection.objects):
        if o.type == "MESH": o.location.z -= 0.55

def ball_():
    studio(2.3, (0, -6, 2.2))
    body = ball((0, 0, 0), 0.92, sides=96)
    felt = [surface("felt", NAVY, 0.95, sheen=0.9), surface("ice", ICE, 0.95, sheen=0.9), surface("sky", SKY, 0.95, sheen=0.9)]
    paint(body, *felt)
    for face in body.data.polygons:
        x, y, z = face.center
        a = (math.atan2(y, x) / math.tau * 6 + 0.25) % 6
        face.material_index = (1 if int(a) % 2 else 0) if abs(z) < 0.83 else 2
    pile(body, 0.008, 9000, 0.004, 1, 1.0)
    body.rotation_euler = (0.5, 0.25, 0.3)

def pillow():
    studio(2.5, (0, -5, 3.4))
    def puff(side):
        def at(u, v):
            a, b = 1 - (2 * abs(u)) ** 2.6, 1 - (2 * abs(v)) ** 2.6
            pull = 1 - 0.09 * ((2 * u) ** 2 * (1 - (2 * v) ** 2) + (2 * v) ** 2 * (1 - (2 * u) ** 2))
            h = 0.36 * max(0, a) ** 0.55 * max(0, b) ** 0.55
            h += 0.014 * math.sin(u * 23 + v * 9) * max(0, a * b) + 0.02 * math.sin(math.atan2(v, u) * 14) * (abs(u) + abs(v)) * max(0, a * b)
            return (u * 1.95 * pull, v * 1.35 * pull, side * h)
        return at
    for side in (1, -1):
        one = sheet(1, 1, 90, puff(side)); paint(one, surface(f"linen{side}", (0.66, 0.82, 0.95), 0.85, sheen=0.4, bump=("wave", 60, 0.04)))
        one.rotation_euler = (0.16, 0.05, 0.42)
    rim = []
    for i in range(160):
        a = i / 160 * math.tau; c, s = math.cos(a), math.sin(a); k = 0.5 / max(abs(c), abs(s)); u, v = c * k, s * k
        pull = 1 - 0.09 * ((2 * u) ** 2 * (1 - (2 * v) ** 2) + (2 * v) ** 2 * (1 - (2 * u) ** 2))
        rim.append((u * 1.95 * pull, v * 1.35 * pull, 0))
    edge = tube(rim + rim[:3], 0.024); edge.data.materials.append(surface("piping", SKY, 0.6, sheen=0.4)); edge.rotation_euler = (0.16, 0.05, 0.42)

def drop():
    studio(2.3, (0, -6, 0), (0, 0, 0))
    bead = ball((0, 0, 0), 0.86, (1, 0.5, 1.12), 64)
    paint(bead, surface("drop", (0.8, 0.93, 1), 0.01, glass=1.0))

def mud():
    """A dab of it: thick, wet, smeared to one side, with a few drops beside it. (Thrown out all round, it was a spider at its size on a pet.)"""
    studio(2.3, (0, -6, 0), (0, 0, 0))
    random.seed(4)
    data = bpy.data.metaballs.new("dab")
    data.resolution = data.render_resolution = 0.025
    one = bpy.data.objects.new("dab", data)
    bpy.context.collection.objects.link(one)
    def blob(x, z, r):
        e = data.elements.new(); e.co = (x, 0, z); e.radius = r
    for _ in range(22):
        a, far = random.uniform(0, math.tau), random.random() ** 0.6
        blob(0.46 * far * math.cos(a) - 0.06, 0.34 * far * math.sin(a), random.uniform(0.26, 0.42))
    for k in range(5): blob(0.34 + 0.13 * k, 0.1 + 0.05 * k, 0.3 - 0.035 * k)
    for x, z, r in ((-0.86, 0.3, 0.2), (-0.72, -0.5, 0.15), (0.62, -0.5, 0.22), (0.9, -0.28, 0.13), (0.3, 0.72, 0.16)): blob(x, z, r)
    one.scale = (1, 0.34, 1)
    one.data.materials.append(surface("mud", (0.135, 0.078, 0.042), 0.2, coat=0.9, bump=("noise", 7, 0.45), vary=0.4))

def knot():
    """Hairs wound into each other every way, and their loose ends."""
    studio(2.3, (0, -6, 0.6), (0, 0, 0))
    hairs = [surface(f"hair{i}", c, 0.55, sheen=0.5) for i, c in enumerate(((0.5, 0.55, 0.6), (0.26, 0.29, 0.34), (0.74, 0.78, 0.82)))]
    random.seed(5)
    for k in range(120):
        x, z = random.gauss(0, 0.16), random.gauss(0, 0.13)
        way, bend, out = random.uniform(0, math.tau), random.uniform(-0.9, 0.9), random.random() < 0.3
        points = []
        for i in range(15):
            points.append((x, random.uniform(-0.12, 0.12), z))
            bend += random.uniform(-0.55, 0.55)
            way += bend * 0.6
            # Drawn back to the middle, but for the last of a loose one.
            if not (out and i > 7): way += 0.5 * math.sin(math.atan2(-z, -x * 0.7) - way) * min(1.6, 3.2 * math.hypot(x * 0.7, z))
            x += 0.105 * math.cos(way); z += 0.105 * math.sin(way) * 0.8
        t = tube(points, random.uniform(0.004, 0.009)); t.data.materials.append(random.choice(hairs))

MADE = dict(towel=towel, blanket=blanket, comb=comb, sponge=sponge, glass=glass, lantern=lantern, fan=fan, ball=ball_, pillow=pillow, drop=drop, mud=mud, knot=knot)
out, names = arguments()
for name in names or MADE:
    MADE[name]()
    save(os.path.join(out, name + ".png"))
