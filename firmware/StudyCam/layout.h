#pragma once
#include <stdint.h>
#include <stddef.h>
#include <string.h>
#include "font.h"

namespace study {
// A glyph index fits into one byte, regardless of UTF-8 length.
inline uint8_t glyph(uint32_t code) {
  if (code >= 32 && code <= 126) return code - 32;
  if (code >= 0x410 && code <= 0x44f) return 95 + code - 0x410;
  if (code == 0x2013 || code == 0x2014 || code == 0x2212) return '-' - 32;
  if (code == 0x201c || code == 0x201d || code == 0xab || code == 0xbb) return '"' - 32;
  if (code == 0xa0 || code < 32) return 0;
  for (size_t i=0; i<sizeof(extraCodes)/sizeof(*extraCodes); ++i) {
    if (code == extraCodes[i]) return 159+i;
  }
  return '?' - 32;
}
inline uint8_t nextGlyph(const char *&p) {
  uint8_t first = uint8_t(*p++);
  if (first < 128) return glyph(first);
  int rest = first >= 0xf0 ? 3 : first >= 0xe0 ? 2 : first >= 0xc0 ? 1 : 0;
  if (!rest || first > 0xf4) return glyph('?');
  uint32_t cp = first & (0x3f >> rest);
  while (rest--) {
    if ((*p & 0xc0) != 0x80) return glyph('?');
    cp = (cp << 6) | (*p++ & 0x3f);
  }
  return glyph(cp);
}
struct Pages {
  uint8_t text[608]{};
  uint16_t start[100]{};
  uint8_t length[100]{};
  int count = 0;
  void wrap(const char *src, int cols) {
    int n = 0;
    while (*src && n < 604) {
      auto g = nextGlyph(src);
      if (g || (n && text[n-1])) text[n++] = g;
    }
    if (*src) for (int i=0; i<3; ++i) text[n++] = glyph('.');
    while (n && !text[n-1]) --n;
    count = 0;
    int i = 0;
    while (i < n && count < 100) {
      int end = i + cols < n ? i + cols : n;
      if (end < n && text[end]) {
        int word = end;
        while (word > i && text[word]) --word;
        if (word > i) end = word;
      }
      start[count] = i;
      length[count++] = end-i;
      i = end;
      while (i<n && !text[i]) ++i;
    }
  }
};
}  // namespace study
