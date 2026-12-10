"""Turn a downloaded cockpit model into a phone-friendly cockpit-view asset for Jet Duel.
Output glTF frame: pilot eye at origin, looking down glTF -Z (Blender +Y), up +Y (Blender +Z), metres."""
import bpy, sys, math, json, os
from mathutils import Vector, Matrix
a = json.loads(sys.argv[sys.argv.index('--') + 1])
src, out = a['src'], a['out']
if src.endswith('.blend'): bpy.ops.wm.open_mainfile(filepath=src)
else:
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src)
eye = Vector(a['eye']); unit = a['unit']; rotz = math.radians(a['rotz']); pitch = math.radians(a.get('pitch', 6))
keepR = a.get('keep_m', 5.0) / unit
drop = a.get('drop_mats', [])
# 1) remove parts far from the cockpit and unwanted parts
for o in list(bpy.context.scene.objects):
    if o.type != 'MESH': continue
    mats = [m.name.lower() for m in o.data.materials if m]
    bb = [o.matrix_world @ Vector(c) for c in o.bound_box]
    mn = Vector([min(p[i] for p in bb) for i in range(3)]); mx = Vector([max(p[i] for p in bb) for i in range(3)])
    closest = Vector([min(max(eye[i], mn[i]), mx[i]) for i in range(3)])
    if (closest - eye).length > keepR or any(d in m for m in mats for d in drop):
        bpy.data.objects.remove(o, do_unlink=True)
meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
# 2) decimate: big (scan) meshes share the scan budget; others capped
scan = [o for o in meshes if len(o.data.polygons) >= a.get('scan_min', 40000)]
scan_names = set(o.name for o in scan)
scan_tris = sum(len(o.data.polygons) for o in scan)
for o in meshes:
    n = len(o.data.polygons)
    if o in scan:
        if a.get('split'): continue
        r = min(1, a.get('scan_budget', 70000) / max(1, scan_tris))
    elif n > a.get('part_cap', 12000): r = a.get('part_cap', 12000) / n
    else: continue
    m = o.modifiers.new('dec', 'DECIMATE'); m.ratio = r; m.use_collapse_triangulate = True
bpy.context.view_layer.update()
for o in meshes:
    if o.modifiers:
        bpy.context.view_layer.objects.active = o
        for s in bpy.context.selected_objects: s.select_set(False)
        o.select_set(True); bpy.ops.object.modifier_apply(modifier='dec')
# 3) move eye to origin, nose to Blender +Y, tilt view down a few degrees, convert to metres
root = bpy.data.objects.new('cockpit_root', None); bpy.context.scene.collection.objects.link(root)
for o in bpy.context.scene.objects:
    if o.parent is None and o is not root: o.parent = root; o.matrix_parent_inverse = Matrix.Identity(4)
M = Matrix.Rotation(pitch, 4, 'X') @ Matrix.Scale(unit, 4) @ Matrix.Rotation(rotz, 4, 'Z') @ Matrix.Translation(-eye)
root.matrix_world = M
# 4) textures to <=1024 px
for img in bpy.data.images:
    if img.size[0] > 1024 or img.size[1] > 1024:
        k = 1024 / max(img.size); img.scale(max(1, int(img.size[0] * k)), max(1, int(img.size[1] * k)))
if a.get('upscale'):
    import numpy as np, cv2
    sr = cv2.dnn_superres.DnnSuperResImpl_create(); sr.readModel('/home/claude/work/sr/FSRCNN_x2.pb'); sr.setModel('fsrcnn', 2)
    for img in list(bpy.data.images):
        w, h = img.size
        if w < 512 or h < 512 or w > 1024: continue
        px = np.empty(w * h * 4, np.float32); img.pixels.foreach_get(px); px = px.reshape(h, w, 4)
        bgr = np.ascontiguousarray((np.clip(px[:, :, 2::-1], 0, 1) * 255).astype(np.uint8))
        # edge padding: spread island colours into the empty (black) atlas background so seams don't show cracks
        empty = (bgr.astype(np.int32).sum(2) < 18)
        if empty.mean() > .005:
            fill = bgr.astype(np.float32); m = (~empty).astype(np.float32)
            for sg in (2, 5, 12, 30):
                num = cv2.GaussianBlur(fill * m[:, :, None], (0, 0), sg); den = cv2.GaussianBlur(m, (0, 0), sg)[:, :, None]
                est = num / np.maximum(den, 1e-4); hole = (m < .5) & (den[:, :, 0] > .02)
                fill[hole] = est[hole]; m = np.maximum(m, hole.astype(np.float32))
            bgr = np.clip(fill, 0, 255).astype(np.uint8)
        up = sr.upsample(bgr)
        blur = cv2.GaussianBlur(up, (0, 0), 1.2); up = cv2.addWeighted(up, 1.35, blur, -.35, 0)   # gentle unsharp
        al = cv2.resize(px[:, :, 3], (w * 2, h * 2), interpolation=cv2.INTER_CUBIC)
        newpx = np.dstack([up[:, :, ::-1].astype(np.float32) / 255, np.clip(al, 0, 1)])
        img.scale(w * 2, h * 2); img.pixels.foreach_set(newpx.ravel()); img.update()
        print('UPSCALED', img.name[:30], w, '->', w * 2)
tris = 0
for o in bpy.context.scene.objects:
    if o.type == 'MESH':
        tris += sum(len(p.vertices) - 2 for p in o.data.polygons)
print('TRIS', tris, 'MESHES', len([o for o in bpy.context.scene.objects if o.type == 'MESH']))
def exp(path, objs):
    for s in bpy.context.scene.objects: s.select_set(False)
    for x in objs: x.select_set(True)
    root.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_yup=True, export_apply=True, use_selection=True,
                              export_image_format='JPEG', export_jpeg_quality=90, export_cameras=False, export_lights=False)
allm=[x for x in bpy.context.scene.objects if x.type=='MESH']
if a.get('split'):
    sc_=[x for x in allm if x.name in scan_names]; pt=[x for x in allm if x.name not in scan_names]
    exp(out.replace('.glb','_scan.glb'), sc_); exp(out.replace('.glb','_parts.glb'), pt)
    print('SPLIT scan', len(sc_), 'parts', len(pt))
else:
    exp(out, allm)
bpy.ops.wm.save_as_mainfile(filepath=out.replace('.glb', '.blend'))

