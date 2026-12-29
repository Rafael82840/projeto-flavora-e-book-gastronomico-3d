"""Cenas do vídeo de divulgação (Blender Cycles): as peças de cada prato caem e assentam no lugar.
Uso: python filme3d.py <pasta glb> <pasta saída> <cena> <primeiro> <último> <largura> <altura> <amostras> [passo] [pasta da tela]
Os quadros prontos são pulados, então dá para interromper e continuar."""
import bpy, json, math, os, random, sys, time
from mathutils import Matrix, Quaternion, Vector
src, out, shot, f0, f1, W, H, samples = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4]), int(sys.argv[5]), int(sys.argv[6]), int(sys.argv[7]), int(sys.argv[8])
step = int(sys.argv[9]) if len(sys.argv) > 9 else 1; tela = sys.argv[10] if len(sys.argv) > 10 else ''
code = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fotografar.py')).read()
exec(code[code.index('def lin(h)'):code.index('for id_ in ids:')])
FPS, G = 24, 11.0
# Por cena: prato, cor do fundo, quadros, camadas (peça: início, duração em s) e câmera (azimute, elevação, distância, altura do alvo) no início e no fim.
SHOTS = {
    'grega': dict(id='salada-grega', bg='#0e4f86', n=118, lay={'tomate-gomo': (-.42, 1.5), 'pepino-meia': (1.75, .8), 'pimentao-verde': (2.15, .7), 'cebola-roxa': (2.5, .8), 'azeitona': (2.95, .75), 'soft': (3.75, 0), 'gergelim': (3.95, .4)}, pop={'-': 3.95},
                  cam=[(0, -60, 19, 5.3, .42), (2.1, -74, 25, 5.7, .4), (5.2, -98, 40, 5.9, .2)]),
    'espaguete': dict(id='espaguete-ao-pomodoro', bg='#a8421a', n=48, lay={'tomate-cubo': (-.1, .75), 'manjericao': (.75, .35), 'parmesao': (.85, .7)}, cam=[(0, -112, 28, 4.6, .42), (2.2, -84, 38, 5.6, .22)]),
    'bruschetta': dict(id='bruschetta', bg='#6d7a2a', n=40, lay={'baked-bread': (-.5, .3), 'tomate-cubo': (-.05, .95), 'tomate-cereja': (.5, .4), 'manjericao': (.95, .3)}, pop={'-': 1.15}, cam=[(0, -58, 25, 4.7, .28), (1.8, -82, 38, 5.6, .15)]),
    'caprese': dict(id='salada-caprese', bg='#a4001c', n=36, lay={'*': (-.15, 1.0)}, pop={'-': 1.1}, cam=[(0, -114, 44, 5.2, .15), (1.65, -92, 60, 5.7, .08)]),
    'tacos': dict(id='tacos-de-feijao', bg='#d99a13', n=40, lay={'baked-tcorn': (-.6, .25), 'feijao-preto': (-.15, .6), 'tomate-cubo': (.25, .6), 'cebola-roxa-cubo': (.55, .4), 'abacate': (.8, .25), 'coentro': (.9, .25), 'limao-gomo': (.9, .2)}, cam=[(0, -58, 25, 4.9, .32), (1.65, -78, 36, 5.7, .18)]),
    'pico': dict(id='pico-de-gallo', bg='#0f6f7c', n=38, lay={'tomate-cubo': (-.45, 1.0), 'cebola-cubo': (-.05, .7), 'pimentao-verde-cubo': (.15, .6), 'erva-picada': (.45, .5), 'coentro': (1.0, .1), 'limao-gomo': (.9, .1)}, cam=[(0, -116, 27, 4.7, .38), (1.6, -94, 42, 5.5, .2)]),
    # Prato pronto e parado, para carrossel e post: só o quadro 1 (a guacamole usa o 0 na capa).
    'omelete': dict(id='omelete-francesa', bg='#0f6f7c', n=2, lay={}, cam=[(0, -96, 34, 5.7, .15), (1, -96, 34, 5.7, .15)]),
    'tapioca': dict(id='tapioca-com-queijo', bg='#6a2a78', n=2, lay={}, cam=[(0, -96, 36, 5.7, .15), (1, -96, 36, 5.7, .15)]),
    'guacamole': dict(id='guacamole', bg='#a4001c', n=2, lay={}, cam=[(0, -70, 26, 7.6, .3), (1 / 24, -96, 36, 8.6, .2)]),
    'quesadilla': dict(id='quesadilla', bg='#3f6b2a', n=2, lay={}, cam=[(0, -96, 36, 5.7, .15), (1, -96, 36, 5.7, .15)]),
    # Os mesmos pratos em movimento, para os vídeos de países, venda e pratos rápidos.
    'acai-v': dict(id='acai-com-frutas', bg='#5a2370', n=31, lay={'banana': (-.4, .5), 'morango-metade': (-.1, .5), 'granola': (.15, .6), 'hortela': (.85, .1)}, cam=[(0, -58, 26, 5.3, .5), (1.25, -80, 40, 6.2, .42)]),
    'tamagoyaki-v': dict(id='tamagoyaki', bg='#14506a', n=31, lay={'cebolinha': (-.2, .6), 'gergelim': (.2, .7)}, cam=[(0, -118, 25, 4.9, .45), (1.25, -96, 38, 5.8, .32)]),
    'guacamole-v': dict(id='guacamole', bg='#a4001c', n=31, lay={'abacate-cubo': (-.5, .7), 'tomate-cubo': (-.25, .7), 'cebola-roxa-cubo': (.05, .6), 'nacho': (.2, .6), 'coentro': (.7, .2), 'limao-gomo': (.85, .1)}, cam=[(0, -66, 25, 6.6, .6), (1.25, -90, 37, 8.0, .5)]),
    'omelete-v': dict(id='omelete-francesa', bg='#0f6f7c', n=31, lay={'tomate-cereja-metade': (-.2, .5), 'cebolinha-fina': (0, .8), 'salsinha': (.8, .2)}, cam=[(0, -62, 26, 4.9, .3), (1.25, -84, 38, 5.8, .2)]),
    'tapioca-v': dict(id='tapioca-com-queijo', bg='#6a2a78', n=31, lay={'coalho-dourado': (-.3, .7), 'queijo-ralado': (.2, .7)}, cam=[(0, -116, 26, 4.9, .36), (1.25, -96, 38, 5.9, .3)]),
    'quesadilla-v': dict(id='quesadilla', bg='#3f6b2a', n=31, lay={'jalapeno': (-.1, .5), 'coentro': (.45, .3), 'limao-gomo': (.8, .1)}, cam=[(0, -64, 26, 4.9, .36), (1.25, -86, 38, 5.9, .3)]),
    'celular': dict(lay={}, bg='#a4001c', n=80, cam=[(0, -114, 13, 7.6, 2.12), (1.3, -99, 9, 6.7, 2.24), (3.3, -88, 6, 6.3, 2.28)]),
}
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; random.seed(7)
ease = lambda x: x * x * (3 - 2 * x)

