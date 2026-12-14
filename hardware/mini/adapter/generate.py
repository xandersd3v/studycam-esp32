"""Generate the StudyCam D passive wiring adapter and a matching illustrated pin map."""
from pathlib import Path
from uuid import NAMESPACE_URL, uuid5

OUT = Path(__file__).resolve().parent
# Geometry in mm, measured from the front upper left corner of the 22 mm square.
ROWS = [3.38, 5.92, 8.46, 11, 13.54, 16.08]
NETS = ['', '3V3', 'SDA', 'SCL', 'GND', 'BTN']
PALETTE = ['', '#f4776e', '#4ed6bc', '#82caff', '#d9e4ed', '#c7a9ff']
PADS = {
    'J1': (2.5, [(0, 1, '3V3'), (1, 2, 'D4'), (2, 3, 'D5'), (3, 4, 'GND'), (5, 5, 'D1')]),
    'J2': (19.5, [(0, 1, '3V3'), (1, 2, 'SDA'), (2, 3, 'SCL'), (3, 4, 'GND')]),
    'J3': (19.5, [(4, 4, 'GND'), (5, 5, 'BTN')]),
}


def uid(key):
    return uuid5(NAMESPACE_URL, 'studycam-d/' + key)


def generate():
    pcb = ['''(kicad_pcb (version 20221018) (generator studycam)
  (general (thickness 0.8))
  (paper "A4")
  (layers
    (0 "F.Cu" signal)
    (31 "B.Cu" signal)
    (36 "B.SilkS" user "b.silkscreen")
    (37 "F.SilkS" user "f.silkscreen")
    (38 "B.Mask" user)
    (39 "F.Mask" user)
    (44 "Edge.Cuts" user)
  )
  (setup (pad_to_mask_clearance 0))''']
    for i, name in enumerate(NETS):
        pcb.append(f'  (net {i} "{name}")')
    pcb.append('  (gr_rect (start 100 100) (end 122 122) (stroke (width 0.05) (type default)) '
               f'(fill none) (layer "Edge.Cuts") (tstamp {uid("outline")}))')
    svg = ['''<svg xmlns="http://www.w3.org/2000/svg" width="900" height="940" viewBox="0 0 900 940" role="img" aria-labelledby="name desc">
<title id="name">Переходник StudyCam D Mini</title>
<desc id="desc">Вид сверху. J1 слева к XIAO. J2 справа к OLED. J3 справа внизу к кнопке. Батарея подключается к XIAO отдельно.</desc>
<rect width="900" height="940" fill="#f4f7fb"/>
<g font-family="Arial,sans-serif" text-anchor="middle" fill="#162742">
<text x="450" y="48" font-size="31" font-weight="700">StudyCam D Mini · 22 × 22 мм</text>
<text x="450" y="83" font-size="21">Вид со стороны маркировки · шаг 2,54 мм · отверстия Ø1 мм</text>
<g transform="translate(109 115) scale(31)">
<rect width="22" height="22" fill="#124e48" stroke="#163936" stroke-width="0.1"/>
''']

    def label(s, x, y, size=0.95):
        pcb.append(f'  (gr_text "{s}" (at {100+x:g} {100+y:g}) (layer "F.SilkS") '
                   f'(tstamp {uid(str((s,x,y)))}) (effects (font (size {size} {size}) (thickness 0.15))))')
        svg.append(f'<text x="{x}" y="{y+.35:g}" font-size="{size*1.1:g}" font-weight="bold" fill="white">{s}</text>')

    def trace(net, x1, y1, x2, y2):
        width = .55 if net in (1, 4) else .32
        pcb.append(f'  (segment (start {100+x1:g} {100+y1:g}) (end {100+x2:g} {100+y2:g}) '
                   f'(width {width}) (layer "F.Cu") (net {net}) (tstamp {uid(str((net,x1,y1,x2,y2)))}))')
        if y1 == y2:
            svg.append(f'<path d="M7.3 {y1} H14.7" stroke="{PALETTE[net]}" stroke-width="0.13"/>')
        else:
            svg.append(f'<path d="M{x1} {y1} V{y2}" stroke="{PALETTE[net]}" stroke-width="0.18"/>')

    for row, net, _ in PADS['J1'][1]:
        trace(net, 2.5, ROWS[row], 19.5, ROWS[row])
    trace(4, 19.5, ROWS[3], 19.5, ROWS[4])
    for ref, (x, pads) in PADS.items():
        y0 = ROWS[pads[0][0]]
        pcb.append(f'  (footprint "StudyCam_{ref}" (layer "F.Cu") (tstamp {uid(ref)}) '
                   f'(at {100+x:g} {100+y0:g}) (attr through_hole)')
        for kind, name, dy in [('reference', ref, -1.7), ('value', 'Wire', 1.7)]:
            pcb.append(f'    (fp_text {kind} "{name}" (at 0 {dy}) (layer "F.SilkS") hide '
                       f'(effects (font (size 0.8 0.8) (thickness 0.14))) (tstamp {uid(ref+kind)}))')
        for pin, (row, net, name) in enumerate(pads, 1):
            y = ROWS[row]
            shape = 'rect' if pin == 1 else 'circle'
            pcb.append(f'    (pad "{pin}" thru_hole {shape} (at 0 {y-y0:g}) (size 1.8 1.8) (drill 1) '
                       f'(layers "*.Cu" "*.Mask") (net {net} "{NETS[net]}") (tstamp {uid(ref+str(pin))}))')
            if pin == 1:
                svg.append(f'<rect x="{x-.9:g}" y="{y-.9:g}" width="1.8" height="1.8" fill="#fcd477"/>')
            else:
                svg.append(f'<circle cx="{x}" cy="{y}" r=".9" fill="#fcd477"/>')
            svg.append(f'<circle cx="{x}" cy="{y}" r=".5" fill="#12233a"/>')
        pcb.append('  )')
        for row, net, name in pads:
            label(name, 5.45 if ref == 'J1' else 16.55, ROWS[row])
    label('J1 XIAO', 4.45, 1.35, .85)
    label('J2 OLED', 17.55, 1.35, .85)
    label('J3 KEY', 11, 13.54, .85)
    label('StudyCam D', 11, 19.2, 1.25)
    pcb.append(')')
    svg.append('''</g>
<text x="450" y="840" font-size="23" font-weight="bold">J1 → XIAO   ·   J2 → OLED   ·   J3 → кнопка</text>
<text x="450" y="875" font-size="20">Между GND и D1 на J1 один шаг пропущен. Квадрат отмечает вывод 1.</text>
<text x="450" y="908" font-size="20">Линии показывают соединения. Питание LiPo идёт отдельно на BAT платы XIAO.</text>
</g></svg>''')
    for extension, lines in [('kicad_pcb', pcb), ('svg', svg)]:
        (OUT / ('StudyCam-D.' + extension)).write_text('\n'.join(lines) + '\n', encoding='utf-8', newline='\n')


if __name__ == '__main__':
    generate()
