"""Original Su-57 two-seat model for Jet Duel, built procedurally in Blender.
Blender axes: nose toward -Y, +Z up, span along X  (exports as glTF +Z forward, +Y up).
Game planform coords (x, z) map to Blender (x, -z)."""
import bpy, bmesh, math, random, sys, os
from mathutils import Vector

OUT = sys.argv[-1]
L = 20.1
def Y(s): return s - L / 2          # s = metres from nose tip

bpy.ops.wm.read_factory_settings(use_empty=True)

# ---------------------------------------------------------------- textures
def make_camo(path, size=1024):
    from PIL import Image, ImageDraw, ImageFilter
    rnd = random.Random(57)
    base = (106, 122, 140)           # deep grey-blue
    tones = [(70, 86, 106), (86, 104, 124), (128, 142, 156), (58, 72, 92)]
    img = Image.new("RGB", (size, size), base)
    d = ImageDraw.Draw(img)
    for _ in range(170):             # angular splinter shapes
        cx, cy = rnd.uniform(0, size), rnd.uniform(0, size)
        r = rnd.uniform(25, 120)
        n = rnd.randint(3, 5)
        a0 = rnd.uniform(0, math.pi)
        pts = []
        for k in range(n):
            a = a0 + k * 2 * math.pi / n + rnd.uniform(-.4, .4)
            rr = r * rnd.uniform(.5, 1.3)
            pts.append((cx + rr * math.cos(a), cy + rr * math.sin(a) * rnd.uniform(.4, 1)))
        d.polygon(pts, fill=rnd.choice(tones))
    # faint panel lines
    line = (52, 62, 76)
    for _ in range(40):
        if rnd.random() < .5:
            x = rnd.uniform(0, size); d.line([(x, rnd.uniform(0, size)), (x, rnd.uniform(0, size))], fill=line, width=1)
        else:
            y = rnd.uniform(0, size); d.line([(rnd.uniform(0, size), y), (rnd.uniform(0, size), y)], fill=line, width=1)
    img = img.filter(ImageFilter.GaussianBlur(.6))
    img.save(path)

tex_path = os.path.join(os.path.dirname(OUT) or ".", "su57d_camo.png")
make_camo(tex_path)

def mat_principled(name, color, rough=.5, metal=0., alpha=1., img=None):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if img:
        t = m.node_tree.nodes.new("ShaderNodeTexImage")
        t.image = bpy.data.images.load(img)
        m.node_tree.links.new(t.outputs["Color"], b.inputs["Base Color"])
    if alpha < 1:
        b.inputs["Alpha"].default_value = alpha
        try: m.surface_render_method = "BLENDED"
        except Exception: m.blend_method = "BLEND"
    return m

M_CAMO  = mat_principled("Su57D_Camo", (.4, .45, .5), rough=.58, metal=.15, img=tex_path)
M_DARK  = mat_principled("Su57D_Dark", (.012, .014, .016), rough=.8)
M_METAL = mat_principled("Su57D_Nozzle", (.22, .2, .18), rough=.35, metal=.9)
M_GLASS = mat_principled("Su57D_Canopy", (.75, .58, .25), rough=.05, metal=.6, alpha=.45)
M_FRAME = mat_principled("Su57D_Frame", (.08, .09, .1), rough=.6, metal=.3)

# ---------------------------------------------------------------- helpers
def superellipse(cx, cz, hw, ht, hb, n=2.5, N=32):
    pts = []
    for i in range(N):
        t = 2 * math.pi * i / N
        c, s = math.cos(t), math.sin(t)
        x = cx + hw * math.copysign(abs(c) ** (2 / n), c)
        h = ht if s > 0 else hb
        z = cz + h * math.copysign(abs(s) ** (2 / n), s)
        pts.append((x, z))
    return pts

