"""Regenerate the embedded subset from X11 Misc Fixed 6x10, public domain."""
import re
from pathlib import Path
import sys

font = Path(sys.argv[1]).read_text('latin-1')
assert 'Public domain' in font and 'FONTBOUNDINGBOX 6 10 0 -2' in font
rows = {int(cp): bytes.fromhex(data) for cp, data in re.findall(
    r'ENCODING (\d+).*?BITMAP\n(.*?)ENDCHAR', font, re.S)}
extras = [ord(c) for c in 'Ёё°²³±×÷≤≥≠≈∞√πΔαβγδεθλμσφωΩ∑∫→←↑↓…№₽⁰¹⁴⁵⁶⁷⁸⁹·∂∈∉∩∪∠⊥⇒↔' if ord(c) in rows]
points = [*range(32,127), *range(0x410,0x450), *extras]
assert len(points) < 256 and all(len(rows[i]) == 10 for i in points)
result = ['#pragma once', '// X11 Misc Fixed 6x10, public domain. See tools/make_font.py.',
          '#include <stdint.h>', 'namespace study {',
          'constexpr uint16_t extraCodes[] = {' + ','.join(map(str, extras)) + '};',
          'constexpr uint8_t pixels[][10] = {']
for cp in points:
    result.append('  {' + ','.join(f'0x{x:02x}' for x in rows[cp]) + '},  // U+%04X' % cp)
result += ['};', '}  // namespace study', '']
(Path(__file__).resolve().parents[1] / 'firmware/StudyCam/font.h').write_text('\n'.join(result), encoding='utf8')
