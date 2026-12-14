#pragma once
#include <esp_camera.h>
#include <img_converters.h>
#include "ui.h"

namespace study {
struct Snapshot {
  uint8_t *data = nullptr;
  size_t size = 0;
  void clear() {
    if (data) { memset(data,0,size); free(data); }
    data=nullptr; size=0;
  }
  // The driver runs only while exposure settles and one frame is copied.
  const char *take(bool rotate, bool paired) {
    clear();
    if (!psramFound()) return STUDY_CAM ? "Нет PSRAM. Проверь версию ESP32-CAM и питание." :
                                          "Нет PSRAM. Нужна XIAO ESP32S3 Sense и OPI PSRAM.";
    camera_config_t c{};
    c.ledc_channel=LEDC_CHANNEL_0; c.ledc_timer=LEDC_TIMER_0;
#if STUDY_CAM
    c.pin_pwdn=cameraPwdn; c.pin_reset=-1;
    c.pin_xclk=0; c.pin_sccb_sda=26; c.pin_sccb_scl=27;
    c.pin_d0=5; c.pin_d1=18; c.pin_d2=19; c.pin_d3=21;
    c.pin_d4=36; c.pin_d5=39; c.pin_d6=34; c.pin_d7=35;
    c.pin_vsync=25; c.pin_href=23; c.pin_pclk=22;
#else
    c.pin_pwdn=-1; c.pin_reset=-1;
    c.pin_xclk=10; c.pin_sccb_sda=40; c.pin_sccb_scl=39;
    c.pin_d0=15; c.pin_d1=17; c.pin_d2=18; c.pin_d3=16;
    c.pin_d4=14; c.pin_d5=12; c.pin_d6=11; c.pin_d7=48;
    c.pin_vsync=38; c.pin_href=47; c.pin_pclk=13;
#endif
    c.xclk_freq_hz=20000000; c.pixel_format=PIXFORMAT_JPEG;
    c.frame_size=FRAMESIZE_UXGA; c.jpeg_quality=12;
    c.fb_count=1; c.fb_location=CAMERA_FB_IN_PSRAM; c.grab_mode=CAMERA_GRAB_WHEN_EMPTY;
    esp_err_t rc=esp_camera_init(&c);
    if (rc!=ESP_OK) {
      Serial.printf("CAM init 0x%x\n",(unsigned)rc);
#if STUDY_CAM
      digitalWrite(cameraPwdn,HIGH);
#endif
      return "Камера не запустилась. Отключи питание и проверь модуль и шлейф.";
    }
    sensor_t *s=esp_camera_sensor_get();
    if (s) {
      Serial.printf("CAM PID %04x\n",s->id.PID);
      const bool flip=s->id.PID==OV3660_PID;
      s->set_vflip(s,flip!=rotate);
      s->set_hmirror(s,rotate);
      if (flip) {s->set_brightness(s,1); s->set_saturation(s,-2);}
    }
    delay(300);
    const char *problem="Нет кадра. Проверь освещение и питание.";
    for (int n=0;n<4;++n) {
      camera_fb_t *fb=esp_camera_fb_get();
      if (!fb) break;
      if (n==3) {
        if (fb->len>maxJpeg) problem="Кадр больше 512 КиБ. Пересними одно задание.";
        else if (fb->width==1600 && fb->height==1200 && fb->len>4 && fb->format==PIXFORMAT_JPEG) {
          data=(uint8_t*)ps_malloc(fb->len);
          if (data) {size=fb->len; memcpy(data,fb->buf,size);}
          else problem="Нет памяти для фото. Перезагрузи плату.";
        }
      }
      esp_camera_fb_return(fb);
    }
    esp_camera_deinit();
#if STUDY_CAM
    digitalWrite(cameraPwdn,HIGH);
#endif
    if (!data) return problem;
    constexpr size_t bytes=200*150*2;
    auto *thumbnail=(uint8_t*)ps_calloc(1,bytes);
    bool ok=thumbnail && jpg2rgb565_bounded(data,size,thumbnail,bytes,JPG_SCALE_8X);
    if (ok) preview((uint16_t*)thumbnail,paired);
    free(thumbnail);
    if (!ok) {clear();return "Ошибка предпросмотра. Снимок удалён.";}
    return nullptr;
  }
};
} // namespace study
