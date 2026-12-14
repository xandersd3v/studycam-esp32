"""StudyCam C adhesive carrier. All dimensions in mm. No packages required for --check."""
import argparse
from collections import Counter, defaultdict
from dataclasses import dataclass
from math import dist, hypot, isfinite
from pathlib import Path
from struct import Struct, unpack_from

OUT = Path(__file__).resolve().parent


def require(condition, message):
    if not condition:
        raise ValueError(message)


@dataclass(frozen=True)
class Dimensions:
    # View from display side. Origin at centre of plate underside, USB at -Y.
    width: float = 32.0
    height: float = 44.0
    radius: float = 2.5
    plate: float = 2.0
    display: tuple = (27.3, 26.8, 5.0)
    display_y: float = 6.0
    key: tuple = (6.0, 6.0, 4.3)
    key_y: float = -14.2
    clearance: float = 0.5
    guide_h: float = 2.4
    guide_w: float = 1.5
    key_guide_w: float = 1.2
    # Wires enter from the back through a rounded window below the OLED solder row.
    window: tuple = (14.0, 3.6)
    row_inset: float = 1.4
    key_notches: tuple = (4.0, 5.0)
    usb_notch: tuple = (15.0, 2.6)
    usb_x: float = 0.0
    # Thicknesses include both adhesive layers. Do not stack pads on solder joints.
    front_pad: float = 1.5
    rear_pad: float = 4.0
    rear_pad_xy: tuple = (6.0, 10.0)
    # Estimated stack, not measured. The PCB gap is face to face, not pitch.
    mb: tuple = (27.0, 40.0, 1.6)
    cam: tuple = (27.0, 40.5, 1.6)
    board_gap: float = 10.5
    lens: float = 8.0
    rear_solder: float = 3.0

    @property
    def window_y(self):
        return self.display_y + self.display[1]/2 - self.row_inset

    @property
    def size(self):
        return self.width, self.height, self.plate + self.guide_h

    @property
    def stack(self):
        return (self.lens + self.cam[2] + self.board_gap + self.mb[2] + self.rear_pad
                + self.plate + self.front_pad + max(self.display[2], self.key[2]))

    def guides(self):
        dw, dh, _ = self.display
        kw, kh, _ = self.key
        for side in (-1, 1):
            x = side*(dw/2 + self.clearance + self.guide_w/2)
            for row in (-1, 1):
                yield (x, self.display_y + row*7, self.guide_w, 6)
                y = self.display_y + row*(dh/2 + self.clearance + self.guide_w/2)
                yield (side*10, y, 5, self.guide_w)
            y = self.key_y + side*(kh/2 + self.clearance + self.key_guide_w/2)
            yield (0, y, kw+1, self.key_guide_w)

    def validate(self):
        require(self.plate >= 1.6 and self.clearance >= 0.4, 'Plate or guide clearance')
        require(self.front_pad+0.5 <= self.guide_h < self.front_pad+min(self.display[2], self.key[2]),
                'Guides must overlap the component edges')
        require(self.rear_pad >= self.rear_solder + 1.0, 'Keep 1 mm clear above MB solder joints')
        require(self.display[0] <= self.width and self.cam[0] <= self.width and self.mb[0] <= self.width
                and max(self.cam[1], self.mb[1]) <= self.height, 'Check board revision or enlarge plate')
        require(self.window_y + self.window[1]/2 <= self.height/2-1.5, 'Weak upper window rim')
        require(self.window[0] >= 12 and self.window[1] >= 3, 'OLED wire access')
        guides = list(self.guides())
        for i, (x, y, a, b) in enumerate(guides):
            for xx, yy, aa, bb in guides[:i]:
                require(abs(x-xx) > (a+aa)/2+0.25 or abs(y-yy) > (b+bb)/2+0.25, 'Guide overlap')
        require(self.key_y-self.key[1]/2-self.clearance-self.key_guide_w >
                -self.height/2+self.usb_notch[1]+0.25, 'USB cutout under button guide')
        require(self.usb_notch[1] >= (self.height-self.mb[1])/2+0.5, 'USB face behind plate')
        require(self.usb_notch[0] >= 14 and abs(self.usb_x)+self.usb_notch[0]/2 < self.width/2-self.radius-1,
                'USB notch too narrow or offset')
        require(2*self.rear_pad_xy[0]+5 <= self.mb[0] and 2*self.rear_pad_xy[1]+5 <= self.mb[1]
                and min(self.rear_pad_xy)>2.5, 'Rear pad position')


