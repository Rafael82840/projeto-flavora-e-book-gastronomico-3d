"""Mesa posta com vários pratos, para a capa da página de vendas (Blender Cycles).
Uso: python mesa.py <pasta glb> <saída.png> <largura> <altura> <amostras> <larga|alta>"""
import bpy, json, math, os, sys, re, time
from mathutils import Vector
src, out, W, H, samples, kind = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]), int(sys.argv[5]), sys.argv[6]
code = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fotografar.py')).read()
exec(code[code.index('def lin(h)'):code.index('for id_ in ids:')])
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; t = time.time()
# id, x, y, giro, escala
L = {'larga': [('espaguete-ao-pomodoro', .75, -.15, 20, 1.2), ('salada-grega', 3.05, .8, -30, 1.05), ('crepes-com-morangos', 2.8, -1.75, 40, 1.02), ('guacamole', 1.0, 2.2, 0, .92),
               ('acai-com-frutas', 5.0, -.75, 15, .95), ('tacos-de-feijao', 4.75, 2.5, -20, 1.05), ('onigiri', .35, -2.5, 25, .92), ('salada-caprese', 2.85, 3.15, 10, .9), ('sunomono', 4.8, -2.95, 0, .85)],
     'alta': [('espaguete-ao-pomodoro', 0, -.15, 20, 1.18), ('salada-grega', 2.3, .75, -30, 1.02), ('crepes-com-morangos', 1.7, -1.85, 40, 1.0), ('guacamole', -.55, 2.1, 0, .9),
              ('acai-com-frutas', -2.2, .85, 15, .92), ('onigiri', -1.75, -1.6, 25, .92), ('tacos-de-feijao', 1.6, 2.75, -20, 1.0), ('creme-de-chocolate', 0, -2.75, 0, .8)]}[kind]
for id_, x, y, rot, sca in L:
    before = set(sc.objects); bpy.ops.import_scene.gltf(filepath=f'{src}/{id_}.glb'); new = [o for o in sc.objects if o not in before]; ms = [o for o in new if o.type == 'MESH']
    bpy.context.view_layer.update()
    lo = Vector((9, 9, 9)); hi = -lo
    for o in ms:
        for c in o.bound_box:
            w = o.matrix_world @ Vector(c)
            for k in range(3): lo[k] = min(lo[k], w[k]); hi[k] = max(hi[k], w[k])
    root = bpy.data.objects.new(id_, None); sc.collection.objects.link(root)
    f = sca * 2 / max(hi.x - lo.x, hi.y - lo.y)
    for o in new:
        if o.parent is None: o.parent = root
    root.scale = (f, f, f); r = math.radians(rot); root.rotation_euler = (0, 0, r)
    cx, cy_ = (lo.x + hi.x) / 2 * f, (lo.y + hi.y) / 2 * f
    root.location = (x - (cx * math.cos(r) - cy_ * math.sin(r)), y - (cx * math.sin(r) + cy_ * math.cos(r)), -lo.z * f)
    for o in ms: vertex_color(o)
for m in list(bpy.data.materials):
    try: material(m)
    except Exception as e: print('material', m.name, e)
bpy.ops.mesh.primitive_plane_add(size=80); fl = bpy.context.object
m = bpy.data.materials.new('mesa'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = lin('#9c1733'); b.inputs['Roughness'].default_value = .6; b.inputs['Specular IOR Level'].default_value = .25; fl.data.materials.append(m)
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = lin('#fff2e2'); bg.inputs[1].default_value = .38
T = (1.6, 0, 0) if kind == 'larga' else (0, 0, 0)
area((T[0] - 6.5, 5.5, 6.2), T, (3.2, 3.2), 1500, lin('#fff0dc')); area((T[0] + 7, 4, 4.5), T, (2, 4), 330, lin('#ffc9a0')); area((T[0] + 1, -8, 6), T, (6, 3), 260, lin('#ffffff'))
cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co; cam.lens = 60
el = math.radians(62); aim = Vector((.35, .1, .1)) if kind == 'larga' else Vector((0, 0, .1)); span = 9.6 if kind == 'larga' else 5.4
if kind == 'alta' and H > 1.5 * W: aim, span = Vector((0, 1.55, .1)), 5.7   # vídeo vertical: pratos embaixo, texto em cima
cam.sensor_fit = 'HORIZONTAL'; dist = span / 2 / math.tan(cam.angle / 2); d = Vector((0, -math.cos(el), math.sin(el))); co.location = aim + d * dist; co.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
sc.render.engine = 'CYCLES'; cy = sc.cycles; cy.device = 'CPU'; cy.samples = samples; cy.use_adaptive_sampling = True; cy.adaptive_threshold = .04; cy.use_denoising = True; cy.denoiser = 'OPENIMAGEDENOISE'; cy.max_bounces = 8; cy.transparent_max_bounces = 24
sc.render.resolution_x, sc.render.resolution_y = W, H; sc.render.resolution_percentage = 100
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Punchy'; sc.view_settings.exposure = .75
sc.render.image_settings.file_format = 'PNG'; sc.render.filepath = out; sc.render.threads_mode = 'FIXED'; sc.render.threads = int(os.environ.get('FIOS', 2))
bpy.ops.render.render(write_still=True); print(f'MESA {kind} {time.time() - t:.0f}s', flush=True)