def load(id_, x=0, y=0, rot=0, size=2.0):
    before = set(sc.objects); bpy.ops.import_scene.gltf(filepath=f'{src}/{id_}.glb'); ms = [o for o in sc.objects if o not in before and o.type == 'MESH']; bpy.context.view_layer.update()
    P = [o.matrix_world @ Vector(c) for o in ms if o.name.split('.')[0] == 'louca' for c in o.bound_box] or [o.matrix_world @ Vector(c) for o in ms for c in o.bound_box]
    A = [o.matrix_world @ Vector(c) for o in ms for c in o.bound_box]
    lo = Vector([min(p[k] for p in P) for k in range(3)]); hi = Vector([max(p[k] for p in P) for k in range(3)]); f = size / max(hi.x - lo.x, hi.y - lo.y); z = min(p.z for p in A)
    N = Matrix.Translation((x, y, 0)) @ Matrix.Rotation(math.radians(rot), 4, 'Z') @ Matrix.Scale(f, 4) @ Matrix.Translation((-(lo.x + hi.x) / 2, -(lo.y + hi.y) / 2, -z))
    for o in ms:
        M = N @ o.matrix_world; o.parent = None; o.matrix_world = M; o.rotation_mode = 'QUATERNION'; vertex_color(o)
    return ms