def export_assembly(p, carrier, box):
    """A coloured dimensional mock-up. Only the carrier is an actual print model."""
    import cadquery as cq

    assy = cq.Assembly(name='StudyCam_C_envelope')
    parts = []

    def add(name, part, color):
        shape = part.val() if isinstance(part, cq.Workplane) else part
        require(len(shape.Solids()) == 1 and shape.isValid(), name + ' geometry')
        parts.append(shape)
        assy.add(shape, name=name, color=cq.Color(*color))

    def disk(y, z, radius, height):
        return cq.Workplane('XY').circle(radius).extrude(height).translate((0, y, z))

    shell, dark, metal = (0.78, 0.84, 0.92), (0.028, 0.042, 0.060), (0.64, 0.70, 0.73)
    pad, glass = (0.36, 0.52, 0.66), (0.015, 0.085, 0.14)
    mb_z = -p.rear_pad-p.mb[2]
    cam_z = mb_z-p.board_gap-p.cam[2]
    front_z = p.plate+p.front_pad
    add('Carrier', carrier, shell)
    add('ESP32_CAM_MB', box(0, 0, mb_z, *p.mb, 0.7), (0.035, 0.13, 0.17))
    add('ESP32_CAM', box(0, 0, cam_z, *p.cam, 1.0), (0.025, 0.06, 0.10))
    for side, x in (('L', -1), ('R', 1)):
        add('Header_'+side, box(x*11.43, -6.53, cam_z+p.cam[2], 2.85, 20.32, p.board_gap, 0.18), dark)
        for end, y in (('upper', 1), ('lower', -1)):
            add('MB_pad_'+side+'_'+end, box(x*p.rear_pad_xy[0], y*p.rear_pad_xy[1],
                                          -p.rear_pad, 5, 5, p.rear_pad), pad)
        add('OLED_pad_'+side, box(x*9, p.display_y-1, p.plate, 4, 12, p.front_pad), pad)
    # The USB socket is on the header side of the MB, opening in the -Y direction.
    usb_y = -p.mb[1]/2+1.9
    usb = box(p.usb_x, usb_y, mb_z-3, 7.8, 5.8, 3, 0.35)
    mouth = box(p.usb_x, usb_y-1.4, mb_z-2.45, 6.6, 4.2, 1.9)
    add('Micro_USB', usb.cut(mouth), metal)
    add('OV2640_mount', box(0, -0.3, cam_z-0.5*p.lens, 8.35, 8.35, 0.5*p.lens, 0.55), dark)
    add('OV2640_barrel', disk(-0.3, cam_z-0.96*p.lens, 4.0, 0.46*p.lens), (0.11, 0.14, 0.18))
    add('OV2640_glass', disk(-0.3, cam_z-p.lens, 2.85, 0.04*p.lens), glass)
    dw, dh, dz = p.display
    add('OLED_PCB', box(0, p.display_y, front_z, dw, dh, 1.1, 0.7), (0.03, 0.24, 0.63))
    add('OLED_panel', box(0, p.display_y-0.65, front_z+1.1, dw-1.6, dh-9.86, dz-1.1, 0.45), glass)
    add('Key_pad', box(0, p.key_y, p.plate, 5, 5, p.front_pad), pad)
    add('Key_body', box(0, p.key_y, front_z, *p.key[:2], p.key[2]-1, 0.35), metal)
    add('Key_cap', disk(p.key_y, front_z+p.key[2]-1, 1.75, 1), dark)

    path = str(OUT/'assembly.step')
    assy.export(path, exportType='STEP')
    imported = cq.importers.importStep(path).solids().vals()
    require(len(imported) == len(parts) and all(s.isValid() for s in imported), 'Assembly STEP topology')
    require(abs(sum(s.Volume() for s in imported)-sum(s.Volume() for s in parts)) < 1e-4,
            'Assembly volume after reimport')
    bounds = cq.Compound.makeCompound(imported).BoundingBox()
    require(dist((bounds.xlen, bounds.ylen, bounds.zlen), (p.width, p.height, p.stack)) < 1e-5
            and abs(bounds.zmin-(cam_z-p.lens)) < 1e-5, 'Assembly STEP envelope')
    for i, body in enumerate(imported):
        for other in imported[:i]:
            if body.distance(other) < 1e-6:
                require(body.intersect(other).Volume() < 1e-6, 'Assembly collision after reimport')
    print(f'assembly.step: {len(imported)} solid bodies, {bounds.xlen:.2f} x {bounds.ylen:.2f} x '
          f'{bounds.zlen:.2f} mm, no volumetric overlaps')


