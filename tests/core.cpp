// Host tests. From the project root, compile with c++ -std=c++17 tests/core.cpp -o core-test
#include "../firmware/StudyCam/layout.h"
#include "../firmware/StudyCam/http_reader.h"
#include "../firmware/StudyCam/domain.h"

static int failed = 0;
#define CHECK(expr) do { if (!(expr)) { \
  fprintf(stderr, "core.cpp:%d: %s\n", __LINE__, #expr); ++failed; \
} } while (0)

static void testGlyphs() {
  using namespace study;
  static_assert(sizeof(pixels)/sizeof(*pixels) == 159 + sizeof(extraCodes)/sizeof(*extraCodes));
  const char *p = u8" A~АЯаяЁё√π≤±→«—»🙂!";
  const uint32_t expected[] = {' ', 'A', '~', 0x410, 0x42f, 0x430, 0x44f, 0x401, 0x451,
                               0x221a, 0x3c0, 0x2264, 0xb1, 0x2192, '"', '-', '"', '?', '!'};
  for (auto cp : expected) {
    if (!*p) { CHECK(*p); break; }
    CHECK(nextGlyph(p) == glyph(cp));
    if (cp != '?') CHECK(glyph(cp) != glyph('?'));
  }
  CHECK(!*p);
  CHECK(glyph(0x410) == 95 && glyph(0x44f) == 158);
  for (size_t i = 0; i < sizeof(extraCodes)/sizeof(*extraCodes); ++i)
    CHECK(glyph(extraCodes[i]) == 159 + i);
  p = "\x80\xd0!\xe2\x82";
  CHECK(nextGlyph(p) == glyph('?'));
  CHECK(nextGlyph(p) == glyph('?'));
  CHECK(nextGlyph(p) == glyph('!'));
  CHECK(nextGlyph(p) == glyph('?') && !*p);
}

static void testWrap(int cols) {
  using namespace study;
  Pages pages;
  pages.wrap(u8"  \tА\r\n\u00a0  Б  ", cols);
  CHECK(pages.count == 1 && pages.start[0] == 0 && pages.length[0] == 3);
  CHECK(pages.text[0] == glyph(0x410) && !pages.text[1] && pages.text[2] == glyph(0x411));
  pages.wrap(" \t \n ", cols);
  CHECK(pages.count == 0);
  pages.wrap("", cols);
  CHECK(pages.count == 0);

  char input[1201] = {};
  memset(input, 'a', cols);
  strcpy(input + cols, " abc");
  pages.wrap(input, cols);
  CHECK(pages.count == 2 && pages.length[0] == cols);
  CHECK(pages.start[1] == cols + 1 && pages.length[1] == 3);
  strcpy(input + cols - 2, " abc");
  pages.wrap(input, cols);
  CHECK(pages.count == 2 && pages.length[0] == cols - 2);
  CHECK(pages.start[1] == cols - 1 && pages.length[1] == 3);

  for (int i = 0; i < 600; ++i) memcpy(input + 2*i, u8"Я", 2);
  pages.wrap(input, cols);
  CHECK(pages.count == (600 + cols - 1)/cols);
  for (int i = 0; i < pages.count; ++i) {
    CHECK(pages.start[i] == i*cols);
    CHECK(pages.length[i] == (i + 1 == pages.count ? 600 - i*cols : cols));
  }
  for (int i = 0; i < 600; ++i) CHECK(pages.text[i] == glyph(0x42f));

  // Repeated short words leave unused columns on each line. No word may be lost.
  const int step = cols/2 + 2;
  for (int i = 0; i < 600; ++i) input[i] = (i+1)%step ? 'X' : ' ';
  input[600] = 0;
  pages.wrap(input, cols);
  CHECK(pages.count == (600 + step - 1)/step);
  for (int i = 0; i < pages.count; ++i) {
    CHECK(pages.start[i] == i*step);
    CHECK(pages.length[i] == (600 - i*step < step ? 600 - i*step : step - 1));
  }
  memset(input, 'b', 610);
  input[610] = 0;
  pages.wrap(input, cols);
  CHECK(pages.count == (607 + cols - 1)/cols);
  CHECK(pages.text[603] == glyph('b'));
  for (int i = 604; i < 607; ++i) CHECK(pages.text[i] == glyph('.'));
}

#define OK "HTTP/1.1 200 OK\r\n"
#define TEXT_TYPE "Content-Type: text/plain; charset=utf-8\r\n"
#define CHUNKED "Transfer-Encoding: chunked\r\n"
#define EMPTY "Content-Length: 0\r\n\r\n"

// Simulate EOF or a timeout at any byte. The extra byte is a guard after the buffer.
static char body[1802];
static int parse(const char *wire, size_t capacity = 1801, size_t bytes = SIZE_MAX) {
  if (bytes == SIZE_MAX) bytes = strlen(wire);
  size_t pos = 0;
  auto read = [&]() -> int { return pos < bytes ? (unsigned char)wire[pos++] : -1; };
  memset(body, '!', sizeof(body));
  body[0] = 0;
  int status = study::readReply(read, body, capacity);
  CHECK(body[capacity] == '!');
  return status;
}

