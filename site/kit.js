/* Значения в рублях за одну позицию. См. hardware/README.md. */
(() => {
  const din = 'https://dinistor.ru/product/';
  const sense = ['cpu', 'XIAO ESP32-S3 Sense', 'Плата, камера и антенна', 2706, 'https://zavod.dev/product/8969'];
  const oled = ['monitor', 'OLED 0,96″ · SSD1306', '128 × 64, I²C, питание 3,3 В', 188.7, din + 545];
  const usb = ['usb', 'Кабель USB-A → USB-C', 'С передачей данных, 30 см', 60.7, din + 3697];
  const button = ['mouse-pointer-click', 'Тактовая кнопка', '6 × 6 мм, без фиксации', 0.9, din + 1365];
  const wires = ['cable', 'Монтажные провода', 'Шлейф из 40 проводов, 20 см', 65.6, din + 178];
  const check = [
    'Проверьте комплект',
    'Сверьте детали со списком ниже. Отключите питание и выньте карту microSD, если она есть.',
  ];
  const camera = [
    'Установите камеру',
    'Защёлкните модуль Sense на разъёме XIAO. Подключите антенну к гнезду U.FL лёгким нажатием сверху.',
  ];
  const finish = [
    'Запишите прошивку',
    'Подключите плату к компьютеру кабелем для данных. Выберите образ этого макета и проверьте деморежим.',
  ];
  const power = [
    'Подключите питание',
    'Проверьте отсутствие замыкания между питанием и землёй. Для первого запуска используйте USB 5 В.',
  ];
  const display = (sda, scl) => [
    'Подключите дисплей',
    'Подпаяйте VCC к 3V3, GND к GND, SDA к ' + sda + ' и SCL к ' + scl + '. Проверьте маркировку на своём OLED.',
  ];
  const btn = (pin) => [
    'Добавьте кнопку',
    'Соедините два контакта, замыкающиеся при нажатии, с ' +
      pin +
      ' и GND. ' +
      (pin === 'GPIO12' ? 'Оставьте GPIO12 без внешней подтяжки.' : 'Встроенная подтяжка включится при запуске.'),
  ];
  window.kits = {
    A: {
      name: 'OLED',
      board: 'XIAO ESP32-S3 Sense',
      display: 'OLED 0,96″',
      file: 'oled',
      items: [sense, oled, button, wires, usb],
      steps: [check, camera, display('D4', 'D5'), btn('D1'), power, finish],
      note: 'Уточните у поставщика наличие комплекта Sense с камерой и антенной. Для проводов и кнопки понадобится пайка.',
      pins: [
        ['3V3', 'VCC · 3,3 В'],
        ['GND', 'GND'],
        ['D4 / GPIO5', 'SDA'],
        ['D5 / GPIO6', 'SCL'],
        ['D1 / GPIO2', 'Кнопка → GND'],
      ],
    },
    B: {
      name: 'Touch',
      board: 'XIAO ESP32-S3 Sense',
      display: 'Round 1,28″',
      file: 'round',
      items: [
        sense,
        [
          'monitor',
          'Round Display для XIAO',
          'v1.1, сенсорный TFT 240 × 240',
          6016,
          'https://zavod.dev/product/seeed-studio-round-display-for-xiao-1-28-inch-round-touch-screen-ss104030087',
        ],
        ['circuit-board', 'Гребёнка PLS-40', 'Шаг 2,54 мм, два ряда по 7', 6.7, din + 1401],
        usb,
      ],
      steps: [
        check,
        [
          'Установите штырьки',
          'Если на XIAO нет штырьков, припаяйте два ряда по семь. Длинные концы должны входить в гнёзда Round.',
        ],
        camera,
        [
          'Установите дисплей',
          'Совместите контакты 5V и GND по разметке Round. Вставьте оба ряда до упора без перекоса. Камера смотрит в обратную сторону от экрана.',
        ],
        [
          'Включите подсветку',
          'На Round v1.1 переведите D6 в блоке KE и выключатель питания в ON. Подключите USB-C к XIAO.',
        ],
        finish,
      ],
      note: 'В расчёт включена гребёнка для самостоятельной пайки. С версией Pre-Soldered она уже установлена. Перед заказом уточните ревизию экрана и условия продажи.',
      pins: [
        ['D1 / GPIO2', 'LCD_CS'],
        ['D2 / GPIO3', 'SD_CS'],
        ['D3 / GPIO4', 'LCD_DC'],
        ['D4, D5 / GPIO5, 6', 'SDA, SCL'],
        ['D6 / GPIO43', 'Подсветка'],
        ['D7 / GPIO44', 'TP_INT'],
        ['D8, D9, D10', 'SCK, MISO, MOSI'],
      ],
    },
    C: {
      name: 'Бюджет',
      board: 'ESP32-CAM',
      display: 'OLED 0,96″',
      file: 'cam',
      items: [
        ['camera', 'ESP32-CAM с OV2640', 'AI Thinker, 4 МБ flash и 4 МБ PSRAM', 713, din + 270],
        ['circuit-board', 'ESP32-CAM-MB', 'USB-программатор с CH340', 167, din + 308],
        oled,
        button,
        wires,
        ['usb', 'Кабель USB-A → micro-USB', 'С передачей данных, 30 см', 44.6, din + 232],
      ],
      steps: [
        check,
        [
          'Установите OV2640',
          'Откройте защёлку разъёма камеры. Вставьте шлейф контактами к контактам гнезда и закройте фиксатор.',
        ],
        display('GPIO13', 'GPIO14'),
        btn('GPIO12'),
        [
          'Установите плату MB',
          'Оставьте штырьки снизу свободными. Совместите 5V, GND и GND/R с MB и вставьте оба ряда. Для питания используйте USB на MB.',
        ],
        finish,
      ],
      note: 'Перед покупкой подтвердите у продавца распиновку AI Thinker и 4 МБ PSRAM (32 Мбит). В карточке указано 4 Мбит. Проверьте совместимость платы MB. Провода припаиваются сверху.',
      pins: [
        ['3V3', 'VCC · 3,3 В'],
        ['GND возле 5V', 'GND'],
        ['GPIO13', 'SDA'],
        ['GPIO14', 'SCL'],
        ['GPIO12', 'Кнопка → GND'],
        ['USB на MB', 'Питание 5 В'],
      ],
    },
  };
  window.powerBank = [
    'battery-charging',
    'HOCO J96 Strider',
    'Пауэрбанк, 5 000 мА·ч, выход 5 В',
    680,
    'https://epicentr-shop.ru/catalog/telefony_gadzhety_i_aksessuary/portativnye_akkumulyatory/120087/',
  ];
})();
