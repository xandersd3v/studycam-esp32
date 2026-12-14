# StudyCam через сервер в России и Yandex AI Studio

Устройство посылает один JPEG по HTTPS на ваш домен. На VPS в России Caddy завершает TLS, Python проверяет токен и передаёт снимок в российский API Yandex AI Studio. Модель **Qwen3.6-35B-A3B** принимает изображение и текст в одном запросе. На ESP хранится только собственный токен устройства. Ключ Яндекса остаётся на VPS.

Для проверки без камеры, домена и расходов начните с раздела 1. Для работы с платой потребуется доступный из интернета домен и публичный сертификат. Для реальных ответов ИИ потребуются платёжный аккаунт и API-ключ. В комплекте нет активных ключей, работающего VPS или оплаченных запросов.

## 1. Проверка на компьютере без обращения к Яндексу

Команды PowerShell выполняйте из корня распакованного проекта. Проверено на Python 3.12. Если для проекта уже есть виртуальное окружение, можно использовать его.

```powershell
python -m pip install -r ru-cloud/requirements.txt
python ru-cloud/devices.py add cam01
python ru-cloud/server.py --mock
```

В другом окне из того же каталога выполните проверку. Она сама рисует уравнение на белом фоне и отправляет JPEG на 127.0.0.1.

```powershell
python ru-cloud/probe.py cam01 --mode hint
python ru-cloud/probe.py cam01 --mode solve
python -m unittest discover -s ru-cloud -p test_server.py -v
```

Ожидается ответ `200 Проверка без ИИ. Подсказка. Получен JPEG 640x360.` Для второго запроса появится слово «Решение». Остановите сервер сочетанием Ctrl+C. Этот режим слушает только компьютер. Тесты используют временные реестры и локальный имитатор API, доступ к облаку им не нужен.

## 2. Домен и VPS

