# Gary, as far as you ever see him: hat, eyes, nose, a mug, over the fence. Blender draws eight pictures of him.
#   <blender python> gary.py <folder> [names…] [--wide 990] [--spp 96] [--threads 3]
import bpy, sys, math, random, os
from math import sin, cos, pi, radians

A = sys.argv[1:]; opt = lambda n, d: type(d)(A[A.index(n) + 1]) if n in A else d
WIDE, SPP, THREADS = opt('--wide', 990), opt('--spp', 96), opt('--threads', 3)
plain = [a for i, a in enumerate(A) if not a.startswith('--') and (i == 0 or not A[i - 1].startswith('--'))]
OUT = plain[0]

# lid: how far the upper lid is down (0 open, 1 shut). low: the lower lid. brow: height left and right, slant left and right
# look: eyes to the side and up. turn, tilt, up: the head. mug: 'hold', 'sip', 'alone'
FACES = {
    'plain': dict(lid=.44, low=.10, brow=(0, 0), slant=(0, 0), look=(0, 0), turn=0, tilt=0, up=0, mug='hold'),
    'brow': dict(lid=.26, low=.05, brow=(.02, .17), slant=(.05, -.10), look=(0, 0), turn=-4, tilt=-4, up=.02, mug='hold'),
    'squint': dict(lid=.62, low=.42, brow=(-.09, -.09), slant=(-.34, .34), look=(0, 0), turn=0, tilt=2, up=-.02, mug='hold'),
    'side': dict(lid=.36, low=.10, brow=(.03, .03), slant=(0, 0), look=(-30, 2), turn=-17, tilt=0, up=.02, mug='hold'),
    'sip': dict(lid=.50, low=.12, brow=(.05, .05), slant=(.05, -.05), look=(0, -4), turn=0, tilt=0, up=0, mug='sip'),
    'kind': dict(lid=.38, low=.34, brow=(.07, .07), slant=(.34, -.34), look=(0, 0), turn=3, tilt=6, up=0, mug='hold'),
    'shut': dict(lid=.98, low=.12, brow=(-.02, -.02), slant=(0, 0), look=(0, 0), turn=0, tilt=0, up=0, mug='hold'),
    'gone': None,
}

def material(name, colour, rough=.6, sss=0, coat=0, sheen=0, bump=None):
    m = bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree.nodes; b = n['Principled BSDF']
    b.inputs['Base Color'].default_value = (*colour, 1); b.inputs['Roughness'].default_value = rough
    b.inputs['Subsurface Weight'].default_value = sss; b.inputs['Subsurface Radius'].default_value = (.20, .08, .04); b.inputs['Subsurface Scale'].default_value = .35
    b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = .08; b.inputs['Sheen Weight'].default_value = sheen; b.inputs['Sheen Roughness'].default_value = .4
    if bump: bump(m, n, m.node_tree.links, b)
    return m

def noisy(scale, strength, detail=4, stretch=(1, 1, 1), tint=0):
    def add(m, n, l, b):
        c = n.new('ShaderNodeTexCoord'); mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = stretch; t = n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = scale; t.inputs['Detail'].default_value = detail
        l.new(c.outputs['Object'], mp.inputs['Vector']); l.new(mp.outputs['Vector'], t.inputs['Vector']); u = n.new('ShaderNodeBump'); u.inputs['Strength'].default_value = strength; u.inputs['Distance'].default_value = .02
        l.new(t.outputs['Fac'], u.inputs['Height']); l.new(u.outputs['Normal'], b.inputs['Normal'])
        if tint:
            r = n.new('ShaderNodeValToRGB'); c0 = b.inputs['Base Color'].default_value; r.color_ramp.elements[0].position = .32; r.color_ramp.elements[1].position = .68
            r.color_ramp.elements[0].color = tuple(x * (1 - tint) for x in c0[:3]) + (1,); r.color_ramp.elements[1].color = tuple(min(1, x * (1 + tint * .6)) for x in c0[:3]) + (1,); l.new(t.outputs['Fac'], r.inputs['Fac']); l.new(r.outputs['Color'], b.inputs['Base Color'])
    return add

def mesh(name, verts, faces, mat, smooth=True, parent=None):
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.update(); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); me.materials.append(mat)
    if smooth: me.shade_smooth()
    if parent: o.parent = parent
    return o

