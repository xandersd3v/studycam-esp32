#pragma once
#include <Preferences.h>
#include <ArduinoJson.h>
#include "board.h"
#include "domain.h"
namespace study {
struct Settings {
  String ssid,pass,host,ca,token;
  bool cloud=false,rotate=false;
  bool ready() const { return token.length()==48; }
  bool parse(const String &data) {
    JsonDocument doc;
    if (deserializeJson(doc,data)) return false;
    ssid=doc["ssid"] | ""; pass=doc["pass"] | ""; host=doc["host"] | "";
    ca=doc["ca"] | ""; token=doc["token"] | "";
    cloud=doc["cloud"] | false; rotate=doc["rotate"] | false;
    if (!ssid.length() || ssid.length()>32 || pass.length()<8 || pass.length()>63 ||
        !host.length() || !ready()) return false;
    for (char c : token) if (!(c>='0' && c<='9') && !(c>='a' && c<='f')) return false;
    if (cloud) return ca.isEmpty() && validDomain(host.c_str());
    for (char c : host) if (!(c>='0' && c<='9') && c!='.') return false;
    IPAddress ip;
    return ip.fromString(host) && ip.type()==IPv4 && ca.startsWith("-----BEGIN CERTIFICATE-----") &&
           ca.indexOf("-----END CERTIFICATE-----")>0 && ca.length()<=1300;
  }
};
Settings cfg;
Preferences prefs;
bool prefsOK=false;
void loadConfig() {
  prefsOK=prefs.begin("studycam",false);
  if (prefsOK && prefs.isKey("cfg")) {
    Settings temp;
    if (temp.parse(prefs.getString("cfg",""))) cfg=temp;
  }
}
// USB only. Never echo Wi-Fi passwords or the pairing token.
bool handleCommand(const String &line) {
  if (line=="INFO") {
    Serial.printf("STUDYCAM/1 %s %s %s %s\n",boardName,
      cfg.ready() ? (cfg.cloud ? "cloud" : "local") : "demo",
      displayOK ? "display-ok" : "display-error",psramFound() ? "psram-ok" : "psram-error");
  } else if (line=="CLEAR") {
    if (!prefsOK || !prefs.clear()) Serial.println("ERR NVS");
    else {cfg=Settings{}; Serial.println("OK CLEARED");return true;}
  } else if (line.startsWith("SET ")) {
    String data=line.substring(4);
    Settings temp;
    if (!temp.parse(data)) Serial.println("ERR CONFIG");
    else if (!prefsOK || !prefs.putString("cfg",data)) Serial.println("ERR NVS");
    else {cfg=temp;Serial.println("OK SAVED");return true;}
  } else if (line.length()) Serial.println("ERR COMMAND");
  return false;
}
bool configChanged() {
  static String line;
  static bool over=false;
  while (Serial.available()) {
    int c=Serial.read();
    if (c<0) break;
    if (c=='\n') {
      bool changed=false;
      if (over) Serial.println("ERR LENGTH");
      else changed=handleCommand(line);
      line="";over=false;
      if (changed) return true;
    } else if (c!='\r' && !over) {
      if (line.length()>=2048) over=true;
      else line+=char(c);
    }
  }
  return false;
}
} // namespace study
