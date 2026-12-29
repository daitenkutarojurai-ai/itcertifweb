"""The 3D scene at the top of the homepage: one tiny coral domino brings down ever larger ones.

blender -b --factory-startup -P scripts/blender/hero-dominoes.py -- <wide|tall> <out folder> [frames] [width]
frames: all, or a list such as 1,30,60 (frames that exist are kept, so a stopped render goes on).
Then scripts/blender/hero-files.sh turns the frames into the files of src/assets/hero/.

The fall is calculated (fall() below), not drawn: each domino turns on its lower edge, leans on the
next one, and the speed comes from the energy of the whole chain. Blender's own physics cannot hold
objects this different in size.
"""
import math, os, shutil, sys

RATIO, TALLEST, FPS = 1.5, 6.4, 30        # each domino is 1.5 times the one before it
THICK, WIDE, GAP = .12, .52, .42          # shares of a domino's height
LAST = 84                                 # frames; the giant lands at frame LANDS
START, LANDS = 5, 70


def chain(count):
    """Heights and the x of the lower right edge, from the smallest to the giant (its edge is x = 0)."""
    hs = [TALLEST / RATIO ** (count - 1 - k) for k in range(count)]
    xs = [0.0] * count
    for k in range(count - 2, -1, -1):
        xs[k] = xs[k + 1] - hs[k + 1] * THICK - hs[k] * GAP
    return hs, xs


def fall(count):
    """Angle of every domino in every frame, in radians."""
    hs, xs = chain(count)
    ts = [h * THICK for h in hs]
    ms = [h ** 3 for h in hs]
    inertia = [m * (h * h + t * t) / 3 for m, h, t in zip(ms, hs, ts)]
    end = math.pi / 2

    def angles(n, a):                     # domino n leads at angle a, the ones behind lean on it
        out = [0.0] * count
        out[n] = a
        for k in range(n - 1, -1, -1):
            s = ((xs[k + 1] - xs[k]) * math.cos(out[k + 1]) - ts[k + 1]) / hs[k]
            out[k] = out[k + 1] + math.asin(max(-1, min(1, s)))
        return out

    def rates(n, a, e=1e-4):
        p, q = angles(n, a + e), angles(n, a - e)
        return [(u - v) / (2 * e) for u, v in zip(p, q)]

    def potential(an, n):
        return sum(ms[k] * (hs[k] / 2 * math.cos(an[k]) + ts[k] / 2 * math.sin(an[k])) for k in range(n + 1))

    n, a, w, dt, t, track = 0, .125, .9, .006, 0.0, []
    while len(track) < 9000:
        an = angles(n, a)
        track.append((t, an))
        if n == count - 1 and a >= end:
            break
        if n < count - 1 and a >= math.asin(((xs[n + 1] - xs[n]) - ts[n + 1]) / hs[n]):
            before = [r * w for r in rates(n, a)]
            n += 1                        # the next one is hit: momentum is kept, some energy is lost
            r = rates(n, 1e-4)
            w = sum(inertia[k] * r[k] * before[k] for k in range(n)) / sum(inertia[k] * r[k] ** 2 for k in range(n + 1))
            a = 1e-5
            continue
        r = rates(n, a)
        mass = sum(inertia[k] * r[k] ** 2 for k in range(n + 1))
        e = 1e-4
        force = -(potential(angles(n, a + e), n) - potential(angles(n, a - e), n)) / (2 * e)
        m2 = sum(inertia[k] * x ** 2 for k, x in enumerate(rates(n, a + 1e-3)[:n + 1]))
        w += (force - .5 * (m2 - mass) / 1e-3 * w * w) / mass * dt
        a += w * dt
        t += dt
    else:
        raise SystemExit(f'the chain stopped at domino {n}, {math.degrees(a):.0f} degrees')
    span, frames, i = track[-1][0], [], 0
    for f in range(1, LAST + 1):
        if f <= START:                    # the push: the coral one is tipped over its edge
            u = (f - 1) / (START - 1)
            frames.append([.125 * u * u] + [0.0] * (count - 1))
        elif f <= LANDS:
            at = (f - START) / (LANDS - START) * span
            while i < len(track) - 1 and track[i][0] < at:
                i += 1
            frames.append(track[i][1])
        else:                             # the giant bounces once, a little
            u = (f - LANDS) / 7
            frames.append(angles(count - 1, end - (.022 * 4 * u * (1 - u) if u < 1 else 0)))
    return hs, xs, frames