def build(p, assembly_only=False):
    import cadquery as cq

    def box(x, y, z, sx, sy, sz, r=0):
        obj = cq.Workplane('XY').box(sx, sy, sz, centered=(True, True, False))
        if r:
            obj = obj.edges('|Z').fillet(r)
        return obj.translate((x, y, z))

    w, h, t = p.width, p.height, p.plate
    plate = box(0, 0, 0, w, h, t, p.radius)
    # Make open cutouts longer than needed. Fillet both the throat and the outer edges.
    for sign in (-1, 1):
        depth, span = p.key_notches
        plate = plate.cut(box(sign*(w/2-depth/2+1), p.key_y, -1, depth+2, span, t+2))
    uw, ud = p.usb_notch
    plate = plate.cut(box(p.usb_x, -h/2+ud/2-1, -1, uw, ud+2, t+2))
    corners = plate.edges('|Z').filter(lambda e: abs(abs(e.Center().x-p.usb_x)-uw/2) < 1e-6
                                       or abs(abs(e.Center().y-p.key_y)-span/2) < 1e-6)
    require(corners.size() == 12, 'Check notch positions')
    plate = corners.fillet(0.8)
    plate = plate.cut(box(0, p.window_y, -1, *p.window, t+2, 1.0))
    plate = plate.faces('<Z').edges().chamfer(0.2)
    base = plate.val()

    def seat(x, y, sx, sy, z):
        # Require full contact area below a guide or adhesive pad.
        probe = box(x, y, z, sx, sy, 0.1).val()
        require(abs(base.intersect(probe).Volume()-sx*sy*0.1)<1e-6, 'Seat intersects an opening')

    for x, y, sx, sy in p.guides():
        seat(x, y, sx, sy, t-0.1)
        post = box(x, y, t, sx, sy, p.guide_h, 0.4).faces('>Z').edges().chamfer(0.2)
        plate = plate.union(post)
    shape = plate.val()
    require(shape.isValid() and len(shape.Solids()) == 1, 'Carrier must be one valid solid')

    for dims, y in ((p.display, p.display_y), (p.key, p.key_y)):
        envelope = box(0, y, t+p.front_pad, *dims).val()
        require(abs(shape.distance(envelope)-p.clearance)<1e-6, 'Check component fit')
    for sx in (-1, 1):
        for sy in (-1, 1):
            seat(sx*p.rear_pad_xy[0], sy*p.rear_pad_xy[1], 5, 5, 0)
    for x, y, a, b, dims, centre in [(-9, p.display_y-1, 4, 12, p.display, p.display_y),
                                      (9, p.display_y-1, 4, 12, p.display, p.display_y),
                                      (0, p.key_y, 5, 5, p.key, p.key_y)]:
        seat(x, y, a, b, t-0.1)
        require(abs(x)+a/2 <= dims[0]/2 and abs(y-centre)+b/2 <= dims[1]/2, 'Pad overhang')
        require(shape.intersect(box(x, y, t, a, b, p.front_pad).val()).Volume()<1e-6,
                'Pad overlaps guide')
    # Straight go/no-go gauges. Actual wire bends and USB overmould must be checked in hand.
    for x, y, a, b in [(0, p.window_y, 11, 2.6), (p.usb_x, -h/2, 12, 2*(ud-0.2)),
                       (w/2-1, p.key_y, 5, 3), (-w/2+1, p.key_y, 5, 3)]:
        gauge = box(x, y, -0.1, a, b, t+p.guide_h+0.2).val()
        require(shape.intersect(gauge).Volume()<1e-6, 'Wire or USB gauge blocked')
    solder = box(0, 0, -p.rear_pad, *p.mb[:2], p.rear_solder).val()
    require(shape.distance(solder) >= 1-1e-6, 'MB solder clearance')

    step = str(OUT/'studycam-c.step')
    if not assembly_only:
        require(shape.exportStl(str(OUT/'carrier.stl'), tolerance=0.015, angularTolerance=0.15,
                                relative=False), 'STL export')
        cq.exporters.export(shape, step)
    imported = cq.importers.importStep(step).solids().vals()
    require(len(imported) == 1 and imported[0].isValid(), 'STEP topology')
    bounds = imported[0].BoundingBox()
    require(dist((bounds.xlen, bounds.ylen, bounds.zlen), p.size) < 1e-5
            and abs(imported[0].Volume()-shape.Volume()) < 1e-4, 'STEP geometry')
    print('STEP: single valid solid after reimport')
    export_assembly(p, imported[0], box)
    return shape.Volume()


