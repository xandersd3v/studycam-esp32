#pragma once
#include <WiFi.h>
#include <NetworkClientSecure.h>
#include "http_reader.h"
#include "capture.h"
#include "config.h"
namespace study {
struct RadioOff { ~RadioOff() { WiFi.disconnect(true,false); WiFi.mode(WIFI_OFF); } };
// One confirmed request, no retries or redirects. Server trust is set via USB.
int ask(const Snapshot &photo,bool solve,String &out) {
  RadioOff off;
  card("Сеть","Ищу Wi-Fi","2,4 ГГц","До 18 секунд");
  WiFi.persistent(false); WiFi.mode(WIFI_STA); WiFi.setAutoReconnect(false);
  WiFi.begin(cfg.ssid.c_str(),cfg.pass.c_str());
  uint32_t start=millis();
  while (WiFi.status()!=WL_CONNECTED && millis()-start<18000) delay(60);
  if (WiFi.status()!=WL_CONNECTED) {
    out="Нет Wi-Fi. Проверь сеть 2,4 ГГц и пароль через USB."; return 0;
  }
  card("Связь",cfg.cloud ? "Облако" : "Компьютер","Проверяю TLS","Снимок в памяти");
  NetworkClientSecure tls;
  tls.setHandshakeTimeout(15);
  tls.setTimeout(12000);
  bool ok;
  if (cfg.cloud) {
    tls.useBuiltinCACertBundle();
    ok=tls.connect(cfg.host.c_str(),443,12000);
  } else {
    IPAddress ip; ip.fromString(cfg.host);
    ok=tls.connect(ip,8443,"study.local",cfg.ca.c_str(),nullptr,nullptr);
  }
  if (!ok) {
    out=cfg.cloud ? "Нет связи с облаком. Проверь интернет, домен и сертификат." :
                   "Нет связи с ПК. Проверь IP, сервер, порт 8443 и ключи. Нужна общая сеть.";
    return 0;
  }
  String req="POST /ask HTTP/1.1\r\nHost: ";
  req+=cfg.cloud ? cfg.host : String("study.local:8443");
  req+="\r\nContent-Type: image/jpeg\r\nAccept: text/plain\r\nAccept-Encoding: identity\r\nAuthorization: Bearer ";
  req+=cfg.token; req+="\r\nX-Study-Mode: "; req+=solve ? "solve" : "hint";
  req+="\r\nConnection: close\r\nContent-Length: "; req+=String(photo.size); req+="\r\n\r\n";
  card("Передача","Отправляю кадр",solve ? "Решение" : "Подсказка",cfg.cloud ? "Облако" : "Локальная сеть");
  auto sendAll=[&](const uint8_t *bytes,size_t remaining) {
    while (remaining) {
      size_t sent=tls.write(bytes,remaining>4096 ? 4096 : remaining);
      if (!sent || sent>remaining) return false;
      bytes+=sent; remaining-=sent;
    }
    return true;
  };
  if (!sendAll((const uint8_t*)req.c_str(),req.length()) || !sendAll(photo.data,photo.size)) {
    out="Передача прервана. Проверь сеть.";return 0;
  }
  card("Обработка","Жду ответ",cfg.cloud ? "Облако" : "Компьютер","До 110 секунд");
  start=millis();
  auto reader=[&]() -> int {
    while (millis()-start<110000) {
      if (tls.available()>0) return tls.read();
      if (!tls.connected() || WiFi.status()!=WL_CONNECTED) return -1;
      delay(10);
    }
    return -1;
  };
  static char body[1801];
  body[0]=0;
  int code=readReply(reader,body,sizeof(body));
  tls.stop();
  if (code<0) {out="Нет полного ответа. Проверь сервер и время обработки.";return 0;}
  out=body; out.trim();
  if (code!=200) out=String("HTTP ")+String(code)+". "+out;
  if (!out.length()) {out="Пустой ответ. Пересними задание.";return 0;}
  return code;
}
} // namespace study
