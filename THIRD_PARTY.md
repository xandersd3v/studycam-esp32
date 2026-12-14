# Сторонние компоненты StudyCam

В прошивках для XIAO ESP32S3 и ESP32-CAM используются Arduino-ESP32 и сторонние библиотеки. При передаче готовых прошивок сохраните этот документ, каталог `licenses/`, [исходники приложения](firmware/StudyCam/) и [инструкции по сборке](firmware/README.md). Условия ниже относятся к указанным компонентам. Они не задают общую лицензию авторского кода проекта.

## Исходники и повторная сборка

[Архив исходников](licenses/sources.zip) содержит использованные исходные файлы ядра Arduino-ESP32, описание платы, библиотеки Wire, SPI, WiFi, Network, NetworkClientSecure и Preferences, пять внешних библиотек и исходный шрифт. В архиве сохранён заголовок `libraries/Adafruit_SSD1306/splash.h`. Полные пакеты платформы и инструментов устанавливаются отдельно по инструкции сборки.

Прошивки статически скомпонованы с библиотеками под [GNU LGPL 2.1 или более поздней версии](licenses/LGPL-2.1.txt). Получатель может изменять приложение для собственного использования, выполнять обратную разработку для отладки этих изменений и пересобирать приложение с изменённой библиотекой. При дальнейшем распространении соблюдайте условия § 6 LGPL 2.1. Сохраняйте доступ к соответствующим исходникам и материалам для повторной компоновки. [Уведомления авторов Arduino](licenses/Arduino-notices.txt) включают также условия отдельных файлов под MIT и Apache 2.0.

| Компонент и исходники | Применение | Условия и уведомления |
|---|---|---|
| [Arduino-ESP32 3.3.13](https://github.com/espressif/arduino-esp32/tree/3.3.13) | Все макеты | [LGPL 2.1+](licenses/LGPL-2.1.txt), [уведомления](licenses/Arduino-notices.txt) |
| [Adafruit GFX 2.0.1](https://github.com/adafruit/Adafruit-GFX-Library/tree/2.0.1) | Графика | [BSD 2-Clause](licenses/Adafruit.txt) |
| [Adafruit BusIO 1.17.4](https://github.com/adafruit/Adafruit_BusIO/tree/1.17.4) | Шины дисплеев | [MIT](licenses/Adafruit.txt) |
| [Adafruit SSD1306 2.5.18](https://github.com/adafruit/Adafruit_SSD1306/tree/2.5.18) | OLED | [BSD 3-Clause](licenses/Adafruit.txt) |
| [Adafruit GC9A01A 1.2.0](https://github.com/adafruit/Adafruit_GC9A01A/tree/1.2.0) | Круглый TFT | [BSD и уведомления из заголовков](licenses/Adafruit.txt) |
| [ArduinoJson 7.4.3](https://github.com/bblanchon/ArduinoJson/tree/v7.4.3) | Конфигурация | [MIT](licenses/ArduinoJson.txt) |

## Компоненты Espressif

Пакеты сборки — [ядро 3.3.13](https://github.com/espressif/arduino-esp32/releases/download/3.3.13/esp32-core-3.3.13.zip), [библиотеки ESP32](https://github.com/espressif/arduino-esp32/releases/download/3.3.13/esp32-libs-3.3.13.zip) и [библиотеки ESP32-S3 3.3.13](https://github.com/espressif/arduino-esp32/releases/download/3.3.13/esp32s3-libs-3.3.13.zip). По данным `versions.txt` оба пакета библиотек основаны на [ESP-IDF release/v5.5, a45de8ccca1](https://github.com/espressif/esp-idf/tree/a45de8ccca14543ede6e6342f1e16931a9c601ac). Основная лицензия ESP-IDF — [Apache 2.0](licenses/Apache-2.0.txt). Для отдельных компонентов действуют собственные условия.

- [Уведомления компонентов ESP-IDF](licenses/ESP-IDF-notices.txt) охватывают FreeRTOS, Xtensa, lwIP, wpa_supplicant, protobuf-c, cJSON, micro-ecc, TLSF, TJpgDec и драйверы датчиков OpenMV. В пакет входят [esp_jpeg 1.3.2](https://github.com/espressif/idf-extra-components/tree/master/esp_jpeg) и [esp32-camera](https://github.com/espressif/esp32-camera). Для драйвера камеры поставщик не указал отдельную версию.
- [Mbed TLS](https://github.com/espressif/mbedtls/tree/2b96dd8eebe880f304c69976b3c2fa0c5100cbb6) допускает выбор [Apache 2.0 или GPL 2.0+](licenses/Mbed-TLS.txt). В этой сборке используется вариант Apache 2.0. Исходный [набор корневых сертификатов Mozilla](https://github.com/espressif/esp-idf/blob/a45de8ccca14543ede6e6342f1e16931a9c601ac/components/mbedtls/esp_crt_bundle/cacrt_all.pem) доступен в дереве ESP-IDF. Приложен текст [MPL 2.0](licenses/MPL-2.0.txt).
- Системные библиотеки компилятора Xtensa GCC 14.4.0 сопровождают [исключение GCC Runtime Library Exception и GPLv3](licenses/GCC-runtime.txt), а также [уведомления Newlib и libgloss](licenses/Newlib.txt).

## Шрифт интерфейса

[X11 Misc Fixed 6×10](https://github.com/olikraus/u8g2/blob/ae801fc34a2735fce67345dc7f3ee2aa37100479/tools/font/bdf/6x10.bdf) находится в общественном достоянии. Оригинальное уведомление в `font/6x10.bdf` — `Public domain terminal emulator font.  Share and enjoy.` [Генератор](tools/make_font.py) выбирает нужные символы и записывает их в [font.h](firmware/StudyCam/font.h). Библиотека U8g2 в прошивку не включена.

Модели ИИ, облачные сервисы и устанавливаемые отдельно инструменты имеют собственные условия использования. Веса моделей в комплект не входят.

## Браузерный интерфейс

Файлы в site/vendor поставляются с проектом и загружаются локально. Сайт использует [Three.js 0.160.1](https://www.npmjs.com/package/three/v/0.160.1) по [лицензии MIT](licenses/Three.txt), [значки Lucide 1.91.0](https://www.npmjs.com/package/@lucide/icons/v/1.91.0) с [уведомлением ISC и MIT](licenses/Lucide.txt) и [Inter Variable, пакет 5.3.2](https://www.npmjs.com/package/@fontsource-variable/inter/v/5.3.2) по [SIL OFL 1.1](licenses/Inter.txt). В симулятор включены пиксельные знаки из font.h, описанные выше.
