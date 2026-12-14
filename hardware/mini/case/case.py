"""StudyCam D Mini, millimetres. Run with --check to inspect the binary STLs without CAD libraries."""
import argparse
from collections import Counter, defaultdict
from dataclasses import dataclass
from math import dist, isfinite
from pathlib import Path
from struct import Struct, unpack_from

OUT = Path(__file__).resolve().parent


@dataclass(frozen=True)
class Dimensions:
    # Maximum cell envelope incl. protection, factory wrapping and tolerance.
    cell: tuple = (35.0, 41.0, 7.8)
    cell_side_gap: float = 1.5
    cell_pad: float = 0.5
    cell_top_gap: float = 2.7
    wall: float = 2.0
    floor: float = 2.0
    cover: float = 2.0
    corner: float = 3.0
    port_w: float = 16.0
    port_r: float = 0.8
    port_x: float = 0.0  # Shift the lower cable exit to match the actual pair of wires.
    display: tuple = (27.3, 26.8, 5.0)
    key: tuple = (6.0, 6.0, 4.3)
    camera: tuple = (17.8, 21.0, 15.0)
    adapter: tuple = (22.0, 22.0, 0.8)
    screen_y: float = 17.5  # Centres measured down from the USB edge.
    key_y: float = 39.0
    adapter_y: float = 35.0
    gap: float = 0.5
    strip: float = 1.5   # Insulating support and adhesive, combined.
    stop_w: float = 1.8
    stop_h: float = 2.3

    @property
    def width(self):
        return self.cell[0] + 2 * (self.wall + self.cell_side_gap)

    @property
    def height(self):
        return self.cell[1] + 2 * (self.wall + self.cell_side_gap)

    @property
    def depth(self):
        return self.floor + self.cell[2] + self.cell_pad + self.cell_top_gap

    @property
    def envelope(self):
        return (self.width, self.height, self.depth + self.cover + 2*self.strip
                + max(self.display[2], self.key[2]) + max(self.camera[2], self.adapter[2]))

    def validate(self):
        require(self.floor >= 2 and self.wall >= 2 and self.cover >= 2, "Check insulation walls")
        require(self.cell_side_gap >= 1.5 and self.cell_top_gap >= 2.7, "Insufficient battery clearance")
        require(0 <= self.cell_pad <= 0.5 and self.port_r * 2 < self.wall, "Pad or port radius")
        require(self.wall < self.corner <= self.wall + self.cell_side_gap, "Check internal corner radius")
        require(5 <= self.port_w < self.cell[0]-4, "Wire exit too narrow or wide")
        require(abs(self.port_x) + self.port_w/2 + self.port_r < self.width/2-self.corner, "Exit hits corner")
        require(self.strip < self.stop_h < self.strip + min(self.display[2], self.key[2]), "Stop height")
        require(self.screen_y-self.display[1]/2 >= 3, "No space for OLED leads")
        require(self.adapter_y-self.adapter[1]/2-self.camera[1] >= 2, "Keep space for rear wires")
        require(self.adapter_y+self.adapter[1]/2 <= self.height-2, "Rear board overhangs")
        require(self.screen_y+self.display[1]/2+2*(self.stop_w+self.gap) < self.key_y-self.key[1]/2,
                "Button and screen stops overlap")
        require(self.key_y+self.key[1]/2+self.stop_w+self.gap < self.height, "Button outside cover")
        require(self.display[0]/2 + self.gap + self.stop_w + 3 < self.width/2, "Leave room for tape")


def require(condition, message):
    if not condition:
        raise ValueError(message)


