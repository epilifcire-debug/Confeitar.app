"""Foto 3D dos doces (Blender/Cycles): python3 doces3d.py beijinho|bicho saida.jpg [amostras]   (pip install bpy)"""
import bpy, sys, math, random
from mathutils import Vector, Quaternion, noise
tipo, saida = sys.argv[1], sys.argv[2]; am = int(sys.argv[3]) if len(sys.argv) > 3 else 96
random.seed(7); bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene

def rgb(h): return tuple(((int(h[i:i+2], 16) / 255 + .055) / 1.055) ** 2.4 for i in (1, 3, 5)) + (1,)
def mat(cor, rug=.6, sss=0, trans=0, coat=0):
    m = bpy.data.materials.new('m'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = rgb(cor); b.inputs['Roughness'].default_value = rug
    b.inputs['Subsurface Weight'].default_value = sss; b.inputs['Subsurface Scale'].default_value = .06
    b.inputs['Transmission Weight'].default_value = trans; b.inputs['Coat Weight'].default_value = coat
    return m
def obj(nome, v, f, m, liso=True):
    me = bpy.data.meshes.new(nome); me.from_pydata(v, [], f); me.materials.append(m)
    if liso: me.shade_smooth()
    o = bpy.data.objects.new(nome, me); S.collection.objects.link(o); return o

def forminha(m, n=36, r0=.70, r1=1.02, h=.78):
    v, f, k, N = [], [], n * 6, 7
    for j in range(N + 1):
        t = j / N
        for i in range(k):
            a = 2 * math.pi * i / k; r = r0 + (r1 - r0) * t + (.012 + .05 * t) * math.sin(n * a)
            v.append((r * math.cos(a), r * math.sin(a), h * t))
    for j in range(N):
        for i in range(k): f.append((j * k + i, j * k + (i + 1) % k, (j + 1) * k + (i + 1) % k, (j + 1) * k + i))
    f.append(tuple(range(k))[::-1]); return obj('forma', v, f, m).data

def bola(m, r, rugoso):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=6, radius=1); o = bpy.context.object
    for p in o.data.vertices:
        d = p.co.normalized(); p.co = d * (r + rugoso * noise.noise(d * 2.2) + rugoso * .35 * noise.noise(d * 9)); p.co.z *= .96
    o.data.materials.append(m); o.data.shade_smooth(); me = o.data; bpy.data.objects.remove(o); return me

def cobre(r, n, peca, esc, deita):
    """espalha n peças na superfície e junta tudo numa malha só"""
    pv, pf = peca; v, f = [], []
    for i in range(n):
        z = 1 - 2 * (i + .5) / n; a = i * 2.399963 + random.uniform(-.3, .3); q = math.sqrt(1 - z * z)
        d = Vector((q * math.cos(a), q * math.sin(a), z + random.uniform(-.03, .03))).normalized()
        g = d.to_track_quat('Z', 'Y') @ Quaternion((0, 0, 1), random.uniform(0, 6.28)) @ Quaternion((0, 1, 0), random.uniform(-deita, deita)) @ Quaternion((1, 0, 0), random.uniform(-deita, deita))
        s = esc * random.uniform(.65, 1.3); c = d * (r + random.uniform(-.01, .025)); c.z *= .96; b = len(v)
        v += [tuple(c + g @ (Vector(p) * s)) for p in pv]; f += [tuple(b + x for x in y) for y in pf]
    return v, f

def lasca():
    v, f = [], []
    for i in range(6):
        t = i / 5 - .5; w = .13 * (1 - (2 * t) ** 2 * .7)
        v += [(t * 1.9, -w, .28 * t * t * 1.6), (t * 1.9, w, .28 * t * t * 1.6), (t * 1.9, w, .28 * t * t * 1.6 + .07), (t * 1.9, -w, .28 * t * t * 1.6 + .07)]
    for i in range(5):
        for j in range(4): f.append((i * 4 + j, i * 4 + (j + 1) % 4, i * 4 + 4 + (j + 1) % 4, i * 4 + 4 + j))
    return v, f + [(3, 2, 1, 0), (20, 21, 22, 23)]
CUBO = ([(x, y, z) for x in (-.5, .5) for y in (-.5, .5) for z in (-.5, .5)], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)])

