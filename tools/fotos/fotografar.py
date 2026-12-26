"""Fotografa os pratos com traçado de raios (Blender Cycles).
Uso: python fotografar.py <pasta glb> <pasta saída> <tamanho> <amostras> [ids separados por vírgula]"""
import bpy, json, math, os, sys, time
from mathutils import Vector

src, out, size, samples = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
meta = json.load(open(f'{src}/meta.json'))
ids = sys.argv[5].split(',') if len(sys.argv) > 5 else sorted(meta)
os.makedirs(out, exist_ok=True)

def lin(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4) for x in c] + [1]

# Espalhamento interno da luz: (peso, raio, escala) por acabamento.
SSS = {'wet': (.35, (1, .35, .2), .05), 'cream': (.5, (1, .8, .6), .06), 'skin': (.2, (1, .5, .2), .04), 'soft': (.25, (1, .8, .5), .04),
       'cut-banana': (.4, (1, .8, .4), .05), 'cut-tomato': (.4, (1, .25, .12), .05), 'cut-cucumber': (.4, (.6, 1, .4), .05), 'cut-lime': (.4, (.7, 1, .3), .05),
       'cut-tamago': (.35, (1, .7, .3), .05), 'cut-mushroom': (.25, (1, .8, .6), .03), 'omelete': (.35, (1, .7, .3), .05), 'gloss': (.15, (1, .4, .2), .03)}

def material(m):
    if not m or not m.use_nodes: return
    nt = m.node_tree; b = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if not b: return
    name = m.name.split('.')[0]
    if name in SSS:
        w, r, s = SSS[name]
        b.inputs['Subsurface Weight'].default_value = w; b.inputs['Subsurface Radius'].default_value = r; b.inputs['Subsurface Scale'].default_value = s
    if name in ('glass', 'drop'):
        # Vidro fino: transparência com reflexo de Fresnel, sem refração.
        out_ = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'); mx = nt.nodes.new('ShaderNodeMixShader')
        fr = nt.nodes.new('ShaderNodeLayerWeight'); fr.inputs[0].default_value = .16
        tr = nt.nodes.new('ShaderNodeBsdfTransparent'); gl = nt.nodes.new('ShaderNodeBsdfGlossy'); gl.inputs['Roughness'].default_value = .03
        tr.inputs[0].default_value = (.96, .97, .97, 1)
        nt.links.new(fr.outputs['Facing'], mx.inputs[0]); nt.links.new(tr.outputs[0], mx.inputs[1]); nt.links.new(gl.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], out_.inputs['Surface'])
        return
    if name in ('honey', 'oil', 'syrup', 'molhoClaro'):
        for l in list(b.inputs['Alpha'].links): nt.links.remove(l)
        b.inputs['Alpha'].default_value = 1; b.inputs['Transmission Weight'].default_value = .75; b.inputs['IOR'].default_value = 1.4
    if name.startswith('leaf'):
        b.inputs['Transmission Weight'].default_value = 0; b.inputs['Subsurface Weight'].default_value = .25; b.inputs['Subsurface Radius'].default_value = (.5, 1, .2); b.inputs['Subsurface Scale'].default_value = .02

def vertex_color(o):
    me = o.data
    if not me.color_attributes: return
    for slot in o.material_slots:
        m = slot.material
        if not m or m.get('vc'): continue
        m['vc'] = 1
        nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
        a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = me.color_attributes[0].name
        s = b.inputs['Base Color']
        for l in list(s.links): nt.links.remove(l)
        nt.links.new(a.outputs['Color'], s)

def area(loc, target, size_, power, color):
    d = bpy.data.lights.new('l', 'AREA'); d.shape = 'RECTANGLE'; d.size, d.size_y = size_; d.energy = power; d.color = color[:3]
    o = bpy.data.objects.new('l', d); bpy.context.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()

for id_ in ids:
    t = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=f'{src}/{id_}.glb')
    sc = bpy.context.scene; pal = meta[id_]
    objs = [o for o in sc.objects if o.type == 'MESH']
    for o in objs: vertex_color(o)
    for m in list(bpy.data.materials): material(m)
    lo, hi = Vector((9, 9, 9)), Vector((-9, -9, -9))
    for o in objs:
        for c in o.bound_box:
            w = o.matrix_world @ Vector(c)
            for k in range(3): lo[k] = min(lo[k], w[k]); hi[k] = max(hi[k], w[k])
    center = (lo + hi) / 2; radius = max(hi.x - lo.x, (hi.y - lo.y) * .92, 1.9) / 2
    # Fundo contínuo na cor da ambiência.
    bpy.ops.mesh.primitive_plane_add(size=60); floor = bpy.context.object; floor.location.z = 0
    m = bpy.data.materials.new('fundo'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    c1 = lin(pal['bg1']); b.inputs['Base Color'].default_value = c1; b.inputs['Roughness'].default_value = .55; b.inputs['Specular IOR Level'].default_value = .35
    floor.data.materials.append(m)
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = lin('#fff2e2'); bg.inputs[1].default_value = .32
    T = (center.x, center.y, .25)
    area((-3.6, 2.6, 3.4), T, (2.6, 2.6), 330, lin('#fff0dc'))          # janela lateral traseira
    area((3.4, 2.2, 2.0), T, (.9, 2.6), 90, lin(pal['accent']))          # contraluz colorido
    area((1.5, -4.5, 3.2), T, (3.5, 2), 42, lin('#ffffff'))              # rebatedor frontal
    cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co
    cam.lens = 70; el = math.radians(38 if hi.z < 1.15 else 27); az = math.radians(-76)
    dist = radius * 1.36 / math.tan(cam.angle / 2)
    d = Vector((math.cos(el) * math.cos(az), math.cos(el) * math.sin(az), math.sin(el)))
    aim = Vector((center.x, center.y, (lo.z + hi.z) * .42)); co.location = aim + d * dist
    co.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
    cam.dof.use_dof = True; cam.dof.focus_distance = dist - .25 * radius; cam.dof.aperture_fstop = 1.0
    sc.render.engine = 'CYCLES'; cy = sc.cycles; cy.device = 'CPU'; cy.samples = samples; cy.use_adaptive_sampling = True; cy.adaptive_threshold = .03
    cy.use_denoising = True; cy.denoiser = 'OPENIMAGEDENOISE'; cy.max_bounces = 10; cy.transmission_bounces = 10; cy.transparent_max_bounces = 24
    sc.render.resolution_x = sc.render.resolution_y = size; sc.render.resolution_percentage = 100
    sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Punchy'; sc.view_settings.exposure = .95
    sc.render.image_settings.file_format = 'PNG'; sc.render.filepath = f'{out}/{id_}.png'
    sc.render.threads_mode = 'FIXED'; sc.render.threads = int(os.environ.get('FIOS', 4))
    bpy.ops.render.render(write_still=True)
    print(f'FOTO {id_} {time.time() - t:.0f}s', flush=True)
