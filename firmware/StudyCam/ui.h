#pragma once
#include "board.h"
#include "layout.h"
#include <Wire.h>
#include <SPI.h>
#include <Adafruit_GFX.h>
#if STUDY_ROUND
#include <Adafruit_GC9A01A.h>
#else
#include <Adafruit_SSD1306.h>
#endif

namespace study {
#if STUDY_ROUND
Adafruit_GC9A01A tft(D1,D3,-1);
GFXcanvas16 *screen = nullptr;
constexpr uint16_t ink=0xf7bf, paper=0x0844, accent=0x4fd7, warm=0xfdc8;
#else
Adafruit_SSD1306 oled(128,64,&Wire,-1);
Adafruit_SSD1306 *screen=&oled;
constexpr uint16_t ink=1, paper=0, accent=1, warm=1;
#endif
bool displayOK=false;

bool initDisplay() {
#if STUDY_CAM
  // GPIO0 clocks the OV2640. Never poll it as a button on the AI Thinker.
  pinMode(cameraPwdn,OUTPUT); digitalWrite(cameraPwdn,HIGH);
#else
  pinMode(0,INPUT_PULLUP);
  pinMode(21,OUTPUT); digitalWrite(21,HIGH); // Sense SD deselected
#endif
  if (!Wire.begin(displaySda,displayScl,400000)) return false;
#if STUDY_ROUND
  pinMode(D2,OUTPUT); digitalWrite(D2,HIGH); // Round SD deselected
  pinMode(D7,INPUT_PULLUP);
  pinMode(D6,OUTPUT); digitalWrite(D6,HIGH);
  SPI.begin(D8,D9,D10,-1);
  tft.begin(20000000);
  tft.setRotation(0);
  tft.invertDisplay(true);
  screen = new GFXcanvas16(width,height);
  return screen && screen->getBuffer();
#else
  pinMode(buttonPin,INPUT_PULLUP); // GPIO12 on AI Thinker, only after boot
  for (uint8_t addr : {0x3c,0x3d}) {
    Wire.beginTransmission(addr);
    if (!Wire.endTransmission()) return oled.begin(SSD1306_SWITCHCAPVCC,addr,false,false);
  }
  return false;
#endif
}
void present() {
#if STUDY_ROUND
  tft.drawRGBBitmap(0,0,screen->getBuffer(),width,height);
#else
  oled.display();
#endif
}
void drawRun(int x, int y, const uint8_t *s, int n, int zoom, uint16_t color) {
  for (int i=0; i<n; ++i) {
    for (int r=0; r<10; ++r) {
      uint8_t bits=pixels[s[i]][r];
      for (int c=0; c<6; ++c) if (bits & (128>>c)) {
        screen->fillRect(x+(i*6+c)*zoom,y+r*zoom,zoom,zoom,color);
      }
    }
  }
}
void center(const char *s, int y, int zoom=1, uint16_t color=ink) {
  uint8_t run[40]; int n=0;
  while (*s && n<width/(zoom*6)) run[n++]=nextGlyph(s);
  drawRun((width-n*6*zoom)/2,y,run,n,zoom,color);
}
void card(const char *title,const char *line1,const char *line2,const char *note) {
  if (!displayOK) return;
  screen->fillScreen(paper);
#if STUDY_ROUND
  screen->drawCircle(120,120,116,accent);
  center(title,45,2,accent);
  screen->drawFastHLine(62,78,116,accent);
  center(line1,97,2);
  center(line2,126,2);
  center(note,175,1,warm);
#else
  center(title,0);
  screen->drawFastHLine(8,12,112,ink);
  center(line1,18); center(line2,32); center(note,51);
#endif
  present();
}
void showPage(const Pages &p,int page,bool error) {
  char number[48];
  snprintf(number,sizeof(number),"%s %d/%d",error ? "Ошибка" : "Разбор",page+1,(p.count+rows-1)/rows);
  screen->fillScreen(paper);
  center(number,roundPanel ? 27 : 0,1,error ? warm : accent);
  for (int r=0; r<rows && r+page*rows<p.count; ++r) {
    int i=r+page*rows;
    drawRun(roundPanel ? 24 : 1,(roundPanel ? 55 : 13)+r*(roundPanel ? 22 : 10),
            p.text+p.start[i],p.length[i],roundPanel ? 2 : 1,ink);
  }
  center(p.count<=rows ? "Нажми для выхода" : "Дальше / держи: выход",roundPanel ? 197 : 54,1,accent);
  present();
}
// The full 4:3 frame fits inside the circular glass, including all corners.
void preview(const uint16_t *image, bool paired) {
  screen->fillScreen(paper);
  constexpr int w = roundPanel ? 176 : 68, h = w*3/4;
  const int top = roundPanel ? 53 : 0;
  for (int y=0; y<h; ++y) for (int x=0; x<w; ++x) {
    const uint16_t c = image[(y*150/h)*200 + x*200/w];
#if STUDY_ROUND
    screen->drawPixel((width-w)/2+x,top+y,c);
#else
    const int luma = ((c>>11)*3 + ((c>>5)&63)*3 + (c&31));
    if (luma > 145) screen->drawPixel((width-w)/2+x,top+y,ink);
#endif
  }
  if (roundPanel) center("Проверь кадр",26,1,accent);
  center(paired ? "Отправить / отмена" : "Демо / отмена",roundPanel ? 200 : 54,1,warm);
  present();
}
bool pressed() {
#if !STUDY_CAM
  if (digitalRead(0)==LOW) return true;
#endif
#if STUDY_ROUND
  // Only read when CHSC6X signals a touch. Bridge short gaps in the IRQ.
  static uint32_t lastPoint=0;
  static bool touched=false;
  bool active=digitalRead(D7)==LOW;
  if (!active) {delay(1);active=digitalRead(D7)==LOW;}
  if (active && Wire.requestFrom(uint8_t(0x2e),size_t(5)) == 5) {
    uint8_t buf[5]; Wire.readBytes(buf,5);
    if (buf[0] == 1 && buf[2]<240 && buf[4]<240) {
      touched=true; lastPoint=millis();
    }
  }
  if (millis()-lastPoint>60) touched=false;
  return touched;
#else
  return digitalRead(buttonPin)==LOW;
#endif
}
} // namespace study