static void testHttp() {
  const char fixed[] = OK "cOnTent-Type:\tTEXT/PLAIN; Charset=UTF-8\r\nContent-Length: 2 \t\r\n\r\nЯ";
  const char chunks[] = OK TEXT_TYPE CHUNKED "\r\n1\r\n\xd0\r\n1;part=2\r\n\xaf\r\n0\r\nX-End: ok\r\n\r\n";
  const char *examples[] = {fixed, chunks};
  for (auto wire : examples) {
    CHECK(parse(wire, 3) == 200 && memcmp(body, u8"Я", 3) == 0);
    CHECK(parse(wire, 2) == -1);
    for (size_t cut = 0; cut < strlen(wire); ++cut) CHECK(parse(wire, 3, cut) == -1);
  }
  CHECK(parse(OK TEXT_TYPE EMPTY, 1) == 200 && !*body);
  CHECK(parse(OK TEXT_TYPE CHUNKED "\r\n0\r\n\r\n", 1) == 200 && !*body);
  CHECK(parse("HTTP/1.0 401 Unauthorized\r\n" TEXT_TYPE "Content-Length: 3\r\n\r\nbad") == 401);
  CHECK(memcmp(body, "bad", 4) == 0);
  CHECK(parse("HTTP/1.1 503 Busy\r\nContent-Type: text/html\r\n\r\n<html>") == 503 && !*body);

  const char *invalid[] = {
    "HTTP/1.1 600 Invalid\r\n" TEXT_TYPE EMPTY, "garbage\r\n" TEXT_TYPE EMPTY,
    OK EMPTY, OK "Content-Type: text/plainXYZ\r\n" EMPTY, OK TEXT_TYPE "\r\n",
    OK TEXT_TYPE "Content-Length: 0\r\n" EMPTY, OK TEXT_TYPE CHUNKED EMPTY,
    OK TEXT_TYPE "Content-Length: -1\r\n\r\n", OK TEXT_TYPE "Content-Length: 1x\r\n\r\nA",
    OK TEXT_TYPE CHUNKED CHUNKED "\r\n0\r\n\r\n", OK TEXT_TYPE CHUNKED "\r\n0\r\n",
    OK TEXT_TYPE CHUNKED "\r\nZ\r\n", OK TEXT_TYPE CHUNKED "\r\n1\r\na\n0\r\n\r\n",
    OK TEXT_TYPE CHUNKED "\r\n0\r\ninvalid trailer\r\n\r\n"
  };
  for (auto wire : invalid) {
    if (parse(wire) != -1) { fprintf(stderr, "Unexpectedly accepted %s\n", wire); ++failed; }
  }
  const char nul[] = OK TEXT_TYPE "Content-Length: 3\r\n\r\nA\0B";
  CHECK(parse(nul, 4, sizeof(nul)-1) == -1);
  char wire[14000];
  int n = snprintf(wire, sizeof(wire), OK TEXT_TYPE "Content-Length: 1800\r\n\r\n");
  memset(wire+n, 'A', 1800);
  wire[n+1800] = 0;
  CHECK(parse(wire) == 200 && body[1799] == 'A' && body[1800] == 0);
  CHECK(parse(wire, 1800) == -1);
  snprintf(wire, sizeof(wire), OK TEXT_TYPE "X-Long: %01100d\r\n" EMPTY, 0);
  CHECK(parse(wire) == -1);
  strcpy(wire, OK TEXT_TYPE);
  for (int i = 0; i < 1300; ++i) strcat(wire, "X: 12345\r\n");
  strcat(wire, EMPTY);
  CHECK(parse(wire) == -1);
}

static void testDomain() {
  const char *valid[] = {"example.ru", "a.b.workers.dev", "x-1.s3.example.org", "xn--e1afmkfd.xn--p1ai"};
  const char *invalid[] = {"", "localhost", "https://example.ru", "exam_ple.ru", "a..b.ru", "a.ru/ask",
                           "a.ru:443", "1.2.3.4", ".ru", "-a.ru", "a-.ru", "a.ru-", "a.ru.", "a.ru\r\nX"};
  for (auto s : valid) CHECK(study::validDomain(s));
  for (auto s : invalid) CHECK(!study::validDomain(s));
  char name[255];
  memset(name, 'a', 253);
  name[63] = name[127] = name[191] = '.';
  name[253] = 0;
  CHECK(study::validDomain(name));
  name[253] = 'a'; name[254] = 0;
  CHECK(!study::validDomain(name));
  name[63] = 'a'; name[64] = '.'; name[253] = 0;
  CHECK(!study::validDomain(name));
}

int main() {
  testGlyphs();
  testWrap(16);
  testWrap(21);
  testHttp();
  testDomain();
  printf("StudyCam layout, HTTP and domain tests: %d failure(s)\n", failed);
  return failed != 0;
}