def ball(name, at, size, mat, parent=None, n=48, keep=None):
    vs, fs = [], []
    for i in range(n // 2 + 1):
        t = pi * i / (n // 2)
        for j in range(n): vs.append((sin(t) * cos(2 * pi * j / n), sin(t) * sin(2 * pi * j / n), cos(t)))
    for i in range(n // 2):
        for j in range(n):
            f = (i * n + j, (i + 1) * n + j, (i + 1) * n + (j + 1) % n, i * n + (j + 1) % n)
            if not keep or all(keep(vs[k]) for k in f): fs.append(f)
    o = mesh(name, vs, fs, mat, parent=parent); o.location = at; o.scale = size; return o

def tube(name, points, radii, mat, parent=None, n=20, wrinkle=0):
    from mathutils import Vector
    vs, fs, P = [], [], [Vector(p) for p in points]
    for i, p in enumerate(P):
        d = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized(); a = d.orthogonal().normalized(); b = d.cross(a)
        r = radii[i] if isinstance(radii, (list, tuple)) else radii
        for j in range(n):
            q = r * (1 + wrinkle * sin(i * 1.9)); vs.append(tuple(p + q * (cos(2 * pi * j / n) * a + sin(2 * pi * j / n) * b)))
    for i in range(len(P) - 1):
        for j in range(n): fs.append((i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j))
    for e in (0, len(P) - 1): c = len(vs); vs.append(tuple(P[e])); fs += [(c, e * n + (j + (e == 0)) % n, e * n + (j + (e != 0)) % n) for j in range(n)]
    o = mesh(name, vs, fs, mat, parent=parent); return o

def curve(points, n=24):
    out = []; P = [points[0], *points, points[-1]]
    for i in range(1, len(P) - 2):
        for k in range(n):
            t = k / n; out.append(tuple(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3) for a, b, c, d in zip(P[i - 1], P[i], P[i + 1], P[i + 2])))
    return [*out, points[-1]]

def build():
    bpy.ops.wm.read_factory_settings(use_empty=True); random.seed(4)
    M = dict(skin=material('skin', (.72, .36, .25), .48, sss=.35, bump=noisy(26, .25, 6)), nose=material('nose', (.74, .27, .20), .42, sss=.45, bump=noisy(40, .35, 6)),
             white=material('eye', (.86, .85, .80), .12, coat=1), iris=material('iris', (.10, .23, .30), .25, coat=1), black=material('pupil', (.004, .004, .006), .08, coat=1),
             hair=material('hair', (.56, .55, .54), .6, sheen=.5), wool=material('wool', (.74, .36, .025), .85, sheen=.7, bump=noisy(60, .9, 3, (1, 1, 2.5), .22)), cuff=material('cuff', (.40, .13, .012), .85, sheen=.7, bump=noisy(60, .9, 3, (1, 1, 2.5), .22)),
             glove=material('glove', (.10, .13, .18), .9, sheen=.6, bump=noisy(70, 1, 3, (1, 1, 1), .3)), wood=material('wood', (.20, .098, .052), .68, bump=noisy(5, .8, 8, (5, 1, .35), .45)), snow=material('snow', (.80, .86, .95), .55, sss=.4, bump=noisy(14, .4, 5)),
             mug=material('mug', (.62, .018, .024), .16, coat=1), inside=material('inside', (.85, .82, .74), .2, coat=.6), coffee=material('coffee', (.028, .011, .005), .06, coat=1), print=material('print', (.92, .90, .84), .3), patch=material('patch', (.02, .04, .13), .8, sheen=.4), flame=material('flame', (.90, .42, .02), .7))

    # The fence, with snow on it
    x = -3.2
    while x < 3.2:
        w = .84 + random.uniform(-.04, .04); top = random.uniform(-.05, .05); o = mesh('board', [(a, b, c) for a in (x, x + w) for b in (-1.12, -.99) for c in (-3, top)], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], M['wood'], False)
        o.modifiers.new('b', 'BEVEL').width = .022; o.modifiers['b'].segments = 3
        n = 26; vs, fs = [], []
        for i in range(n + 1):
            u = i / n; e = min(1, min(u, 1 - u) * 9) ** .5; h = e * (.085 + .035 * sin(u * 7 + x * 3) + random.uniform(-.006, .006))
            for j in range(9): a = pi * j / 8; vs.append((x + w * u, -1.055 - cos(a) * (.085 * e + .004), top - .01 + h * sin(a) * (1 if 0 < j < 8 else 0)))
        for i in range(n):
            for j in range(8): fs.append((i * 9 + j, (i + 1) * 9 + j, (i + 1) * 9 + j + 1, i * 9 + j + 1))
        s = mesh('snow', vs, fs, M['snow']); s['at'] = x; x += w + .035
    return M

def mug(M, at, turn=0, tip=0):
    e = bpy.data.objects.new('mug', None); bpy.context.collection.objects.link(e); e.location = at; e.rotation_euler = (tip, 0, turn)
    prof = [(0, 0), (.30, 0), (.335, .03), (.345, .10), (.345, .70), (.352, .735), (.335, .75), (.315, .73), (.310, .60), (.30, .10), (0, .08)]; n = 72
    vs = [(r * cos(2 * pi * j / n), r * sin(2 * pi * j / n), z) for r, z in prof for j in range(n)]; fs = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(len(prof) - 1) for j in range(n)]
    o = mesh('cup', vs, fs, M['mug'], parent=e); o.data.materials.append(M['inside'])
    for p in o.data.polygons:
        if p.index // n >= 6: p.material_index = 1
    ball('coffee', (0, 0, .62), (.311, .311, .004), M['coffee'], e)
    tube('handle', curve([(.33, 0, .60), (.52, 0, .60), (.60, 0, .40), (.53, 0, .18), (.33, 0, .15)], 10), .052, M['mug'], e, 16)
    # I love gas
    def text(s, x, z, size):
        c = bpy.data.curves.new('t', 'FONT'); c.body = s; c.size = size; c.align_x = 'CENTER'; c.extrude = .004; c.materials.append(M['print']); c.offset = .008
        t = bpy.data.objects.new('t', c); bpy.context.collection.objects.link(t); bpy.context.view_layer.update(); m = bpy.data.meshes.new_from_object(t); bpy.data.objects.remove(t)
        for v in m.vertices: a = -pi / 2 + (v.co.x + x) / .35; r = .3475 + v.co.z; v.co = (r * cos(a), r * sin(a), v.co.y + z)
        q = bpy.data.objects.new('print', m); bpy.context.collection.objects.link(q); q.parent = e
    text('I', -.165, .425, .22); text('GAS', 0, .175, .235)
    h = [(16 * sin(t) ** 3, 13 * cos(t) - 5 * cos(2 * t) - 2 * cos(3 * t) - cos(4 * t)) for t in [2 * pi * i / 40 for i in range(40)]]
    vs = [(.3485 * cos(-pi / 2 + (.05 + a * .0072) / .35), .3485 * sin(-pi / 2 + (.05 + a * .0072) / .35), .505 + b * .0072) for a, b in h] + [(.349 * cos(-pi / 2 + .05 / .35), .349 * sin(-pi / 2 + .05 / .35), .505)]
    mesh('heart', vs, [(40, i, (i + 1) % 40) for i in range(40)], M['print'], False, e)
    return e