def render(shape, out, which, width):
    import bpy
    from mathutils import Vector
    cfg = {
        'wide': dict(count=8, size=(1600, 840), lens=70, az=-38, dist=34, up=4.4, aim=(-3.3, 1.0, 3.75)),
        'tall': dict(count=7, size=(900, 700), lens=88, az=-38, dist=31, up=4.2, aim=(-.85, -.3, 3.1)),
    }[shape]
    hs, xs, frames = fall(cfg['count'])

    def lin(h):
        c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
        return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c) + (1,)

    def material(name, color, rough, coat=0.0):
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        b = m.node_tree.nodes['Principled BSDF']
        b.inputs['Base Color'].default_value = lin(color)
        b.inputs['Roughness'].default_value = rough
        b.inputs['Coat Weight'].default_value = coat
        b.inputs['Coat Roughness'].default_value = .2
        return m

    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    ivory, coral = material('ivory', '#F6F1E7', .36, .3), material('coral', '#FF6A3D', .34, .3)
    pip, sea = material('pip', '#0B2A3E', .45), material('sea', '#0C3A56', .7)
    glow = sea.node_tree.nodes['Principled BSDF'].inputs      # never darker than the page around it
    glow['Emission Color'].default_value, glow['Emission Strength'].default_value = lin('#08263A'), .2

    # Stage: a floor that curves up into the wall, square to the camera, so there is no horizon.
    prof = [(-60, 0), (14, 0)] + [(14 + 16 * math.sin(i * math.pi / 32), 16 - 16 * math.cos(i * math.pi / 32)) for i in range(1, 17)] + [(30, 70)]
    az = math.radians(cfg['az'])
    turn = lambda x, y: (x * math.cos(az) - y * math.sin(az), x * math.sin(az) + y * math.cos(az))
    verts = [(*turn(sx, y), z) for y, z in prof for sx in (-90, 90)]
    me = bpy.data.meshes.new('stage')
    me.from_pydata(verts, [], [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(prof) - 1)])
    me.materials.append(sea)
    for p in me.polygons:
        p.use_smooth = True
    sc.collection.objects.link(bpy.data.objects.new('stage', me))

    world = bpy.data.worlds.new('w')
    sc.world = world
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs[0].default_value = lin('#2B6E93')
    world.node_tree.nodes['Background'].inputs[1].default_value = .35

    dots = {1: [(0, 0)], 2: [(-1, 1), (1, -1)], 3: [(-1, 1), (0, 0), (1, -1)], 4: [(-1, 1), (1, 1), (-1, -1), (1, -1)],
            5: [(-1, 1), (1, 1), (0, 0), (-1, -1), (1, -1)], 6: [(-1, 1), (1, 1), (-1, 0), (1, 0), (-1, -1), (1, -1)]}
    faces = [(0, 0), (1, 1), (2, 1), (3, 1), (3, 2), (4, 2), (5, 3), (6, 4)][-cfg['count']:]
    pivots = []
    for k, (h, x) in enumerate(zip(hs, xs)):
        t, w = h * THICK, h * WIDE
        pv = bpy.data.objects.new(f'p{k}', None)
        sc.collection.objects.link(pv)
        pv.location = (x, 0, 0)
        pivots.append(pv)
        bpy.ops.mesh.primitive_cube_add(size=1)
        o = bpy.context.object
        o.scale = (t, w, h)
        bpy.ops.object.transform_apply(scale=True)
        o.data.materials.append(ivory if k else coral)
        b = o.modifiers.new('b', 'BEVEL')
        b.width, b.segments = h * .02, 5
        bpy.ops.object.shade_smooth()
        o.location, o.parent = (-t / 2, 0, h / 2), pv
        if not k:
            continue
        marks = [(dy * w * .25, half * h * .25 + dz * h * .13) for half, n in ((1, faces[k][0]), (-1, faces[k][1])) for dy, dz in dots[n]]
        for dy, dz in marks:
            bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=h * .042)
            d = bpy.context.object
            d.scale = (.12, 1, 1)
            bpy.ops.object.shade_smooth()
            d.data.materials.append(pip)
            d.location, d.parent = (-t, dy, h / 2 + dz), pv
        bpy.ops.mesh.primitive_cube_add(size=1)
        d = bpy.context.object
        d.scale = (h * .004, w * .78, h * .009)
        d.data.materials.append(pip)
        d.location, d.parent = (-t, 0, h / 2), pv

    def area(name, loc, aim, size, power, color):
        l = bpy.data.lights.new(name, 'AREA')
        l.shape, l.size, l.energy, l.color = 'DISK', size, power, lin(color)[:3]
        o = bpy.data.objects.new(name, l)
        sc.collection.objects.link(o)
        o.location = loc
        o.rotation_euler = (Vector(aim) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()

    area('key', (-21, 3, 16), (-1.5, 0, 2.2), 6, 7600, '#FFF3E6')
    area('front', (3, -18, 8), (0, 0, 2.5), 10, 900, '#BFE3F0')
    area('rim', (8, 10, 11), (-1, 0, 3), 4, 1800, '#8FD3EA')

    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    sc.collection.objects.link(cam)
    sc.camera = cam
    aim = Vector(cfg['aim'])
    cam.data.lens = cfg['lens']
    cam.location = aim + Vector((*turn(0, -cfg['dist']), 0))
    cam.location.z = cfg['up']
    cam.rotation_euler = (aim - cam.location).to_track_quat('-Z', 'Y').to_euler()

    r = sc.render
    r.engine = 'BLENDER_EEVEE'
    sc.eevee.taa_render_samples = 24
    sc.eevee.shadow_ray_count, sc.eevee.shadow_step_count = 2, 6
    sc.eevee.use_raytracing = True
    w, h = cfg['size']
    r.resolution_x, r.resolution_y = (width, round(width * h / w / 2) * 2) if width else (w, h)
    r.image_settings.file_format = 'PNG'
    sc.view_settings.view_transform = 'Standard'
    os.makedirs(out, exist_ok=True)
    for f in (range(1, LAST + 1) if which == 'all' else map(int, which.split(','))):
        path = os.path.join(out, f'{f:03d}.png')
        if os.path.exists(path):
            continue
        rest = os.path.join(out, f'{LANDS + 7:03d}.png')
        if f > LANDS + 7 and os.path.exists(rest):   # nothing moves any more
            shutil.copy(rest, path)
            continue
        for pv, a in zip(pivots, frames[f - 1]):
            pv.rotation_euler = (0, a, 0)
        r.filepath = path
        bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    if '--' in sys.argv:
        a = sys.argv[sys.argv.index('--') + 1:]
        render(a[0], a[1], a[2] if len(a) > 2 else 'all', int(a[3]) if len(a) > 3 else 0)
    else:                                 # python3 hero-dominoes.py: the angles only, no Blender
        for n in (8, 7):
            fr = fall(n)[2]
            for f in range(1, LAST + 1, 6):
                print(n, f, [round(math.degrees(x)) for x in fr[f - 1]])