def cravo(pos):
    m = mat('#4A2A18', .75); x, y, z = pos
    def add(fn, loc, esc, rot=(0, 0, 0), **k):
        fn(location=(x + loc[0], y + loc[1], z + loc[2]), rotation=rot, **k); o = bpy.context.object; o.scale = esc; o.data.materials.append(m); o.data.shade_smooth()
    add(bpy.ops.mesh.primitive_cone_add, (0, 0, .03), (1, 1, 1), radius1=.035, radius2=.062, depth=.2)
    for i in range(4):
        a = i * math.pi / 2 + .4; add(bpy.ops.mesh.primitive_cone_add, (.075 * math.cos(a), .075 * math.sin(a), .15), (.55, 1, 1), (0, 1.05, a), radius1=.045, radius2=.004, depth=.13)
    add(bpy.ops.mesh.primitive_uv_sphere_add, (0, 0, .175), (1, 1, .9), radius=.062)

R = .92
if tipo == 'beijinho':
    papel, corpo = mat('#F0B71E', .8), bola(mat('#FBF1DC', .55, .5), R, .035)
    vf = cobre(R + .015, 2600, lasca(), .115, .36); capa = mat('#FFFBF2', .5, .35)
else:
    papel, corpo = mat('#F7F2EE', .8), bola(mat('#F0567F', .45, .55), R, .03)
    vf = cobre(R + .008, 15000, CUBO, .021, 3); capa = mat('#FFC2D3', .22, .2)
me_f = forminha(papel); me_c = bpy.data.meshes.new('capa'); me_c.from_pydata(vf[0], [], vf[1]); me_c.materials.append(capa)
for ix in range(3):
    for iy in range(2):
        x, y = (ix - 1) * 2.55 + random.uniform(-.05, .05), (iy - .5) * 2.8; giro = random.uniform(0, 6.28)
        for me, z, e in ((me_f, 0, 1), (corpo, .93, 1), (me_c, .93, 1)):
            o = bpy.data.objects.new('o', me); o.location = (x, y, z); o.rotation_euler = (0, 0, giro + random.uniform(0, 1)); S.collection.objects.link(o)
        if tipo == 'beijinho': cravo((x, y, .93 + R * .96 + .02))
if tipo == 'beijinho':  # lascas soltas na mesa
    pv, pf = lasca(); v, f = [], []
    for i in range(16):
        g = Quaternion((0, 0, 1), random.uniform(0, 6)); c = Vector((random.uniform(-3.4, 3.4), random.uniform(-2.75, -2.35), .012)); b = len(v)
        v += [tuple(c + g @ (Vector(p) * .13)) for p in pv]; f += [tuple(b + q for q in y) for y in pf]
    obj('soltas', v, f, capa)

bpy.ops.mesh.primitive_plane_add(size=80); bpy.context.object.data.materials.append(mat('#0A5561', .9))
def luz(loc, alvo, en, tam):
    l = bpy.data.lights.new('l', 'AREA'); l.energy = en; l.size = tam; o = bpy.data.objects.new('l', l); o.location = loc; o.rotation_euler = (Vector(alvo) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); S.collection.objects.link(o)
luz((-7, 3.5, 8), (0, 0, .5), 1500, 3.4); luz((8, -5, 5), (0, 0, .5), 330, 8)
w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.75, .87, .9, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .32
c = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', c); S.collection.objects.link(co); co.location = (0, -16.2, 10.6); co.rotation_euler = (Vector((0, -.05, .62)) - co.location).to_track_quat('-Z', 'Y').to_euler()
c.lens = 78; c.dof.use_dof = True; c.dof.focus_distance = (co.location - Vector((0, -2, 1.2))).length; c.dof.aperture_fstop = .9; S.camera = co
S.render.engine = 'CYCLES'; S.cycles.device = 'CPU'; S.cycles.samples = am; S.cycles.use_denoising = True; S.cycles.max_bounces = 6
S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'; S.view_settings.exposure = .55
S.render.resolution_x, S.render.resolution_y = 1200, 675; S.render.image_settings.file_format = 'JPEG'; S.render.image_settings.quality = 90; S.render.filepath = saida
bpy.ops.render.render(write_still=True)