def finger(M, points, parent=None, r=.098, bare=.42):
    p = curve(points, 10); k = int(len(p) * (1 - bare)); tube('glove', p[:k + 1], [r * (1.04 + .05 * (i % 2)) for i in range(k + 1)], M['glove'], parent)
    tube('cuff', p[k - 1:k + 1], r * 1.13, M['glove'], parent)
    t = p[k:]; tube('finger', t, [r * .92 * (1 - .16 * (i / len(t)) ** 3) for i in range(len(t))], M['skin'], parent); ball('tip', p[-1], (r * .78,) * 3, M['skin'], parent, 20)

def gary(M, f):
    e = bpy.data.objects.new('head', None); bpy.context.collection.objects.link(e); e.location = (.42, .28, .30 + f['up']); e.rotation_euler = (0, radians(f['tilt']), radians(f['turn']))
    ball('skull', (0, 0, 0), (.93, .92, 1.08), M['skin'], e, 72)
    for s in (-1, 1): ball('cheek', (.44 * s, -.60, -.30), (.36, .32, .30), M['skin'], e); ball('ear', (.95 * s, .06, .02), (.13, .24, .33), M['nose'], e); ball('hole', (1.02 * s, .0, .02), (.07, .13, .20), M['skin'], e)
    ball('nose', (0, -1.04, -.20), (.255, .30, .235), M['nose'], e); ball('bridge', (0, -.88, .10), (.13, .16, .30), M['skin'], e)
    for s in (-1, 1): ball('wing', (.19 * s, -.95, -.25), (.13, .17, .13), M['nose'], e)
    for k, s in enumerate((-1, 1)):
        c = (.335 * s, -.70, .16); ball('socket', (c[0], c[1] + .07, c[2]), (.30, .22, .28), M['skin'], e)
        g = bpy.data.objects.new('gaze', None); bpy.context.collection.objects.link(g); g.parent = e; g.location = c; g.rotation_euler = (radians(-f['look'][1]), 0, radians(f['look'][0]))
        ball('white', (0, 0, 0), (.222,) * 3, M['white'], g); ball('iris', (0, -.128, 0), (.112, .101, .112), M['iris'], g); ball('pupil', (0, -.150, 0), (.058, .083, .058), M['black'], g)
        # Lids: skin around the eyeball, turned down over it
        up = ball('lid', c, (.244, .250, .244), M['skin'], e, 64, lambda v: v[2] > -.02); up.rotation_euler = (radians(-52 + 74 * f['lid']), radians(-7 * s), 0)
        dn = ball('low', c, (.240, .246, .240), M['skin'], e, 64, lambda v: v[2] < .02); dn.rotation_euler = (radians(50 - 34 * f['low']), 0, 0)
        tube('bag', curve([(c[0] - .20, c[1] - .16, c[2] - .15), (c[0], c[1] - .245, c[2] - .235), (c[0] + .20, c[1] - .16, c[2] - .15)], 10), .036, M['skin'], e)
        tube('rim', [(c[0] + .2445 * sin(a), c[1] - .250 * cos(a) * cos(radians(-52 + 74 * f['lid'])), c[2] - .250 * cos(a) * sin(radians(-52 + 74 * f['lid']))) for a in [radians(-88 + 176 * i / 20) for i in range(21)]], .021, M['skin'], e, 12)
        # Brows, hair by hair
        hv, hf = [], []
        for i in range(210):
            u = random.random() * 2 - 1; along = u * .31; z = .36 + .085 * (1 - u * u) + f['brow'][k] + f['slant'][k] * along * 1.15 + random.uniform(-.045, .045); y = -.965 + .20 * (abs(along * s + .335) ** 2) + random.uniform(-.02, .02)
            root = (c[0] + along, y, z); d = (.10 * (s * .75 + random.uniform(-.55, .55)), -.075 + random.uniform(-.05, .02), .055 + random.uniform(-.06, .07)); w = .0115; q = len(hv)
            for m in range(4): t = m / 3; p = (root[0] + d[0] * t, root[1] + d[1] * t, root[2] + d[2] * t - .05 * t * t); r = w * (1 - t * .85); hv += [(p[0] + r * cos(a), p[1], p[2] + r * sin(a)) for a in (0, 2.09, 4.19)]
            hf += [(q + 3 * m + j, q + 3 * m + (j + 1) % 3, q + 3 * m + 3 + (j + 1) % 3, q + 3 * m + 3 + j) for m in range(3) for j in range(3)]
        mesh('brow', hv, hf, M['hair'], parent=e)
    # Hair at the temples
    hv, hf = [], []
    for i in range(420):
        s = random.choice((-1, 1)); root = (s * (.86 + random.uniform(-.03, .05)), -.30 + random.uniform(-.16, .22), .20 + random.uniform(-.28, .28)); d = (s * .05, -.03 + random.uniform(-.05, .05), -.16 + random.uniform(-.05, .05)); q = len(hv)
        for m in range(3): t = m / 2; p = [root[j] + d[j] * t for j in range(3)]; r = .010 * (1 - .8 * t); hv += [(p[0], p[1] + r * cos(a), p[2] + r * sin(a)) for a in (0, 2.09, 4.19)]
        hf += [(q + 3 * m + j, q + 3 * m + (j + 1) % 3, q + 3 * m + 3 + (j + 1) % 3, q + 3 * m + 3 + j) for m in range(2) for j in range(3)]
    mesh('temples', hv, hf, M['hair'], parent=e)
    # The hat: ribs all around, a cuff, the badge of the gas company
    n, rows = 360, 40; vs = []
    for i in range(rows + 1):
        v = i / rows; a = v * pi / 2; r = 1.03 * cos(a) ** .82; z = .60 + 1.02 * sin(a) ** .95
        for j in range(n): u = 2 * pi * j / n; k = 1 + .030 * abs(sin(24 * u)) * (1 - v * .3) + .012 * sin(3 * u + 5 * v); lean = .10 * v * v; vs.append((r * k * cos(u) + lean, (r * k * sin(u)) * .99 + .04 * v, z + .02 * sin(2 * u + 1)))
    mesh('hat', vs, [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(rows) for j in range(n)], M['wool'], parent=e)
    vs, prof = [], [(1.00, .47), (1.07, .455), (1.105, .50), (1.115, .64), (1.105, .80), (1.07, .845), (1.02, .83)]
    for r, z in prof:
        for j in range(n): u = 2 * pi * j / n; k = 1 + .026 * abs(sin(30 * u)); vs.append((r * k * cos(u), r * k * sin(u) * .985, z - .05 * sin(u) - .015 * cos(3 * u)))
    mesh('band', vs, [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(len(prof) - 1) for j in range(n)], M['cuff'], parent=e)
    ball('pom', (.10, .04, 1.72), (.20, .20, .19), M['cuff'], e, 40)
    def badge(points, lift, mat):
        a0 = -pi / 2 - .36; vs = [((1.145 + lift) * cos(a0 + x), (1.13 + lift) * sin(a0 + x), .70 + z) for x, z in points]; c = [sum(p[i] for p in vs) / len(vs) for i in range(3)]; vs.append(tuple(c)); mesh('badge', vs, [(len(vs) - 1, i, (i + 1) % (len(vs) - 1)) for i in range(len(vs) - 1)], mat, False, e)
    badge([(.155 * cos(t), .155 * sin(t)) for t in [2 * pi * i / 40 for i in range(40)]], .012, M['patch'])
    badge([(p[0], p[1]) for p in curve([(0, .118, 0), (.030, .062, 0), (.066, .008, 0), (.076, -.040, 0), (.050, -.090, 0), (0, -.110, 0), (-.050, -.090, 0), (-.076, -.040, 0), (-.058, .002, 0), (-.034, .020, 0), (-.026, .062, 0), (0, .118, 0)], 6)][:-1], .022, M['flame'])

