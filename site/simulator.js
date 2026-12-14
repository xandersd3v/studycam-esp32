(function installStudyCamSimulator() {
  'use strict';
  // Embedded public-domain X11 Misc Fixed 6×10. Same bitmap and order as firmware/StudyCam/font.h.
  const font = Uint8Array.from(
    atob(
      'AAAAAAAAAAAAAAAgICAgIAAgAAAAUFBQAAAAAAAAAFBQ+FD4UFAAAAAgcKBwKHAgAAAASKhQIFCokAAAAECgoECokGgAAAAgICAAAAAAAAAAECBAQEAgEAAAAEAgEBAQIEAAAAAAiFD4UIgAAAAAACAg+CAgAAAAAAAAAAAAMCBAAAAAAAD4AAAAAAAAAAAAAAAgcCAAAAgIECBAgIAAAAAgUIiIiFAgAAAAIGCgICAg+AAAAHCICDBAgPgAAAD4CBAwCIhwAAAAEDBQkPgQEAAAAPiAsMgIiHAAAAAwQICwyIhwAAAA+AgQECBAQAAAAHCIiHCIiHAAAABwiJhoCBBgAAAAACBwIAAgcCAAAAAgcCAAMCBAAAAIECBAIBAIAAAAAAD4APgAAAAAAEAgEAgQIEAAAABwiBAgIAAgAAAAcIiYqLCAcAAAACBQiIj4iIgAAADwSEhwSEjwAAAAcIiAgICIcAAAAPBISEhISPAAAAD4gIDwgID4AAAA+ICA8ICAgAAAAHCIgICYiHAAAACIiIj4iIiIAAAAcCAgICAgcAAAADgQEBAQkGAAAACIkKDAoJCIAAAAgICAgICA+AAAAIiI2KiIiIgAAACIiMiomIiIAAAAcIiIiIiIcAAAAPCIiPCAgIAAAABwiIiIiKhwCAAA8IiI8KCQiAAAAHCIgHAIiHAAAAD4ICAgICAgAAAAiIiIiIiIcAAAAIiIiFBQUCAAAACIiIioqNiIAAAAiIhQIFCIiAAAAIiIUCAgICAAAAD4CBAgQID4AAAAcEBAQEBAcAAAAICAQCAQCAgAAABwEBAQEBBwAAAAIFCIAAAAAAAAAAAAAAAAAAD4ACAQAAAAAAAAAAAAAABwCHiIeAAAAICAsMiIyLAAAAAAAHCIgIhwAAAACAhomIiYaAAAAAAAcIj4gHAAAAAwSEDwQEBAAAAAAAB4iIh4CIhwAICAsMiIiIgAAAAgAGAgICBwAAAACAAYCAgISEgwAICAiJDgkIgAAABgICAgICBwAAAAAADQqKioiAAAAAAAsMiIiIgAAAAAAHCIiIhwAAAAAACwyIjIsICAAAAAaJiImGgICAAAALDIgICAAAAAAABwgHAI8AAAAEBA8EBASDAAAAAAAIiIiJhoAAAAAACIiFBQIAAAAAAAiIioqFAAAAAAAIhQIFCIAAAAAACIiJhoCIhwAAAA+BAgQPgAAAAYIBBgECAYAAAAICAgICAgIAAAAGAQIBggEGAAAABIqJAAAAAAAAAAIFCIiPiIiAAAAPCAgPCIiPAAAADwiIjwiIjwAAAA+ICAgICAgAAAABgoKEhISPiIAAD4gIDwgID4AAAAqKiocKioqAAAAHCICDAIiHAAAACIiJioyIiIAABQIIiYqMiIiAAAAIiQoMCgkIgAAAA4SEhISEiIAAAAiIjYqIiIiAAAAIiIiPiIiIgAAABwiIiIiIhwAAAA+IiIiIiIiAAAAPCIiPCAgIAAAABwiICAgIhwAAAA+CAgICAgIAAAAIiIiFAgQIAAAAAgcKioqHAgAAAAiIhQIFCIiAAAAJCQkJCQkPgICACIiIh4CAgIAAAAqKioqKio+AAAAKioqKioqPgICADAQEBwSEhwAAAAiIiI6JiY6AAAAEBAQHBISHAAAABwiAg4CIhwAAAAkKio6KiokAAAAHiIiHgoSIgAAAAAAHAIeIh4AAAAeIBwiIiIcAAAAAAA8IjwiPAAAAAAAHhAQEBAAAAAAAAwUFBQ+IgAAAAAcIj4gHAAAAAAAKiocKioAAAAAABwiDCIcAAAAAAAiJioyIgAAABQIIiYqMiIAAAAAACIkOCQiAAAAAAAOEhISIgAAAAAAIjYqIiIAAAAAACIiPiIiAAAAAAAcIiIiHAAAAAAAPiIiIiIAAAAAACwyIjIsICAAAAAcIiAiHAAAAAAAPggICAgAAAAAACIiIh4CIhwACAgcKioqHAgIAAAAIhQIFCIAAAAAACQkJCQ+AgIAAAAiIh4CAgAAAAAAKioqKj4AAAAAACoqKio+AgIAAAAwEBwSHAAAAAAAIiI6JjoAAAAAABAQHBIcAAAAAAAcIg4iHAAAAAAAJCo6KiQAAAAAAB4iHiIiAAAUAD4gPCAgPgAAABQAHCI+IBwAAAAIFAgAAAAAAAAMEgQIHgAAAAAAHAIMAhwAAAAAAAAACAg+CAg+AAAAAAAiFAgUIgAAAAAIAD4ACAAAAAAGGCAYBgA+AAAAMAwCDDAAPgAAAAIEPgg+ECAAAAAAABAqFCoEAAAAAAAUKioUAAAAAAADBAQIKBAAAAAAAD4UFBQUAAAACBQUFCIiPgAAAAAAHCIiJhoAAAAYJCQ8IiI8ICAAAAAiIhQUCAgIABwiGCQiIhwAAAAAABwiGCIcAAAADBISHhISDAAAABwiGiYiIiIAAAAAACIiIjYqICAAAAAeJCIiHAAAAAAAFCoqKhwICAAAACIqKioUAAAAHCIiIiIUNgAAPiAQCAQIECA+AAQKCAgICAgIKBAAAAAEAj8CBAAAAAAACBA/EAgAAAAIHCoICAgIAAAACAgICCocCAAAAAAAAAAAACoAAAAkJDYtJSYnAAAMEhISDAAAAAAACBgICBwAAAAAAAQMFB4EAAAAAAAeEBwCHAAAAAAADhAcEgwAAAAAAB4CBAgIAAAAAAAMEgwSDAAAAAAADBIOAgwAAAAAAAAAAAAIAAAAAAAADAIaJiIiHAAAAB4gIDwgIB4AAAgeKCg8KCgeCAAAABwiIiIiIgAAAAAiIiIiIhwAAAAICAgICAg+AAAACAQ+AT4ECAAAAAAAABI/EgAAAA=',
    ),
    (ch) => ch.charCodeAt(0),
  );
  const extras = [
    1025, 1105, 176, 178, 179, 177, 215, 247, 8804, 8805, 8800, 8776, 8734, 8730, 960, 916, 945, 946, 947, 948,
    949, 952, 955, 956, 963, 966, 969, 937, 8721, 8747, 8594, 8592, 8593, 8595, 8230, 8470, 8304, 185, 8308, 8309,
    8310, 8311, 8312, 8313, 183, 8706, 8712, 8713, 8745, 8746, 8869, 8658, 8596,
  ];
  const demo =
    'Демо без сети. Это пример текста, кадр удалён. Чтобы получить ответ ИИ, настрой сеть и сервер по USB. Для проверки шрифта: Ёж, 2² = 4, π, √9 = 3.';
  const examples = [
    'Вычти 3 из обеих частей уравнения. Затем раздели обе части на 2.',
    'Из 2x + 3 = 11 вычтем 3 с обеих сторон. Получим 2x = 8. Делим на 2. Ответ: x = 4. Проверка: 2 × 4 + 3 = 11.',
  ];
  const hold = 800,
    expire = 45000;
  const mounts = new WeakMap();
  const resetIcon =
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 4v6h6M3 10a9 9 0 1 1 2 8"/></svg>';
  const tapIcon =
    '<svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" fill="none" stroke-width="1.75" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M6.4 10.6A5.5 5.5 0 1 1 16 7.5M9 14V7.5a1.7 1.7 0 0 1 3.4 0v4l4.9.9a3.2 3.2 0 0 1 2.5 3.8l-.9 4a2 2 0 0 1-2 1.6h-6a3 3 0 0 1-2.4-1.2L4 15a1.8 1.8 0 0 1 2.5-2.5L9 14Z"/></svg>';
  const timerIcon =
    '<svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="14" r="8"/><path d="M10 2h4m-2 0v4m0 8V9m6-1 2-2"/></svg>';
  function glyph(ch) {
    const code = ch.codePointAt(0);
    if (code >= 32 && code <= 126) return code - 32;
    if (code >= 1040 && code <= 1103) return code - 1040 + 95;
    if ('–—−'.includes(ch)) return 13;
    if ('“”«»'.includes(ch)) return 2;
    if (code < 32 || code === 160) return 0;
    const i = extras.indexOf(code);
    return i < 0 ? 31 : 159 + i;
  }
  // layout.h breaks only at spaces, splitting a long word if no space fits.
  function wrap(text, cols) {
    const chars = Array.from(text.trim().replace(/\s+/g, ' '));
    if (chars.length > 604) chars.splice(604, chars.length, '.', '.', '.');
    const lines = [];
    for (let start = 0; start < chars.length && lines.length < 100;) {
      let end = Math.min(start + cols, chars.length);
      if (end < chars.length && chars[end] !== ' ') {
        let space = end;
        while (space > start && chars[space] !== ' ') space--;
        if (space > start) end = space;
      }
      lines.push(chars.slice(start, end).join(''));
      start = end;
      while (chars[start] === ' ') start++;
    }
    return lines;
  }
  function display(canvas, round) {
    const ctx = canvas.getContext('2d', { alpha: false });
    const { width: w, height: h } = canvas;
    const ink = round ? '#f7f7ff' : '#a1eaff',
      paper = round ? '#080821' : '#020917';
    const accent = round ? '#4afbbd' : ink,
      warm = round ? '#ffba42' : ink;
    function erase() {
      ctx.fillStyle = paper;
      ctx.fillRect(0, 0, w, h);
    }
    function run(text, x, y, z = 1, color = ink) {
      ctx.fillStyle = color;
      for (const ch of text) {
        const offset = glyph(ch) * 10;
        for (let r = 0; r < 10; r++) {
          const bits = font[offset + r];
          for (let col = 0; col < 6; col++) if (bits & (128 >> col)) ctx.fillRect(x + col * z, y + r * z, z, z);
        }
        x += 6 * z;
      }
    }
    function center(text, y, z = 1, color = ink) {
      const s = text.slice(0, Math.floor(w / (6 * z)));
      run(s, Math.floor((w - s.length * 6 * z) / 2), y, z, color);
    }
    function circle() {
      // Midpoint circle, as on the Round Display.
      ctx.fillStyle = accent;
      let x = 116,
        y = 0,
        err = 1 - x;
      while (x >= y) {
        for (const dx of [-1, 1])
          for (const dy of [-1, 1]) {
            ctx.fillRect(120 + dx * x, 120 + dy * y, 1, 1);
            ctx.fillRect(120 + dx * y, 120 + dy * x, 1, 1);
          }
        y++;
        if (err < 0) err += 2 * y + 1;
        else {
          x--;
          err += 2 * (y - x) + 1;
        }
      }
    }
    function card(title, line1, line2, note) {
      erase();
      if (round) circle();
      const z = round ? 2 : 1;
      center(title, round ? 45 : 0, z, accent);
      ctx.fillStyle = accent;
      if (round) ctx.fillRect(62, 78, 116, 1);
      else ctx.fillRect(8, 12, 112, 1);
      center(line1, round ? 97 : 18, z);
      center(line2, round ? 126 : 32, z);
      center(note, round ? 175 : 51, 1, warm);
      return [title, line1, line2, note].join('. ');
    }
    function preview(paired) {
      erase();
      // A generated sheet stands in for the camera frame. The displayed area matches ui.h.
      const pw = round ? 176 : 68,
        ph = (pw * 3) / 4,
        px = (w - pw) / 2,
        py = round ? 53 : 0;
      ctx.fillStyle = round ? '#fffdf7' : ink;
      ctx.fillRect(px, py, pw, ph);
      if (round) {
        ctx.fillStyle = '#d8e4f2';
        for (let y = py + 11; y < py + ph; y += 11) ctx.fillRect(px, y, pw, 1);
        for (let x = px + 11; x < px + pw; x += 11) ctx.fillRect(x, py, 1, ph);
        ctx.fillStyle = '#f0acb7';
        ctx.fillRect(px + 12, py, 1, ph);
        center('Проверь кадр', 26, 1, accent);
      }
      if (round) center('2x + 3 = 11', 109, 2, '#26386d');
      else {
        // Fit the entire mock worksheet into the 68px preview, including the last digit.
        const digits = {
          2: [6, 9, 1, 2, 4, 8, 15],
          x: [0, 0, 9, 6, 6, 6, 9],
          '+': [0, 2, 2, 7, 2, 2, 0],
          3: [14, 1, 1, 6, 1, 1, 14],
          '=': [0, 0, 15, 0, 15, 0, 0],
          1: [2, 6, 2, 2, 2, 2, 7],
        };
        ctx.fillStyle = paper;
        Array.from('2x+3=11').forEach((ch, i) =>
          digits[ch].forEach((bits, y) => {
            for (let x = 0; x < 4; x++) if (bits & (8 >> x)) ctx.fillRect(33 + i * 9 + x * 2, 18 + y * 2, 2, 2);
          }),
        );
      }
      const caption = paired ? 'Отправить / отмена' : 'Демо / отмена';
      center(caption, round ? 200 : 54, 1, warm);
      return 'Проверь кадр. 2x + 3 = 11. ' + caption;
    }
    function answer(lines, page, total) {
      erase();
      const title = 'Разбор ' + (page + 1) + '/' + total;
      center(title, round ? 27 : 0, 1, accent);
      lines.forEach((line, r) => run(line, round ? 24 : 1, round ? 55 + r * 22 : 13 + r * 10, round ? 2 : 1));
      const note = total === 1 ? 'Нажми для выхода' : 'Дальше / держи: выход';
      center(note, round ? 197 : 54, 1, accent);
      return [title, ...lines, note].join(' ');
    }
    return { card, preview, answer };
  }
  window.mountSimulator = function mountSimulator(element, variant = 'A') {
    mounts.get(element)?.();
    if (!['A', 'B', 'C', 'D'].includes(variant)) variant = 'A';
    const round = variant === 'B';
    const rows = round ? 6 : 4;
    const model = round
      ? 'Round Display'
      : variant === 'C'
        ? 'ESP32-CAM'
        : variant === 'D'
          ? 'Mini · XIAO ESP32-S3'
          : 'XIAO ESP32-S3';
    const target = round ? 'Коснись экрана' : 'Нажми на кнопку';
    const resetSVG = typeof window.icon === 'function' ? window.icon('rotate-ccw') : resetIcon;
    const root = document.createElement('div');
    root.className = 'simulator sim-' + variant;
    root.innerHTML = `
      <div class="sim-stage">
        <div class="sim-meta"><span><i></i>${model}</span><span>${round ? '240 × 240 · TFT' : '128 × 64 · OLED'}</span></div>
        <div class="sim-device">
          <span class="sim-port"></span><span class="sim-bezel"></span>
          ${round ? '' : '<i class="sim-bolt sim-nw"></i><i class="sim-bolt sim-ne"></i><i class="sim-bolt sim-sw"></i><i class="sim-bolt sim-se"></i>'}
          <div class="sim-glass"><canvas width="${round ? 240 : 128}" height="${round ? 240 : 64}" aria-hidden="true"></canvas></div>
          ${round ? '' : '<span class="sim-engraved">STUDYCAM &nbsp; / &nbsp; ' + variant + '</span><span class="sim-indicator"></span>'}
          <button class="sim-trigger" type="button" aria-label="${round ? 'Сенсорный экран' : 'Кнопка устройства'}. Нажми или удерживай 0,8 секунды"><span></span></button>
        </div>
        <div class="sim-gesture"><span class="sim-tip"></span><span class="sim-meter"><i></i></span></div>
      </div>
      <div class="sim-controls">
        <div class="sim-heading"><strong>Управление</strong><button type="button" class="sim-reset">${resetSVG}Сбросить</button></div>
        <div class="sim-modes" role="group" aria-label="Сценарий демонстрации">
          <button type="button" class="sim-off">Без сети</button><button type="button" class="sim-ai">Пример с ИИ</button>
        </div>
        <div class="sim-guide"><strong class="sim-state"></strong><p class="sim-description"></p></div>
        <div class="sim-actions">
          <button type="button" class="sim-short">${tapIcon}<span>Нажать</span><small></small></button>
          <button type="button" class="sim-long">${timerIcon}<span>Удержать 0,8 с</span><small></small></button>
        </div>
        <p class="sim-notice">Имитация без камеры и сети. Задание и ответы подготовлены заранее.</p>
        <span role="status" class="sim-reader" aria-atomic="true"></span>
      </div>`;
    element.replaceChildren(root);
    const $ = (selector) => root.querySelector('.sim-' + selector);
    const trigger = $('trigger'),
      short = $('short'),
      long = $('long');
    const draw = display(root.querySelector('canvas'), round);
    const abort = new AbortController();
    function on(node, type, fn) {
      node.addEventListener(type, fn, { signal: abort.signal });
    }
    let connected = false,
      solve = false,
      view = 'home',
      page = 0,
      lines = [];
    let timer,
      clock,
      holding,
      press = null,
      deadline = 0;
    function cancel() {
      clearTimeout(holding);
      press = null;
      root.classList.remove('sim-holding', 'sim-ready');
      $('tip').textContent = target + ' или удерживай 0,8 с';
    }
    function stop() {
      clearTimeout(timer);
      clearInterval(clock);
      cancel();
    }
    function render(next, screen, title, desc, tap, held) {
      stop();
      view = next;
      root.dataset.view = view;
      $('off').setAttribute('aria-pressed', String(!connected));
      $('ai').setAttribute('aria-pressed', String(connected));
      $('state').textContent = title;
      $('description').textContent = desc;
      $('reader').textContent = screen;
      short.disabled = long.disabled = !tap;
      trigger.setAttribute('aria-disabled', String(!tap));
      $('short small').textContent = tap || 'Подожди';
      $('long small').textContent = held || 'Подожди';
      if (!tap) $('tip').textContent = title;
    }
    const mode = () => (solve ? 'Решение' : 'Подсказка');
    function home() {
      lines = [];
      page = 0;
      render(
        'home',
        draw.card(connected ? 'Облако' : 'Демо без сети', mode(), 'Нажми для фото', 'Держи для смены'),
        'Главный экран',
        connected
          ? 'Сними пример 2x + 3 = 11. ' +
              (solve ? 'В ответе будут все шаги и проверка.' : 'В ответе будет подсказка для первого шага.')
          : 'Сними пример 2x + 3 = 11 и подтверди кадр. Устройство покажет тестовый текст.',
        'Снять пример',
        solve ? 'К подсказке' : 'К решению',
      );
    }
    function preview() {
      render(
        'check',
        draw.preview(connected),
        'Проверь кадр',
        '',
        connected ? 'Отправить' : 'Показать демо',
        'Отменить',
      );
      deadline = Date.now() + expire;
      function update() {
        const seconds = Math.ceil((deadline - Date.now()) / 1000);
        if (seconds <= 0) {
          home();
          return;
        }
        $('description').textContent =
          (connected ? 'Подтверди отправку.' : 'Подтверди просмотр демо.') +
          ' Без подтверждения кадр удалится через ' +
          seconds +
          ' с.';
      }
      update();
      clock = setInterval(update, 1000);
      timer = setTimeout(home, expire);
    }
    function answer() {
      const total = Math.ceil(lines.length / rows);
      render(
        'answer',
        draw.answer(lines.slice(page * rows, (page + 1) * rows), page, total),
        (connected ? mode() : 'Тестовый текст') + ' · ' + (page + 1) + ' из ' + total,
        total === 1
          ? 'Вернись на главный экран, чтобы снять следующий пример.'
          : 'Листай короткими нажатиями. После последней страницы снова откроется первая.',
        total === 1 ? 'Выйти' : page === total - 1 ? 'К началу текста' : 'Листать',
        'Выйти',
      );
    }
    function respond() {
      lines = wrap(connected ? examples[Number(solve)] : demo, round ? 16 : 21);
      page = 0;
      answer();
    }
    function transmit() {
      const steps = [
        ['Сеть', 'Ищу Wi-Fi', '2,4 ГГц', 'До 18 секунд'],
        ['Связь', 'Облако', 'Проверяю TLS', 'Снимок в памяти'],
        ['Передача', 'Отправляю кадр', mode(), 'Облако'],
        ['Обработка', 'Жду ответ', 'Облако', 'До 110 секунд'],
      ];
      function next() {
        const step = steps.shift();
        if (!step) {
          respond();
          return;
        }
        render('busy', draw.card(...step), step[1], 'Так выглядит запрос на плате. В симуляторе этапы ускорены.');
        timer = setTimeout(next, 450);
      }
      next();
    }
    function act(held) {
      if (view === 'busy') return;
      if (view === 'home') {
        if (held) {
          solve = !solve;
          home();
          return;
        }
        render(
          'busy',
          draw.card('Камера', 'Снимаю...', 'Держи ровно', 'Фото в памяти платы'),
          'Снимаю пример',
          'На настоящей плате в этот момент важно держать камеру ровно.',
        );
        timer = setTimeout(preview, 480);
        return;
      }
      if (view === 'check') {
        if (held || Date.now() >= deadline) home();
        else if (connected) transmit();
        else respond();
        return;
      }
      if (held || lines.length <= rows) home();
      else {
        page = (page + 1) % Math.ceil(lines.length / rows);
        answer();
      }
    }
    function begin(id) {
      if (press || view === 'busy') return;
      press = { id, time: performance.now() };
      root.classList.add('sim-holding');
      $('tip').textContent = 'Удерживай для второго действия';
      holding = setTimeout(() => {
        root.classList.add('sim-ready');
        $('tip').textContent = 'Отпусти, чтобы выполнить действие';
      }, hold);
    }
    function end(id) {
      if (!press || press.id !== id) return;
      const held = performance.now() - press.time >= hold;
      cancel();
      act(held);
    }
    on(trigger, 'pointerdown', (e) => {
      if (e.button !== 0 || !e.isPrimary || view === 'busy') return;
      trigger.setPointerCapture(e.pointerId);
      begin(e.pointerId);
    });
    on(trigger, 'pointerup', (e) => end(e.pointerId));
    on(trigger, 'pointercancel', cancel);
    on(trigger, 'lostpointercapture', () => {
      if (press) cancel();
    });
    on(trigger, 'contextmenu', (e) => e.preventDefault());
    on(trigger, 'keydown', (e) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        if (!e.repeat) begin(e.key);
      }
    });
    on(trigger, 'keyup', (e) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        end(e.key);
      }
    });
    on(trigger, 'click', (e) => {
      if (e.detail === 0 && !press) act(false);
    });
    on(trigger, 'blur', () => {
      if (press) cancel();
    });
    on(window, 'blur', () => {
      if (press) cancel();
    });
    on(short, 'click', () => act(false));
    on(long, 'click', () => act(true));
    on($('reset'), 'click', () => {
      connected = false;
      solve = false;
      home();
    });
    on($('ai'), 'click', () => {
      if (!connected) {
        connected = true;
        home();
      }
    });
    on($('off'), 'click', () => {
      if (connected) {
        connected = false;
        home();
      }
    });
    function dispose() {
      stop();
      abort.abort();
      root.remove();
      if (mounts.get(element) === dispose) mounts.delete(element);
    }
    mounts.set(element, dispose);
    home();
    return dispose;
  };
})();
