#pragma once
#include <stddef.h>

namespace study {
// ASCII DNS names (including punycode). The USB utility supplies the TLS host
// verbatim, without a port, URL, path, trailing dot or IP literal.
inline bool validDomain(const char *host) {
  size_t label=0, i=0;
  bool dotted=false, hasLetter=false;
  for (; host[i]; ++i) {
    if (i>=253) return false;
    char c=host[i];
    if (c=='.') {
      if (!label || host[i-1]=='-') return false;
      dotted=true; hasLetter=false; label=0;
      continue;
    }
    if ((c>='a' && c<='z') || (c>='A' && c<='Z')) hasLetter=true;
    else if (!(c>='0' && c<='9') && (c!='-' || !label)) return false;
    if (++label>63) return false;
  }
  return dotted && hasLetter && label && host[i-1]!='-';
}
} // namespace study