def hands(M, f):
    if f['mug'] == 'hold':
        mug(M, (-1.40, -1.055, .055), radians(8))
        for i in range(3): z = .22 + .165 * i; finger(M, [(-.50 + .02 * i, -.72, z - .08), (-.64, -1.00, z), (-.80, -1.17, z), (-.94, -1.13, z)], r=.086)
    if f['mug'] == 'sip':
        mug(M, (.40, -1.62, -.30), radians(-12), radians(-24))
        for i in range(3): z = -.06 + .165 * i; finger(M, [(1.36, -1.25, z - .10), (1.18, -1.64, z - .02), (1.0, -1.80, z), (.86, -1.76, z)], r=.086)
    for i in range(4): x = 1.62 + .195 * i; finger(M, [(x + .02, -.70, -.08), (x + .01, -.88, .13), (x, -1.08, .175), (x - .01, -1.225, .06), (x - .012, -1.25, -.10 - .02 * (i in (1, 2)))])

def light(name, at, size, power, colour, to=(0, -.4, .3)):
    from mathutils import Vector
    l = bpy.data.lights.new(name, 'AREA'); l.size = size; l.energy = power; l.color = colour; o = bpy.data.objects.new(name, l); bpy.context.collection.objects.link(o); o.location = at; o.rotation_euler = (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()

def draw(name):
    f = FACES[name]; M = build()
    if f: gary(M, f); hands(M, f)
    else: mug(M, (-1.40, -1.055, .055), radians(8))
    # The lawn in front of him: warm bulbs from the left, a little red and green, the street lamp, and the moon behind
    light('lawn', (-5.5, -6.5, 2.2), 4, 520, (1, .72, .42)); light('red', (-2.6, -5.2, -1.4), 1.6, 90, (1, .16, .12)); light('green', (3.6, -5.0, -1.0), 1.6, 70, (.22, 1, .42)); light('lamp', (4.5, -6.5, 5.2), 2.4, 260, (.86, .90, 1)); light('moon', (2.8, 4.6, 5.0), 2.5, 420, (.42, .56, 1)); light('left', (-4.5, 3.2, 3.2), 2, 230, (1, .46, .20))
    S = bpy.context.scene; w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.05, .06, .13, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .8
    cam = bpy.data.cameras.new('c'); cam.type = 'PERSP'; cam.lens = 110; cam.sensor_width = 36; o = bpy.data.objects.new('c', cam); S.collection.objects.link(o); o.location = (-.05, -14.6, .92); o.rotation_euler = (radians(87.6), 0, 0); S.camera = o; cam.shift_x = .004; cam.shift_y = .022
    S.render.engine = 'CYCLES'; S.cycles.samples = SPP; S.cycles.use_denoising = True; S.cycles.denoiser = 'OPENIMAGEDENOISE'; S.cycles.max_bounces = 6; S.render.film_transparent = True; S.render.threads_mode = 'FIXED'; S.render.threads = THREADS
    S.render.resolution_x = WIDE; S.render.resolution_y = int(WIDE * 250 / 330); S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - High Contrast'; S.view_settings.exposure = .42
    S.render.image_settings.file_format = 'PNG'; S.render.image_settings.color_mode = 'RGBA'; S.render.filepath = f'{OUT}/{name}.png'; bpy.ops.render.render(write_still=True)

for name in plain[1:] or FACES: draw(name); print('drawn', name, flush=True)