def sub(a, b):
    return tuple(x-y for x, y in zip(a, b))


def cross(v, w):
    return (v[1]*w[2]-v[2]*w[1], v[2]*w[0]-v[0]*w[2], v[0]*w[1]-v[1]*w[0])


def dot(v, w):
    return sum(x*y for x, y in zip(v, w))


def audit(path, size, cad_volume=None):
    """Validate actual binary STL bytes. No vertex welding or hole repairs are applied."""
    data = path.read_bytes()
    count = unpack_from("<I", data, 80)[0]
    record = Struct("<12fH")
    require(len(data) == 84+count*record.size and count > 0, "STL length")
    directed = Counter()
    neighbors = defaultdict(set)
    volume = 0
    for values in record.iter_unpack(data[84:]):
        require(all(isfinite(n) for n in values), "Non-finite STL value")
        a, b, c = values[3:6], values[6:9], values[9:12]
        n = cross(sub(b, a), sub(c, a))
        require(dot(n, n) > 1e-15 and dot(values[:3], n) > 0, "Degenerate or flipped triangle")
        volume += dot(a, cross(b, c))/6
        for x, y in ((a,b), (b,c), (c,a)):
            directed[(x,y)] += 1
            neighbors[x].add(y)
    require(all(n == 1 and directed[(b,a)] == 1 for (a,b), n in directed.items()), "Open edge or non-manifold STL")
    seen, pending = set(), {next(iter(neighbors))}
    while pending:
        a = pending.pop()
        seen.add(a)
        pending.update(neighbors[a]-seen)
    require(len(seen) == len(neighbors) and len(seen)-len(directed)//2+count == 0, "STL topology (one OLED wiring window expected)")
    lo, hi = [tuple(fn(v[i] for v in seen) for i in range(3)) for fn in (min, max)]
    require(abs(lo[2]) < 1e-4 and dist(sub(hi, lo), size) < 1e-4, "STL bounds")
    require(volume > 0, "Inverted STL")
    if cad_volume:
        require(abs(volume/cad_volume-1) < 0.001, "STL volume differs from CAD")
    print(f"{path.name}: {count} faces, closed, 1 shell, {size} mm, {volume:.1f} mm^3")


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--check', action='store_true', help='Verify existing STL without CAD dependencies')
    mode.add_argument('--assembly-only', action='store_true', help='Reuse existing carrier STEP and keep STL')
    args = parser.parse_args()
    params = Dimensions()
    params.validate()
    volume = None if args.check else build(params, args.assembly_only)
    audit(OUT/'carrier.stl', params.size, volume)
    print(f'Bounding rectangle diagonal {hypot(params.width, params.height):.1f} mm')
    print(f'Estimated total thickness {params.stack:.1f} mm without wire loops or cable')