def build(p):
    import cadquery as cq

    w, h, d, t = p.width, p.height, p.depth, p.wall
    # CAD coordinates have the origin at the centre of the back, +Y towards USB, +Z towards OLED.
    def block(x, y, z, sx, sy, sz, radius=0):
        obj = cq.Workplane("XY").box(sx, sy, sz, centered=(True, True, False))
        if radius:
            obj = obj.edges("|Z").fillet(radius)
        return obj.translate((x, h/2 - y, z))

    tray = block(0, h/2, 0, w, h, d, p.corner)
    tray = tray.cut(block(0, h/2, p.floor, w-2*t, h-2*t, d, p.corner-t))
    tray = tray.cut(block(p.port_x, h-t/2, p.floor, p.port_w, t+4, d))
    # Round both entry and exit of the open cable notch. No trapped support material.
    ends = tray.edges("|Z").filter(lambda e: abs(abs(e.Center().x-p.port_x) - p.port_w/2) < 1e-5)
    require(ends.size() == 4, "Cable port edges")
    tray = ends.fillet(p.port_r)
    lip = tray.edges("|X").filter(lambda e: abs(e.Center().y+h/2) < 1e-5
                                  and abs(e.Center().z-p.floor) < 1e-5)
    require(lip.size() == 1, "Bottom of cable exit")
    tray = lip.fillet(p.port_r)
    tray = tray.faces("<Z").edges().chamfer(0.35)
    lid = block(0, h/2, 0, w, h, p.cover, p.corner)
    # The top of the display and both sides of the switch remain open for wiring.
    def fence(x, y, a, b):
        post = block(x, y, p.cover, a, b, p.stop_h, min(0.65, a/3, b/3))
        return post.faces(">Z").edges().chamfer(0.25)

    offset = p.gap + p.stop_w/2
    for sign in (-1, 1):
        for y in (-7, 7):
            lid = lid.union(fence(sign*(p.display[0]/2+offset), p.screen_y+y, p.stop_w, 6))
        lid = lid.union(fence(sign*8, p.screen_y+p.display[1]/2+offset, 6, p.stop_w))
        lid = lid.union(fence(0, p.key_y+sign*(p.key[1]/2+offset), p.key[0]+1, p.stop_w))
    tray, lid = tray.val(), lid.val()
    front = lid.translate((0, 0, d))
    cell = block(0, h/2, p.floor+p.cell_pad, *p.cell).val()
    require(abs(front.distance(cell) - p.cell_top_gap) < 1e-5, "Cell to lid distance")
    require(tray.intersect(front).Volume() < 1e-6, "Housing collision")
    require(tray.intersect(cell).Volume() < 1e-6, "Cell collision")
    # Check maximum envelope and the entire lateral margin above the tray floor.
    clearance = block(0, h/2, p.floor, w-2*t, h-2*t, d-p.floor, p.corner-t).val()
    require(tray.intersect(clearance).Volume() < 1e-5, "Obstruction inside cell bay")
    for size, y in ((p.display, p.screen_y), (p.key, p.key_y)):
        part = block(0, y, d+p.cover+p.strip, *size).val()
        require(abs(front.distance(part) - p.gap) < 1e-5, "Guide clearance")
    assembly = cq.Assembly(name="StudyCam_D")
    for name, shape, assembled, color in (("tray", tray, tray, "slategray"), ("lid", lid, front, "gainsboro")):
        require(shape.isValid() and len(shape.Solids()) == 1, name + " CAD solid")
        require(shape.exportStl(str(OUT / (name + ".stl")), tolerance=0.015,
                                angularTolerance=0.15, relative=False), name + " STL export")
        assembly.add(assembled, name=name, color=cq.Color(color))
    assembly.export(str(OUT/"studycam-d.step"), exportType="STEP")
    return tray.Volume(), lid.Volume()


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
    require(len(seen) == len(neighbors) and len(seen)-len(directed)//2+count == 2, "STL topology")
    lo, hi = [tuple(fn(v[i] for v in seen) for i in range(3)) for fn in (min, max)]
    require(abs(lo[2]) < 1e-4 and dist(sub(hi, lo), size) < 1e-4, "STL bounds")
    require(volume > 0, "Inverted STL")
    if cad_volume:
        require(abs(volume/cad_volume-1) < 0.001, "STL volume differs from CAD")
    print(f"{path.name}: {count} faces, closed, 1 shell, {size} mm, {volume:.1f} mm^3")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Inspect existing files only")
    args = parser.parse_args()
    p = Dimensions()
    p.validate()
    tray_v, lid_v = (None, None) if args.check else build(p)
    audit(OUT/"tray.stl", (p.width, p.height, p.depth), tray_v)
    audit(OUT/"lid.stl", (p.width, p.height, p.cover+p.stop_h), lid_v)
    print(f"Envelope before wiring: {p.envelope} mm")
