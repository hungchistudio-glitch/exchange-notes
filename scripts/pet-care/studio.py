"""What the Blender scripts here share: a clean file, Cycles on the CPU (Eevee
fails silently on the Mac these are made on), surfaces, and a picture saved.

    /Applications/Blender.app/Contents/MacOS/Blender -b -P scripts/pet-care/tools.py -- <out folder> [names]
    /Applications/Blender.app/Contents/MacOS/Blender -b -P scripts/pet-care/postcards.py -- <out folder> [names]

Then scripts/pet-care/to-webp.mjs puts them in public/."""
import bpy, math, random, sys
from mathutils import Vector

NAVY, ICE, SKY, WHITE = (0.012, 0.045, 0.16), (0.55, 0.78, 0.92), (0.16, 0.42, 0.78), (0.86, 0.9, 0.94)

def arguments():
    given = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    return given[0], given[1:]

def fresh(width, height, samples, transparent, exposure=0.0, look="AgX - Medium High Contrast"):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.03
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 8
    scene.cycles.caustics_reflective = scene.cycles.caustics_refractive = False
    scene.render.resolution_x, scene.render.resolution_y = width, height
    scene.render.film_transparent = transparent
    # Glass and water let what is behind the picture through.
    scene.cycles.film_transparent_glass, scene.cycles.film_transparent_roughness = transparent, 0.1
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA" if transparent else "RGB"
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = look
    scene.view_settings.exposure = exposure
    random.seed(7)
    return scene

