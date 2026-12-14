#pragma once
#include "ask.h"
namespace study {
enum class View { Home, Check, Answer };
View view=View::Home;
Snapshot shot;
Pages pages;
int page=0;
bool solve=false, error=false, armed=false;
uint32_t reviewStart=0;
void home() {
  shot.clear(); view=View::Home; page=0; armed=false;
  card(cfg.ready() ? (cfg.cloud ? "Облако" : "Своя сеть") : "Демо без сети",
       solve ? "Решение" : "Подсказка","Нажми для фото","Держи для смены");
}
void answer(const char *text,bool problem) {
  shot.clear();
  view=View::Answer;error=problem;page=0;armed=false;
  pages.wrap(text,columns);
  if (!pages.count) pages.wrap("Ответ пуст.",columns);
  showPage(pages,0,error);
}
void act(bool held) {
  armed=false;
  if (view==View::Home) {
    if (held) {solve=!solve;home();return;}
    card("Камера","Снимаю...","Держи ровно","Фото в памяти платы");
    auto problem=shot.take(cfg.rotate,cfg.ready());
    if (problem) {answer(problem,true);return;}
    view=View::Check;reviewStart=millis();return;
  }
  if (view==View::Check) {
    if (held) {home();return;}
    if (!cfg.ready()) {
      answer("Демо без сети. Это пример текста, кадр удалён. Чтобы получить ответ ИИ, настрой сеть и сервер по USB. Для проверки шрифта: Ёж, 2² = 4, π, √9 = 3.",false);
    } else {
      String result;
      int code=ask(shot,solve,result);
      answer(result.c_str(),code!=200);
    }
    return;
  }
  if (held || pages.count<=rows) home();
  else {page=(page+1)%((pages.count+rows-1)/rows);showPage(pages,page,error);}
}
void begin() {
  Serial.setRxBufferSize(4096);Serial.begin(115200);
  delay(240);
  displayOK=initDisplay();
  loadConfig(); home();
}
void tick() {
  delay(16);
  if (configChanged()) home();
  if (!displayOK) return; // never capture without preview
  if (view==View::Check && millis()-reviewStart>=expireMs) home();
  static uint32_t changedAt=0,downAt=0;
  static bool raw=false,stable=false;
  bool now=pressed();
  if (raw!=now) {raw=now;changedAt=millis();}
  if (millis()-changedAt<32) return;
  if (!armed) {if (!raw) {armed=true;stable=false;} return;}
  if (stable==raw) return;
  stable=raw;
  if (stable) downAt=millis();
  else act(millis()-downAt>=holdMs);
}
} // namespace study