Возьмите VPS в российском дата-центре с Linux, SSH, Python 3.10+ и [Docker Engine с Compose](https://docs.docker.com/engine/install/ubuntu/). Подойдёт отдельный пользователь Linux с доступом к Docker. В примерах это `admin`. Замените `server.example.ru` на свой домен во всех командах, включая настройки платы. Направьте DNS-запись A на публичный IPv4 VPS. Добавляйте AAAA только при работающем IPv6. Откройте входящие TCP 80 и 443. Для SSH оставьте доступ со своего адреса. Порт 8080 не публикуется.

В PowerShell на доверенном компьютере перенесите только файлы сервера. Если раздел 1 пропущен, сначала создайте `cam01` командой `python ru-cloud/devices.py add cam01`.

```powershell
ssh admin@server.example.ru 'mkdir -p ~/ru-cloud && chmod 700 ~/ru-cloud'
scp ru-cloud/server.py ru-cloud/devices.py ru-cloud/requirements.txt ru-cloud/compose.yaml ru-cloud/Dockerfile ru-cloud/.dockerignore ru-cloud/Caddyfile ru-cloud/settings.example admin@server.example.ru:ru-cloud/
python ru-cloud/devices.py push admin@server.example.ru
ssh admin@server.example.ru
```

При первом соединении сверьте отпечаток сервера с данными хостинга. Команда `push` **полностью заменяет** реестр на сервере копией с компьютера. Используйте один основной компьютер для всех изменений. Реестр передаётся через стандартный ввод SSH, токены не выводятся в консоль.

Дальше выполните в Bash на VPS. Сначала запускаем проверочный режим без API-ключа.

```bash
cd ~/ru-cloud
umask 077
cp -n settings.example .env
sed -i 's/^SITE=.*/SITE=server.example.ru/' .env
printf '\nPUID=%s\nPGID=%s\n' "$(id -u)" "$(id -g)" >> .env
docker compose config --quiet
docker compose up -d --build
docker compose ps
```

Задайте действительное имя сайта в строке `SITE=`. При смене пользователя обновите `PUID` и `PGID`. API должен иметь доступ на чтение к закрытому каталогу `state`. Настройка рассчитана на обычный Docker Engine без переназначения пользовательских идентификаторов. Caddy автоматически получит [доверенный сертификат](https://caddyserver.com/docs/automatic-https) и сохранит его в постоянном томе. При первом старте выдача сертификата может занять время.

С компьютера проверьте публичный HTTPS до включения оплаты.

```powershell
curl.exe --fail https://server.example.ru/health
python ru-cloud/probe.py cam01 --host server.example.ru
```

Успешная проверка вернёт `mock` и ответ с размерами JPEG. Если сертификат ещё не готов, на VPS проверьте DNS, доступность портов и `docker compose logs --tail 40 caddy`. Не отключайте проверку TLS на плате.

## 3. Настройка платы по USB

После установки [прошивки](../firmware/README.md) и зависимостей из корневого `requirements.txt` выполните на компьютере следующие команды. Вместо COM5 используйте свой порт.

```powershell
python tools/device.py list
python tools/device.py ru --host server.example.ru --port COM5 --device cam01
```

Введите имя сети 2,4 ГГц и пароль по запросу. Укажите домен без схемы, пути и порта. Снимите лист с тестовым примером и подтвердите отправку. Пока включён `mock`, дисплей покажет размеры кадра. После перехода на реальный API повторно настраивать плату не придётся.

## 4. Подключение модели

1. В [Yandex AI Studio](https://aistudio.yandex.ru/) выберите каталог в российском облаке с активным платёжным аккаунтом. Сохраните идентификатор каталога. Проверьте [тарифы](https://aistudio.yandex.ru/ru/docs/ai-studio/pricing) и настройте уведомления о бюджете.
2. Создайте отдельный сервисный аккаунт с ролью `ai.languageModels.user` на этот каталог. В консоли Yandex Cloud откройте IAM → Сервисные аккаунты, выберите созданный аккаунт и выпустите [API-ключ](https://aistudio.yandex.ru/ru/docs/ai-studio/operations/get-api-key) с областью `yc.ai.languageModels.execute`. Не вводите ключ в команды, прошивку, переписку или репозиторий.
3. В Bash на VPS введите идентификатор каталога и секретный ключ по приглашениям. Ключ запрашивается без отображения. Вставляйте только значение ключа. Убедитесь, что VPS и проект принадлежат вам.

```bash
cd ~/ru-cloud
umask 077
read -r -p 'Folder ID > ' folder
read -r -s -p 'API key > ' key
printf '\n'
printf '%s' "$key" > state/yandex.key
unset key
chmod 600 state/yandex.key
sed -i "s/^YANDEX_FOLDER_ID=.*/YANDEX_FOLDER_ID=$folder/;s/^AI_MODE=.*/AI_MODE=yandex/" .env
docker compose up -d --force-recreate api
docker compose ps
```

После запуска `GET /health` вернёт `ready`. Это признак загрузки настроек. Валидность ключа и доступ к модели проверяются при первом реальном запросе. Следующая команда **может привести к списанию средств за один запрос**. Для примера `2x + 6 = 14` ожидается решение `x = 4`.

```powershell
python ru-cloud/probe.py cam01 --host server.example.ru --mode solve --live
```

При смене ключа повторите действия раздела 4 и отзовите старый ключ у провайдера. Для возврата к проверке без ИИ на сервере запишите в `.env` строку `AI_MODE=mock` и выполните `docker compose up -d --force-recreate api`.

## 5. Несколько устройств

На компьютере `ru-cloud/state/devices.json` содержит пары из ID и индивидуального токена длиной 48 строчных шестнадцатеричных знаков. Файл создаётся автоматически. Храните его в закрытом профиле пользователя и резервной копии с шифрованием. Не добавляйте каталог `state` в архив для других людей. Идентификаторы чувствительны к регистру. Допустимы от 1 до 48 латинских букв и цифр, после первого символа также разрешены `_` и `-`.

```powershell
python ru-cloud/devices.py add cam02
python ru-cloud/devices.py list
python ru-cloud/devices.py push admin@server.example.ru
python tools/device.py ru --host server.example.ru --port COM6 --device cam02
```

Для отзыва потерянной платы удалите её ID и сразу отправьте новый реестр.

```powershell
python ru-cloud/devices.py revoke cam02
python ru-cloud/devices.py push admin@server.example.ru
```

Для смены токена работающей платы используйте `rotate cam01` вместо `revoke cam02`, затем `push` и повторную привязку этой платы по USB. Сервер перечитывает реестр перед каждым запросом. Ранее принятый запрос может завершиться после отзыва. Остальные платы сохраняют доступ. Смена пароля Wi-Fi на устройстве не требует замены токена.

## Протокол, данные и ограничения

- HTTPS `POST /ask`, заголовки `Authorization: Bearer <токен>`, `Content-Type: image/jpeg`, `Content-Length` и `X-Study-Mode: hint` либо `solve`. По умолчанию включена подсказка. Тело — JPEG до 512 КиБ и 6 мегапикселей. Ответ — `text/plain` в UTF-8 до 600 знаков и 1800 байт.
- [Мультимодальный запрос](https://aistudio.yandex.ru/ru/docs/ai-studio/operations/generation/multimodels-request) передаёт JPEG как data URL в `image_url`. Используется `https://ai.api.cloud.yandex.net/v1/chat/completions` и модель `gpt://<folder_id>/qwen3.6-35b-a3b`. У сервера есть 85 секунд на ответ облака. Повторных запросов к модели после ошибки нет.
- Прокси не записывает фото и ответы на диск, журналы доступа отключены. В режиме `yandex` изображение обрабатывает внешний сервис. Отправляется заголовок [отключения логирования запросов](https://aistudio.yandex.ru/ru/docs/ai-studio/operations/disable-logging) `x-data-logging-enabled: false`. Условия обработки данных самого провайдера остаются в силе. Снимайте только свои материалы, без лиц, имён и персональных данных.
- Одновременно обрабатываются до четырёх разных устройств, по одному запросу от каждого. Ограничения по умолчанию — 6 запросов за календарную минуту, 30 запросов на устройство и 150 на сервер за сутки UTC. `DEVICE_DAILY` и `TOTAL_DAILY` можно менять в `.env` с последующим `docker compose up -d`. Счётчики хранятся в памяти одного процесса и сбрасываются при его перезапуске. В них учитываются также запросы, на которые Яндекс вернул ошибку. Для финансового контроля следите за расходами в кабинете облака.

| Код | Что проверить |
|---|---|
| 401 | Есть ли ID в основном реестре, выполнен ли push и совпадает ли привязка по USB |
| 400, 413, 415 | Целостность кадра, размер и формат JPEG |
| 429 | Время до следующего запроса, лимит сервера или квоту AI Studio |
| 502, 503 | Статус контейнера, права на файлы, каталог, роль сервисного аккаунта, ключ и доступ к модели |
| 504 | Нагрузка провайдера и соединение VPS с API |