def camera(at, to, lens=50, scale=None):
    data = bpy.data.cameras.new("camera")
    data.lens = lens
    if scale: data.type, data.ortho_scale = "ORTHO", scale
    one = bpy.data.objects.new("camera", data)
    bpy.context.collection.objects.link(one)
    one.location = at
    one.rotation_euler = (Vector(to) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.camera = one
    return one

def light(kind, at, to, power, size=1.0, color=(1, 1, 1)):
    data = bpy.data.lights.new("light", kind)
    data.energy, data.color = power, color
    if kind == "AREA": data.size = size
    elif kind in ("POINT", "SPOT"): data.shadow_soft_size = size
    elif kind == "SUN": data.angle = size
    one = bpy.data.objects.new("light", data)
    bpy.context.collection.objects.link(one)
    one.location = at
    one.rotation_euler = (Vector(to) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
    return one

def surface(name, color, rough=0.5, metal=0.0, glow=0.0, glass=0.0, sheen=0.0, coat=0.0, bump=None, vary=0.0, vary_scale=6.0, alpha=1.0, sub=0.0, glow_color=None):
    """bump: (kind, scale, strength). vary: how much the colour wanders, 0..1."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nodes, links = m.node_tree.nodes, m.node_tree.links
    b = nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    b.inputs["Transmission Weight"].default_value = glass
    b.inputs["Sheen Weight"].default_value = sheen
    b.inputs["Coat Weight"].default_value = coat
    b.inputs["Alpha"].default_value = alpha
    if sub:
        b.inputs["Subsurface Weight"].default_value = sub
        b.inputs["Subsurface Radius"].default_value = (0.1, 0.1, 0.1)
    if glow:
        b.inputs["Emission Color"].default_value = (*(glow_color or color), 1)
        b.inputs["Emission Strength"].default_value = glow
    if bump or vary:
        where = nodes.new("ShaderNodeTexCoord")
    if vary:
        noise, ramp = nodes.new("ShaderNodeTexNoise"), nodes.new("ShaderNodeMix")
        noise.inputs["Scale"].default_value = vary_scale
        noise.inputs["Detail"].default_value = 6
        ramp.data_type = "RGBA"
        ramp.inputs["A"].default_value = (*[c * (1 - vary) for c in color], 1)
        ramp.inputs["B"].default_value = (*[min(1, c * (1 + vary)) for c in color], 1)
        links.new(where.outputs["Object"], noise.inputs["Vector"])
        links.new(noise.outputs["Fac"], ramp.inputs["Factor"])
        links.new(ramp.outputs["Result"], b.inputs["Base Color"])
    if bump:
        kind, scale, strength = bump
        texture = nodes.new({"noise": "ShaderNodeTexNoise", "voronoi": "ShaderNodeTexVoronoi", "wave": "ShaderNodeTexWave"}[kind])
        texture.inputs["Scale"].default_value = scale
        if kind == "noise": texture.inputs["Detail"].default_value = 8
        up = nodes.new("ShaderNodeBump")
        up.inputs["Strength"].default_value = strength
        up.inputs["Distance"].default_value = 0.05
        links.new(where.outputs["Object"], texture.inputs["Vector"])
        links.new(texture.outputs["Distance" if kind == "voronoi" else "Fac"], up.inputs["Height"])
        links.new(up.outputs["Normal"], b.inputs["Normal"])
    return m

def paint(one, *materials):
    for m in materials: one.data.materials.append(m)
    return one

def smooth(one, levels=0):
    for face in one.data.polygons: face.use_smooth = True
    if levels:
        mod = one.modifiers.new("smooth", "SUBSURF")
        mod.levels = mod.render_levels = levels
    return one

def mesh(name, verts, faces):
    data = bpy.data.meshes.new(name)
    data.from_pydata(verts, [], faces)
    data.update()
    one = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(one)
    return one

def box(at, size, turn=(0, 0, 0), soft=0.0):
    a, b, c = (v / 2 for v in size)
    one = mesh("box", [(x * a, y * b, z * c) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)],
               [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)])
    one.location, one.rotation_euler = at, turn
    if soft:
        mod = one.modifiers.new("soft", "BEVEL")
        mod.width, mod.segments = soft, 4
        smooth(one)
    return one

def rod(a, b, r, r2=None, sides=24):
    """Straight from a to b, r thick at a and r2 at b, closed at both ends."""
    a, b = Vector(a), Vector(b)
    r2, half = r if r2 is None else r2, (b - a).length / 2
    # The first corner as Blender's own cone has it, so four sides can be a roof.
    turns = [(math.sin(i / sides * math.tau), math.cos(i / sides * math.tau)) for i in range(sides)]
    verts = [(r * x, r * y, -half) for x, y in turns] + [(r2 * x, r2 * y, half) for x, y in turns]
    faces = [(i, i + sides, (i + 1) % sides + sides, (i + 1) % sides) for i in range(sides)] + [tuple(range(sides)), tuple(reversed(range(sides, sides * 2)))]
    one = mesh("rod", verts, faces)
    one.location = (a + b) / 2
    one.rotation_euler = (b - a).to_track_quat("Z", "Y").to_euler()
    if sides > 6:
        smooth(one)
        for face in one.data.polygons[sides:]: face.use_smooth = False
    return one

def ball(at, r, squash=(1, 1, 1), sides=32):
    rings = max(4, sides // 2)
    verts = [(0, 0, r)] + [(r * math.sin(math.pi * j / rings) * math.cos(math.tau * i / sides), r * math.sin(math.pi * j / rings) * math.sin(math.tau * i / sides), r * math.cos(math.pi * j / rings)) for j in range(1, rings) for i in range(sides)] + [(0, 0, -r)]
    faces = [(0, 1 + i, 1 + (i + 1) % sides) for i in range(sides)]
    for j in range(rings - 2):
        for i in range(sides):
            k, n = 1 + j * sides, (i + 1) % sides
            faces.append((k + i, k + sides + i, k + sides + n, k + n))
    last, k = len(verts) - 1, 1 + (rings - 2) * sides
    faces += [(last, k + (i + 1) % sides, k + i) for i in range(sides)]
    one = smooth(mesh("ball", verts, faces))
    one.location, one.scale = at, squash
    return one

def lathe(outline, sides=64, at=(0, 0, 0)):
    """An outline of (radius, height), turned round the upright axis."""
    verts, faces = [], []
    for i in range(sides):
        a = i / sides * math.tau
        verts += [(r * math.cos(a), r * math.sin(a), z) for r, z in outline]
    n = len(outline)
    for i in range(sides):
        for j in range(n - 1):
            k = (i + 1) % sides
            faces.append((i * n + j, k * n + j, k * n + j + 1, i * n + j + 1))
    one = smooth(mesh("lathe", verts, faces))
    one.location = at
    return one

def pane(name, tint, least=0.04, most=0.75, rough=0.03):
    """Thin glass or still water as it looks from outside: what is behind shows through, and the lights more toward its edges."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nodes, links = m.node_tree.nodes, m.node_tree.links
    nodes.clear()
    out, mix = nodes.new("ShaderNodeOutputMaterial"), nodes.new("ShaderNodeMixShader")
    through, shine = nodes.new("ShaderNodeBsdfTransparent"), nodes.new("ShaderNodeBsdfGlossy")
    edge, reach = nodes.new("ShaderNodeLayerWeight"), nodes.new("ShaderNodeMapRange")
    through.inputs["Color"].default_value = (*tint, 1)
    shine.inputs["Color"].default_value, shine.inputs["Roughness"].default_value = (0.86, 0.94, 1, 1), rough
    edge.inputs["Blend"].default_value = 0.28
    reach.inputs["To Min"].default_value, reach.inputs["To Max"].default_value = least, most
    links.new(edge.outputs["Facing"], reach.inputs["Value"])
    links.new(reach.outputs["Result"], mix.inputs["Fac"])
    links.new(through.outputs[0], mix.inputs[1]); links.new(shine.outputs[0], mix.inputs[2])
    links.new(mix.outputs[0], out.inputs["Surface"])
    return m

def tube(points, r):
    curve = bpy.data.curves.new("tube", "CURVE")
    curve.dimensions, curve.bevel_depth, curve.bevel_resolution = "3D", r, 6
    line = curve.splines.new("NURBS")
    line.points.add(len(points) - 1)
    for p, at in zip(line.points, points): p.co = (*at, 1)
    line.use_endpoint_u, line.order_u = True, 4
    one = bpy.data.objects.new("tube", curve)
    bpy.context.collection.objects.link(one)
    return one

def sheet(wide, deep, n, height):
    """A cloth: n by n, its height from `height(u, v)`, which may answer a point instead."""
    verts = []
    for i in range(n + 1):
        for j in range(n + 1):
            u, v = i / n - 0.5, j / n - 0.5
            at = height(u, v)
            verts.append(at if isinstance(at, tuple) else (u * wide, v * deep, at))
    faces = [(i * (n + 1) + j, (i + 1) * (n + 1) + j, (i + 1) * (n + 1) + j + 1, i * (n + 1) + j + 1) for i in range(n) for j in range(n)]
    return smooth(mesh("sheet", verts, faces))

def pile(one, length, count, thick=0.004, material=1, curl=0.35):
    """Short hairs all over it: a terry towel, a plush blanket, moss."""
    one.modifiers.new("pile", "PARTICLE_SYSTEM")
    s = one.particle_systems[0].settings
    s.type, s.count, s.hair_length = "HAIR", count, length
    s.use_advanced_hair = True
    s.brownian_factor = length * curl
    s.child_type = "INTERPOLATED"
    s.rendered_child_count, s.child_percent = 12, 1
    s.child_length = 1
    s.roughness_2, s.roughness_endpoint = length * curl * 0.5, length * curl * 0.5
    s.root_radius, s.tip_radius, s.radius_scale = 1.0, 0.5, thick
    s.material = material
    return one

def save(path):
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print("made", path, flush=True)