def loft(name, sections, mats, cap_mat=(0, 0), uv_top=True):
    """sections: list of (y, [(x,z)...]) all with equal point count, closed loops."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    rings = [[bm.verts.new((x, y, z)) for (x, z) in pts] for y, pts in sections]
    N = len(rings[0])
    for a, b in zip(rings, rings[1:]):
        for i in range(N):
            j = (i + 1) % N
            f = bm.faces.new((a[i], a[j], b[j], b[i]))
            f.material_index = 0
    for ring, mi, rev in ((rings[0], cap_mat[0], True), (rings[-1], cap_mat[1], False)):
        c = sum((v.co for v in ring), Vector()) / N
        cv = bm.verts.new(c)
        for i in range(N):
            j = (i + 1) % N
            f = bm.faces.new((ring[j], ring[i], cv) if rev else (ring[i], ring[j], cv))
            f.material_index = mi
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bm.normal_update()
    # make normals point outward
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    uv = bm.loops.layers.uv.new("UVMap")
    for f in bm.faces:
        for l in f.loops:
            co = l.vert.co
            l[uv].uv = ((co.x + 7.5) / 15.0, (co.y + 10.5) / 21.0) if uv_top else (co.y / 21.0, co.z / 21.0)
    bm.to_mesh(me); bm.free()
    for m in mats: me.materials.append(m)
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    return ob

def interp_stations(table, s):
    for (s0, v0), (s1, v1) in zip(table, table[1:]):
        if s0 <= s <= s1:
            t = (s - s0) / (s1 - s0)
            t = t * t * (3 - 2 * t)
            return [a + (b - a) * t for a, b in zip(v0, v1)]
    return table[-1][1]

def dense(table, step=.25, extra=()):
    ss = sorted(set([round(x * step, 4) for x in range(int(table[0][0] / step), int(table[-1][0] / step) + 1)]
                    + [t[0] for t in table] + list(extra)))
    return [s for s in ss if table[0][0] <= s <= table[-1][0]]

# ---------------------------------------------------------------- fuselage (blended pancake body)
#            s     hw    ht    hb    cz     n
FUS = [(0.00, (.03, .03, .03, -.02, 2.0)),
       (0.50, (.22, .20, .18, -.02, 2.0)),
       (1.40, (.42, .36, .32, .02, 2.2)),
       (2.60, (.60, .50, .44, .06, 2.6)),   # chined nose
       (3.80, (.70, .56, .50, .10, 2.8)),
       (5.20, (.82, .60, .55, .10, 2.8)),
       (6.60, (1.05, .60, .55, .08, 3.0)),
       (7.80, (1.45, .56, .50, .05, 3.4)),
       (9.20, (1.90, .52, .46, .02, 4.0)),
       (11.0, (2.10, .50, .42, .00, 4.4)),
       (13.5, (2.10, .47, .40, .00, 4.4)),
       (15.5, (1.90, .44, .38, .00, 4.0)),
       (17.2, (1.40, .38, .34, .00, 3.4)),
       (18.6, (.85, .30, .28, .00, 2.8)),
       (19.6, (.42, .22, .20, .00, 2.4)),
       (20.1, (.14, .10, .10, .00, 2.0))]
secs = []
for s in dense(FUS, .3):
    hw, ht, hb, cz, n = interp_stations(FUS, s)
    secs.append((Y(s), superellipse(0, cz, hw, ht, hb, n, 40)))
fus = loft("Fuselage", secs, [M_CAMO])

# ---------------------------------------------------------------- engine nacelles + intakes
NAC = [(6.6, (.50, .40, .50, -.52, 5.0)),
       (8.0, (.56, .44, .52, -.52, 5.0)),
       (12.0, (.56, .44, .52, -.46, 4.2)),
       (16.0, (.53, .44, .46, -.34, 3.2)),
       (18.6, (.49, .44, .44, -.25, 2.2))]
GAP = 1.2
for side in (1, -1):
    secs = []
    for s in dense(NAC, .4):
        hw, ht, hb, cz, n = interp_stations(NAC, s)
        secs.append((Y(s), superellipse(side * GAP, cz, hw, ht, hb, n, 28)))
    loft(f"Nacelle_{'R' if side > 0 else 'L'}", secs, [M_CAMO, M_DARK], cap_mat=(1, 1))
    # intake lip (raked) – thin dark frame sitting just ahead of nacelle face
    lip = []
    for k, s in enumerate((6.45, 6.62)):
        sc = 1.04 if k == 0 else 1.0
        lip.append((Y(s), superellipse(side * GAP, -.52, .50 * sc, .40 * sc, .50 * sc, 5.0, 28)))
    loft(f"IntakeLip_{side}", lip, [M_FRAME, M_DARK], cap_mat=(1, 1))
    # nozzle
    noz = []
    for s, r in ((18.45, .50), (18.9, .49), (19.75, .43)):
        noz.append((Y(s), superellipse(side * GAP, -.25, r, r, r, 2.0, 28)))
    loft(f"Nozzle_{side}", noz, [M_METAL, M_DARK], cap_mat=(1, 1))
    inner = [(Y(s), superellipse(side * GAP, -.25, r, r, r, 2.0, 20)) for s, r in ((19.3, .38), (19.78, .38))]
    loft(f"NozzleInner_{side}", inner, [M_DARK], cap_mat=(0, 0))

# ---------------------------------------------------------------- lifting surfaces
def poly_span(poly, x):
    zs = []
    n = len(poly)
    for i in range(n):
        (x0, z0), (x1, z1) = poly[i], poly[(i + 1) % n]
        if (x0 - x) * (x1 - x) <= 0 and x0 != x1:
            t = (x - x0) / (x1 - x0)
            zs.append(z0 + t * (z1 - z0))
    return (min(zs), max(zs)) if zs else None

def airfoil(chord_le, chord_te, thick, x, zc, M=14):
    """returns loop of (x, y, z) in Blender coords; chord along game z (le > te)."""
    top, bot = [], []
    for i in range(M):
        u = (1 - math.cos(math.pi * i / (M - 1))) / 2          # 0 at LE, 1 at TE
        gz = chord_le + (chord_te - chord_le) * u
        h = thick * (chord_le - chord_te) * 2.0 * math.sqrt(max(u, 0)) * (1 - u) * .77
        top.append((x, -gz, zc + h))
        bot.append((x, -gz, zc - h * .8))
    return top + bot[::-1][1:-1]

def surface(name, poly, x0, x1, zc, thick_root, thick_tip, stations=14, sign=1, dihedral=0.):
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    rings = []
    for k in range(stations):
        x = x0 + (x1 - x0) * k / (stations - 1)
        sp = poly_span(poly, min(max(x, x0 + 1e-3), x1 - 1e-3))
        if not sp: continue
        te, le = sp
        th = thick_root + (thick_tip - thick_root) * k / (stations - 1)
        loop = airfoil(le, te, th, x, zc + (x - x0) * math.tan(dihedral))
        rings.append([bm.verts.new((sign * p[0], p[1], p[2])) for p in loop])
    N = len(rings[0])
    for a, b in zip(rings, rings[1:]):
        for i in range(N):
            j = (i + 1) % N
            bm.faces.new((a[i], a[j], b[j], b[i]))
    for ring in (rings[0], rings[-1]):
        c = bm.verts.new(sum((v.co for v in ring), Vector()) / N)
        for i in range(N):
            bm.faces.new((ring[i], ring[(i + 1) % N], c))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    uv = bm.loops.layers.uv.new("UVMap")
    for f in bm.faces:
        for l in f.loops:
            co = l.vert.co; l[uv].uv = ((co.x + 7.5) / 15.0, (co.y + 10.5) / 21.0)
    bm.to_mesh(me); bm.free(); me.materials.append(M_CAMO)
    ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob)
    return ob

WING = [(.9, 4.8), (2.6, 1.6), (2.9, .1), (7.05, -4.4), (7.05, -5.6), (3.2, -4.8), (3, -6.4)]
STAB = [(1.4, -5.6), (2, -5.9), (5.1, -8.3), (4.9, -9.8), (2, -8.9), (1.4, -8.9)]
for sg in (1, -1):
    surface(f"Wing_{sg}", WING, 1.0, 7.05, .02, .055, .03, 22, sg, dihedral=-.03)
    surface(f"Stab_{sg}", STAB, 1.45, 5.05, -.18, .05, .035, 10, sg)

# vertical fins: all-moving, canted outward
def fin(sign):
    root_le, root_te, h = -4.5, -7.6, 2.6
    tip_le, tip_te = -6.75, -7.85
    me = bpy.data.meshes.new("Fin"); bm = bmesh.new(); rings = []
    for k in range(6):
        t = k / 5
        le = root_le + (tip_le - root_le) * t
        te = root_te + (tip_te - root_te) * t
        loop = airfoil(le, te, .045 - .012 * t, 0, 0, 12)
        # loop: (x=0, y, z) -> put thickness into x, height into z
        ring = [bm.verts.new((p[2], p[1], h * t)) for p in loop]
        rings.append(ring)
    N = len(rings[0])
    for a, b in zip(rings, rings[1:]):
        for i in range(N):
            j = (i + 1) % N; bm.faces.new((a[i], a[j], b[j], b[i]))
    for ring in (rings[0], rings[-1]):
        c = bm.verts.new(sum((v.co for v in ring), Vector()) / N)
        for i in range(N): bm.faces.new((ring[i], ring[(i + 1) % N], c))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0),
                     matrix=__import__("mathutils").Matrix.Rotation(-sign * .45, 3, "Y"))
    bmesh.ops.translate(bm, verts=bm.verts, vec=(sign * 1.7, 0, .32))
    uv = bm.loops.layers.uv.new("UVMap")
    for f in bm.faces:
        for l in f.loops:
            co = l.vert.co; l[uv].uv = ((co.y + 10.5) / 21.0, (co.z + 1) / 5.0)
    bm.to_mesh(me); bm.free(); me.materials.append(M_CAMO)
    ob = bpy.data.objects.new(f"Fin_{sign}", me); bpy.context.collection.objects.link(ob)
for sg in (1, -1): fin(sg)

# ---------------------------------------------------------------- two-seat canopy
CAN = [(2.95, (.20, .02)), (3.5, (.38, .36)), (4.4, (.46, .56)), (5.4, (.48, .60)),
       (6.4, (.46, .57)), (7.0, (.40, .42)), (7.5, (.24, .06))]
def canopy_secs(scale=1.0, s_list=None):
    out = []
    for s in (s_list or dense(CAN, .15)):
        hw, ht = interp_stations(CAN, s)
        top = interp_stations(FUS, s)[3] + interp_stations(FUS, s)[1] - .12
        out.append((Y(s), superellipse(0, top, hw * scale, ht * scale, .05, 2.3, 32)))
    return out
loft("Canopy", canopy_secs(), [M_GLASS])
loft("CanopyFrame", canopy_secs(1.03, [4.98, 5.08]), [M_FRAME])
loft("CanopyBow", canopy_secs(1.03, [3.0, 3.09]), [M_FRAME])
# seats / headrests (visible through the tinted glass)
for s in (4.6, 6.2):
    top = interp_stations(FUS, s)[3] + interp_stations(FUS, s)[1]
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, Y(s), top + .12))
    o = bpy.context.active_object; o.scale = (.34, .14, .3); o.name = f"Seat_{s}"
    o.data.materials.append(M_DARK)
    bpy.ops.object.transform_apply(scale=True)

# IRST ball ahead of windscreen, nose probe
top = interp_stations(FUS, 2.55)[3] + interp_stations(FUS, 2.55)[1]
bpy.ops.mesh.primitive_uv_sphere_add(radius=.12, location=(.0, Y(2.55), top - .02), segments=16, ring_count=8)
o = bpy.context.active_object; o.name = "IRST"; o.data.materials.append(M_GLASS)
bpy.ops.mesh.primitive_cylinder_add(radius=.025, depth=.9, location=(0, Y(-.4), -.02), rotation=(math.pi / 2, 0, 0), vertices=10)
o = bpy.context.active_object; o.name = "Probe"; o.data.materials.append(M_FRAME)

# ---------------------------------------------------------------- shading + export
for o in bpy.context.scene.objects:
    if o.type != "MESH": continue
    for p in o.data.polygons: p.use_smooth = True
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
try:
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(38))
except Exception as e:
    print("smooth by angle failed", e)

tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.context.scene.objects if o.type == "MESH")
print("TRIS", tris)
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_yup=True, export_apply=True,
                          export_image_format="JPEG", export_jpeg_quality=88)
bpy.ops.wm.save_as_mainfile(filepath=OUT.replace(".glb", ".blend"))
print("DONE", OUT)
