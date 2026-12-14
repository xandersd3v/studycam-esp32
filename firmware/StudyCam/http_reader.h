#pragma once
#include <ctype.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
namespace study {
// Reader() yields the next byte, or -1 on timeout or EOF. Bound both the
// header and the body. Support Content-Length and HTTP/1.1 chunked transfer.
template <class Reader> int readReply(Reader &read, char *body, size_t capacity) {
  size_t budget=12288;
  char line[1024];
  auto getLine = [&]() {
    size_t n=0;
    while (budget && n<sizeof(line)-1) {
      --budget;
      int c=read();
      if (c<=0) return false;
      if (c=='\n') {line[n]=0;return true;}
      if (c!='\r') line[n++]=(char)c;
    }
    return false;
  };
  int code=0;
  if (!getLine() || sscanf(line,"HTTP/1.%*d %d",&code)!=1 || code<200 || code>599) return -1;
  bool chunked=false,plain=false,hasLength=false;
  unsigned long size=0;
  for (;;) {
    if (!getLine()) return -1;
    if (!line[0]) break;
    for (char *c=line;*c;++c) *c=(char)tolower((unsigned char)*c);
    char *value=strchr(line,':');
    if (!value) return -1;
    *value++=0;
    while (*value==' ' || *value=='\t') ++value;
    char *tail=value+strlen(value);
    while (tail>value && (tail[-1]==' ' || tail[-1]=='\t')) *--tail=0;
    if (!strcmp(line,"content-length")) {
      char *end;
      if (hasLength || !isdigit((unsigned char)*value)) return -1;
      size=strtoul(value,&end,10);
      if (*end) return -1;
      hasLength=true;
    } else if (!strcmp(line,"transfer-encoding")) {
      if (chunked || strcmp(value,"chunked")) return -1;
      chunked=true;
    } else if (!strcmp(line,"content-type")) {
      plain=!strncmp(value,"text/plain",10) && (!value[10] || value[10]==';');
    }
  }
  if (!plain || chunked==hasLength) return code==200 ? -1 : code;
  size_t n=0;
  do {
    if (chunked) {
      if (!getLine() || !isxdigit((unsigned char)line[0])) return -1;
      char *end;
      size=strtoul(line,&end,16);
      if (*end && *end!=';') return -1;
      if (!size) {
        do {
          if (!getLine() || (line[0] && !strchr(line,':'))) return -1;
        } while (line[0]);
        break;
      }
    }
    if (size >= capacity-n) return -1;
    for (unsigned long i=0;i<size;++i) {
      int value=read();
      if (value<=0) return -1;
      body[n++]=(char)value;
    }
    if (chunked && (read()!='\r' || read()!='\n')) return -1;
  } while (chunked);
  body[n]=0;
  return code;
}
} // namespace study
