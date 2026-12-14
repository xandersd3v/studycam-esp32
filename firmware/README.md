# Прошивки StudyCam

Выполняй команды в PowerShell из корня распакованного проекта. Установи Python и зависимости по [основной инструкции](../README.md). Прошивку выбирают по плате **и** экрану, затем отдельно настраивают сервер по USB.

| Вариант | Плата и экран | Образ | Аргумент для flash |
|---|---|---|---|
| A и D Mini | XIAO ESP32-S3 Sense, OLED SSD1306 | [studycam-oled.bin](../bin/studycam-oled.bin) | --board oled |
| B | XIAO ESP32-S3 Sense, Round Display | [studycam-round.bin](../bin/studycam-round.bin) | --board round |
| C | AI Thinker ESP32-CAM, OLED SSD1306 | [studycam-cam.bin](../bin/studycam-cam.bin) | --board cam |

**D Mini** использует образ A. Схема контактов XIAO и управление кнопкой совпадают. Прошивай по USB с отключённой батареей, укажи `oled` и проверь `STUDYCAM/1 oled demo display-ok psram-ok`. Проверь [схему D](../hardware/wiring.html#d) и [питание](../hardware/README.md#проверка-полярности-и-зарядки) перед подключением LiPo.

## Первый запуск C на ESP32-CAM

Нужна классическая **AI Thinker ESP32-CAM с OV2640, 4 МБ flash и PSRAM**, база ESP32-CAM-MB, USB-кабель с передачей данных, четырёхконтактный OLED SSD1306 I²C 128 × 64 с питанием 3,3 В и нормально разомкнутая кнопка. Перед монтажом отключи питание. Сверь надписи на базе и модуле, особенно контакты 5V и GND. В [компактной сборке C](../hardware/compact/README.md) провода припаиваются со стороны камеры. Дополнительные гребёнки увеличат толщину устройства.

| Вывод ESP32-CAM | Подключение |
|---|---|
| 3V3, GND | VCC и GND экрана. Подтяжки I²C должны идти к 3,3 В |
| GPIO13, GPIO14 | SDA и SCL экрана соответственно. Прошивка ищет адрес 0x3C или 0x3D |
| GPIO12, GND | Два контакта кнопки без внешней подтяжки |
| GPIO0 | Только загрузка и тактовый сигнал камеры. Оставь свободным при работе |
| USB на базе MB | 5 В от компьютера, после проверки можно подключить USB-пауэрбанк |

**Оставь слот microSD пустым.** Его линии используются для кнопки и дисплея. При сбросе GPIO12 должен оставаться в низком состоянии, от него зависит напряжение flash. Встроенная подтяжка вверх для кнопки включается программно после загрузки. Не подключай к GPIO12 модуль с собственной подтяжкой вверх. [Пояснение Espressif о GPIO12](https://docs.espressif.com/projects/esp-idf/en/stable/esp32/api-reference/peripherals/sd_pullup_requirements.html) и [выводы камеры в исходниках Espressif](https://github.com/espressif/arduino-esp32/blob/3.3.13/libraries/ESP32/examples/Camera/CameraWebServer/camera_pins.h#L171-L193).

Сначала подключи базу к компьютеру. Закрой монитор порта. Найди новый порт и замени COM5 в примерах. Команда flash заменит программу и настройки на этой плате.

~~~powershell
.\local\.venv\Scripts\python.exe tools\device.py list
.\local\.venv\Scripts\python.exe tools\device.py flash --board cam --port COM5
~~~

Если автоматическая загрузка не началась, запусти команду снова. Во время Connecting удерживай **IO0** на базе, нажми и отпусти **RST** и затем отпусти IO0. Если на базе нет IO0, отключи питание, временно замкни GPIO0 на GND, подключи USB и прошей. После записи отключи питание, **убери перемычку** и снова включи устройство. При необходимости нажми RST. [Режимы запуска ESP32](https://docs.espressif.com/projects/esptool/en/latest/esp32/advanced-topics/boot-mode-selection.html).

~~~powershell
.\local\.venv\Scripts\python.exe tools\device.py info --port COM5
~~~

Ожидается **STUDYCAM/1 cam demo display-ok psram-ok**. При display-error проверь питание OLED и порядок SDA/SCL. При psram-error проверь комплектацию и питание платы. Сделай пробный снимок кнопкой GPIO12. Второе короткое нажатие после предпросмотра откроет демонстрационный текст. Для отмены удерживай кнопку около секунды. После нескольких успешных снимков настрой сеть. Если устройство перезапускается при включении Wi-Fi, проверь кабель и источник 5 В. Используй только один источник питания одновременно.

## Облако на своём домене для A, B, C и D

Сначала настрой [российский сервер и реестр устройств](../ru-cloud/README.md). Нужен доступный с платы домен с доверенной цепочкой сертификатов HTTPS на порту 443. Замени example.ru на своё имя без протокола, пути и порта, а ID на точное имя из списка. Для кириллических доменов используй представление Punycode.

~~~powershell
.\local\.venv\Scripts\python.exe ru-cloud\devices.py list
.\local\.venv\Scripts\python.exe tools\device.py ru --host example.ru --port COM5 --device ID
.\local\.venv\Scripts\python.exe tools\device.py info --port COM5
~~~

Утилита спросит имя сети 2,4 ГГц и пароль, возьмёт токен выбранного устройства из ru-cloud/state/devices.json и отправит настройки по USB. Убедись, что домен принадлежит тебе. При подтверждении снимка на этот сервер отправятся фото и токен. У обоих облачных режимов в ответе info выводится **cloud**. Для поворота фото на 180° добавь --rotate к команде ru, local или cloud. Чтобы сменить сервер, выполни соответствующую команду заново. Прошивка сохранится. Подробности для [локального сервера](../local/README.md) и [Cloudflare Worker](../cloud/README.md) приведены отдельно.

## Сборка трёх вариантов из исходников

Использованы [Arduino CLI](https://arduino.github.io/arduino-cli/latest/installation/) 1.6.0 и [Arduino-ESP32](https://github.com/espressif/arduino-esp32/releases/tag/3.3.13) 3.3.13. Если уже есть другая версия пакета esp32 или свои модификации библиотек, установи зависимости в отдельном профиле Arduino. Используй Python 3.12 из основной инструкции. Команды ниже рассчитаны на Windows и Arduino CLI в PATH.

~~~powershell
$index = 'https://espressif.github.io/arduino-esp32/package_esp32_index.json'
arduino-cli core update-index --additional-urls $index
arduino-cli core install esp32:esp32@3.3.13 --additional-urls $index
arduino-cli lib update-index
arduino-cli lib install --no-deps 'Adafruit BusIO@1.17.4' 'Adafruit GFX Library@2.0.1' 'Adafruit SSD1306@2.5.18' 'Adafruit GC9A01A@1.2.0' 'ArduinoJson@7.4.3'
.\local\.venv\Scripts\python.exe tools\build.py
~~~

Скрипт создаёт временные каталоги, компилирует три варианта и проверяет идентификаторы чипов, хеши приложений и совпадение четырёх частей каждого объединённого образа. Затем обрезает заполнение 0xFF после приложения и сохраняет три файла в bin вместе с SHA-256. Плата для сборки не нужна. Даты, сведения о сборке и версии инструментов могут менять хеш при повторной компиляции. При ошибках из-за кириллицы выбери короткий путь к каталогу временных файлов и каталогу Arduino, содержащий только буквы ASCII.

Для разработки в Arduino IDE открой [StudyCam.ino](StudyCam/StudyCam.ino). В [board.h](StudyCam/board.h) оба флага по умолчанию равны 0. Параметры Arduino IDE и значения флагов приведены ниже.

| Параметр | A, B и D | C |
|---|---|---|
| Плата | XIAO_ESP32S3 | AI Thinker ESP32-CAM |
| STUDY_ROUND | 0 для A, 1 для B | 0 |
| STUDY_CAM | 0 | 1 |
| Flash | 8 MB | 4 MB, DIO, 40 MHz |
| PSRAM | OPI PSRAM | Включена профилем платы |
| USB Mode | Hardware CDC and JTAG | USB-UART через MB, 115200 бод |
| USB CDC On Boot | Enabled | Не используется |
| Partition Scheme | Default with spiffs (3MB APP/1.5MB SPIFFS), default_8MB | Huge APP (3MB No OTA/1MB SPIFFS), huge_app |

Для XIAO нужны обе настройки встроенного USB, поскольку у Round выводы D6/GPIO43 и D7/GPIO44 используются для подсветки и касания. У C связь с компьютером идёт через UART0 по GPIO1 и GPIO3. Оставь их для базы MB.

| Часть готового файла | Адрес в памяти |
|---|---|
| Загрузчик ESP32-S3 | 0x0000 |
| Загрузчик ESP32 у C | 0x1000, впереди 4096 байтов 0xFF |
| Таблица разделов | 0x8000 |
| Область настроек, при полной записи из bin сбрасывается | 0x9000 |
| Начальные данные OTA | 0xE000 |
| Приложение | 0x10000 |

Эти адреса приведены для проверки. Записывай один объединённый файл с адреса 0x0. Файл приложения из каталога Arduino с именем StudyCam.ino.bin не содержит загрузчика и разметки.

## Устройство программы

- [app.h](StudyCam/app.h) управляет меню, длительностью нажатия, подтверждением передачи и страницами. [ui.h](StudyCam/ui.h) отвечает за OLED, Round, сенсор и миниатюру.
- [capture.h](StudyCam/capture.h) задаёт GPIO камеры Sense или AI Thinker, запрашивает JPEG 1600 × 1200, пропускает три кадра для автоэкспозиции, копирует четвёртый в PSRAM, освобождает драйвер и декодирует миниатюру 200 × 150. Между снимками нет непрерывной записи.
- [config.h](StudyCam/config.h) принимает команды по USB со скоростью 115200 и хранит параметры в NVS. [Утилита USB](../tools/device.py) запрашивает INFO перед отправкой настроек, проверяет формат адреса, читает сертификат и токен из выбранного каталога state.
- [ask.h](StudyCam/ask.h) передаёт один подтверждённый JPEG по HTTPS. При локальном подключении проверяет сертификат по собственному центру сертификации и имени study.local, в облаке используется встроенный набор доверенных корней. Синхронизация часов по сети не требуется. В используемой конфигурации ESP32 проверка дат действия сертификатов отключена. Завершив запрос, плата отключает Wi-Fi.
- [http_reader.h](StudyCam/http_reader.h) принимает обычный текст UTF-8 с Content-Length или chunked. [layout.h](StudyCam/layout.h) переносит слова и преобразует символы в номера глифов. Для OLED отведено 4 строки по 21 знаку, для Round 6 строк по 16 знаков. Неизвестные символы заменяются вопросительным знаком.
- [font.h](StudyCam/font.h) содержит готовый растровый шрифт. Для повторной генерации распакуй font/6x10.bdf из [архива исходников](../licenses/sources.zip) и передай путь к нему как аргумент [make_font.py](../tools/make_font.py).

## Проверки на ПК

Из корня проекта выполни команды после установки зависимостей. Тест USB использует имитацию порта, временный реестр устройств и сверяет хеши трёх готовых файлов. Тесты облака используют имитацию модели. Тест локального сервера создаёт временный центр сертификации и не затрагивает рабочие ключи.

~~~powershell
.\local\.venv\Scripts\python.exe -m unittest discover -s tests
.\local\.venv\Scripts\python.exe -m unittest discover -s local
node --test cloud/worker.test.mjs
~~~

При наличии компилятора C++17 протестируй обработку ответов, доменных имён и кириллицы. Например, с MinGW в PowerShell выполни следующие команды.

~~~powershell
g++ -std=c++17 -Wall -Wextra tests/core.cpp -o "$env:TEMP\studycam-test.exe"
& "$env:TEMP\studycam-test.exe"
~~~

Порядок проверки реальной камеры описан в [главной инструкции](../README.md). Тест на ПК не проверяет физическую разводку, оптику, радиоканал и питание.