def key(o, f): o.keyframe_insert('location', frame=f); o.keyframe_insert('rotation_quaternion', frame=f)

def drop(o, T, last):
    """Queda com aceleração, giro e um quique curto. T é o segundo em que a peça assenta."""
    p, q = o.location.copy(), o.rotation_quaternion.copy(); axis = Vector((random.uniform(-1, 1), random.uniform(-1, 1), random.uniform(-.4, .4))).normalized(); spin = random.uniform(1.6, 3.6) * random.choice((-1, 1)); drift = Vector((random.uniform(-.45, .45), random.uniform(-.45, .45), 0))
    for f in range(-2, last + 3):
        t = f / FPS - T
        if t < 0: h = min(7, .5 * G * t * t + .5 * -t); o.location = p + Vector((0, 0, h)) + drift * -t; o.rotation_quaternion = Quaternion(axis, spin * -t) @ q
        elif t < .7: b = math.exp(-9 * t); o.location = p + Vector((0, 0, .055 * b * abs(math.sin(17 * t)))); o.rotation_quaternion = Quaternion(axis, .11 * b * math.sin(15 * t)) @ q
        else: o.location = p; o.rotation_quaternion = q
        key(o, f)
        if t >= .7: break

def grow(o, T):
    """Azeite e molhos: surgem espalhando-se, sem cair em bloco."""
    s = o.scale.copy()
    for f, k in ((int(T * FPS), .001), (int((T + .45) * FPS), 1)): o.scale = s * k; o.keyframe_insert('scale', frame=f)

SOBE, LONGE = float(os.environ.get('SOBE', 0)), float(os.environ.get('LONGE', 1))   # carrossel: abre espaço para o texto em cima
def camera(keys, last, lens=62, fstop=.17, shift=.0):
    c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); sc.collection.objects.link(o); sc.camera = o; c.lens = lens; c.sensor_fit = 'HORIZONTAL'; c.sensor_width = 24; c.shift_y = shift; c.dof.use_dof = True; c.dof.aperture_fstop = fstop * (2.4 if SOBE else 1); o.rotation_mode = 'QUATERNION'
    for f in range(-2, last + 3):
        t = max(keys[0][0], min(keys[-1][0], f / FPS)); i = max(k for k in range(len(keys) - 1) if keys[k][0] <= t); a, b = keys[i], keys[i + 1]; u = (t - a[0]) / (b[0] - a[0]); u = ease(u) if len(keys) == 2 else u
        if len(keys) > 2:   # Catmull-Rom entre os pontos, para a câmera não parar no meio.
            P = [keys[max(0, i - 1)], a, b, keys[min(len(keys) - 1, i + 2)]]; v = [.5 * (2 * P[1][k] + (P[2][k] - P[0][k]) * u + (2 * P[0][k] - 5 * P[1][k] + 4 * P[2][k] - P[3][k]) * u * u + (3 * P[1][k] - P[0][k] - 3 * P[2][k] + P[3][k]) * u ** 3) for k in range(1, 5)]
        else: v = [a[k] + (b[k] - a[k]) * u for k in range(1, 5)]
        az, el, dist, z = math.radians(v[0]), math.radians(v[1]), v[2] * LONGE, v[3] + SOBE; d = Vector((math.cos(el) * math.cos(az), math.cos(el) * math.sin(az), math.sin(el))); o.location = Vector((0, 0, z)) + d * dist; o.rotation_quaternion = (-d).to_track_quat('-Z', 'Y'); key(o, f)
        c.dof.focus_distance = dist - .35; c.dof.keyframe_insert('focus_distance', frame=f)

def stage(color, world=.3):
    bpy.ops.mesh.primitive_plane_add(size=80); fl = bpy.context.object; m = bpy.data.materials.new('fundo'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = lin(color); b.inputs['Roughness'].default_value = .7; b.inputs['Specular IOR Level'].default_value = .15; fl.data.materials.append(m)
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes['Background']; c = lin(color); bg.inputs[0].default_value = [.45 * c[k] + .4 * (1, .93, .84)[k] for k in range(3)] + [1]; bg.inputs[1].default_value = world
    # A câmera vê o horizonte na cor do fundo; a luz continua clara.
    nt = w.node_tree; cam_ = nt.nodes.new('ShaderNodeBackground'); cam_.inputs[0].default_value = [c[k] * .12 for k in range(3)] + [1]; mx = nt.nodes.new('ShaderNodeMixShader'); lp = nt.nodes.new('ShaderNodeLightPath'); o = nt.nodes['World Output']
    nt.links.new(lp.outputs['Is Camera Ray'], mx.inputs[0]); nt.links.new(bg.outputs[0], mx.inputs[1]); nt.links.new(cam_.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], o.inputs['Surface'])

S = SHOTS[shot]; n = S['n']; stage(os.environ.get('FUNDO') or S['bg'])   # FUNDO troca a cor quando o texto do carrossel pede mais contraste
area((-3.6, 2.6, 3.8), (0, 0, .25), (2.2, 2.2), 420, lin('#ffeed6')); area((3.6, 2.4, 2.2), (0, 0, .3), (.8, 2.8), 190, lin('#ffd9b0')); area((1.5, -4.8, 3.4), (0, 0, .25), (3.5, 2), 46, lin('#ffffff'))
ms = load(S['id']) if 'id' in S else []; groups = {}
for o in ms: groups.setdefault(o.name.split('.')[0], []).append(o)
for g, os_ in groups.items():
    if g == 'louca' or g not in S['lay'] and '*' not in S['lay']:
        if g in S.get('pop', {}) or (not o.name and '-' in S.get('pop', {})): [grow(o, S['pop'][g]) for o in os_]
        continue
    T, d = S['lay'].get(g) or S['lay']['*']; os_.sort(key=lambda o: o.location.z)
    if '*' in S['lay']: continue
    for i, o in enumerate(os_): drop(o, T + .12 + d * (i + random.uniform(0, .5)) / max(1, len(os_)), n)
if '*' in S.get('lay', {}):
    T, d = S['lay']['*']; al = [o for g, os_ in groups.items() if g != 'louca' and not g.lower().startswith('mesh') for o in os_]; al.sort(key=lambda o: (o.name.startswith('manjericao'), math.atan2(o.location.y, o.location.x)))
    for i, o in enumerate(al): drop(o, T + d * i / len(al), n)
if ms: print('grupos', {g: len(v) for g, v in groups.items()}, flush=True)
for o in groups.get('Mesh', []) + [x for g, v in groups.items() if g.lower().startswith('mesh_') for x in v]:
    if '-' in S.get('pop', {}): grow(o, S['pop']['-'])
if shot == 'celular':
    # Aparelho genérico. A tela é um retângulo cujos cantos saem em tela.json; a montagem encaixa nele a gravação real do livro.
    bpy.ops.mesh.primitive_cube_add(size=1); ph = bpy.context.object; ph.scale = (1.5, .16, 3.06); bpy.ops.object.transform_apply(scale=True); PM = Matrix.Translation((0, 0, 1.53)) @ Matrix.Rotation(math.radians(-7), 4, 'X'); 
    me = ph.data; import bmesh; bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.bevel(bm, geom=[e for e in bm.edges if abs(e.verts[0].co.x - e.verts[1].co.x) < 1e-4 and abs(e.verts[0].co.z - e.verts[1].co.z) < 1e-4], offset=.21, segments=14, profile=.5, affect='EDGES'); bmesh.ops.bevel(bm, geom=[e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > 1.2], offset=.026, segments=4, profile=.5, affect='EDGES'); bm.to_mesh(me); bm.free(); [setattr(q, 'use_smooth', True) for q in me.polygons]
    ph.matrix_world = PM; mt = bpy.data.materials.new('aparelho'); mt.use_nodes = True; k = mt.node_tree.nodes['Principled BSDF']; k.inputs['Base Color'].default_value = lin('#17120f'); k.inputs['Metallic'].default_value = .35; k.inputs['Roughness'].default_value = .28; me.materials.append(mt)
    tom = [o for o in load('bruschetta') if o.name.split('.')[0] == 'tomate-cereja' or o.hide_set(True) or o.__setattr__('hide_render', True)]
    for i, (x, y, r) in enumerate([(-1.35, -.55, 0), (-1.75, -.05, 70), (-1.12, .55, 160), (1.3, -.35, 210), (1.72, .3, 20)]):
        o = tom[i % len(tom)] if i < len(tom) else tom[i % len(tom)].copy()
        if o.name not in sc.objects: sc.collection.objects.link(o)
        g_ = max(o.dimensions); o.scale = o.scale * (.52 / g_); o.rotation_quaternion = Quaternion((0, 0, 1), math.radians(r)) @ o.rotation_quaternion; bpy.context.view_layer.update(); bb = [o.matrix_world @ Vector(c) for c in o.bound_box]; o.location += Vector((x, y, 0)) - Vector((sum(v.x for v in bb) / 8, sum(v.y for v in bb) / 8, min(v.z for v in bb)))
for m in list(bpy.data.materials):
    try: material(m)
    except Exception as e: print('material', m.name, e)
for a in bpy.data.actions:
    try: curves = a.fcurves
    except AttributeError: curves = [c for l in a.layers for s in l.strips for b in s.channelbags for c in b.fcurves]
    for c in curves:
        if c.data_path != 'scale':
            for k in c.keyframe_points: k.interpolation = 'LINEAR'
camera(S['cam'], n)
sc.render.engine = 'CYCLES'; cy = sc.cycles; cy.device = 'CPU'; cy.samples = samples; cy.use_adaptive_sampling = True; cy.adaptive_threshold = .06; cy.use_denoising = True; cy.denoiser = 'OPENIMAGEDENOISE'; cy.max_bounces = 3; cy.diffuse_bounces = cy.glossy_bounces = cy.transmission_bounces = 2; cy.transparent_max_bounces = 6; cy.denoising_prefilter = 'FAST'; cy.use_light_tree = False; cy.caustics_reflective = cy.caustics_refractive = False
sc.render.use_motion_blur = True; sc.render.motion_blur_shutter = .2 if SOBE else .45; sc.render.use_persistent_data = True; sc.render.fps = FPS
sc.render.resolution_x, sc.render.resolution_y = W, H; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Punchy'; sc.view_settings.exposure = .75
sc.render.image_settings.file_format = 'PNG'; sc.render.threads_mode = 'FIXED'; sc.render.threads = int(os.environ.get('FIOS', 4)); os.makedirs(f'{out}/{shot}', exist_ok=True)
if shot == 'celular':
    from bpy_extras.object_utils import world_to_camera_view as proj
    q = {}
    for f in range(n):
        sc.frame_set(f); q[f] = [[round(v.x, 5), round(1 - v.y, 5)] for v in (proj(sc, sc.camera, PM @ Vector((x, -.0815, z))) for x, z in ((-.69, 1.493), (.69, 1.493), (.69, -1.493), (-.69, -1.493)))]
    json.dump(q, open(f'{out}/{shot}/tela.json', 'w'))
for f in range(f0, min(f1, n - 1) + 1, step):
    p = f'{out}/{shot}/{f:04d}.png'
    if os.path.exists(p): continue
    t = time.time(); sc.frame_set(f); sc.render.filepath = p; bpy.ops.render.render(write_still=True); print(f'QUADRO {shot} {f} {time.time() - t:.1f}s', flush=True)
