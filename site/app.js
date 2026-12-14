(() => {
  'use strict';
  const $ = (s) => document.querySelector(s),
    content = $('#content');
  const icon = (window.icon = (name) =>
    `<svg class="ic" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">${icons[name] || ''}</svg>`);
  const repo = 'https://github.com/xandersd3v/studycam-esp32';
  const docs = (path) => (location.protocol === 'file:' ? path : repo + '/blob/main/' + path);
  const amount = (n) =>
    n.toLocaleString('ru-RU', { maximumFractionDigits: 2 }).replace(/^(\d)(\d{3})(?=,|$)/, '$1 $2') + ' ₽';
  const pages = {
    build: ['box', 'Сборка', 'Сборка устройства'],
    scheme: ['circuit-board', 'Схема', 'Схема подключения'],
    firmware: ['cpu', 'Прошивки', 'Прошивки и симулятор'],
    cloud: ['cloud', 'Облачный ИИ', 'Облачный ИИ'],
  };
  let tab,
    id,
    kit,
    cleanup,
    hasBattery = false;
  const tool = (key, title, ico) =>
    `<button class="tool" data-view="${key}" title="${title}" aria-label="${title}">${icon(ico)}</button>`;
  function parts() {
    const goods = [...kit.items, ...(id !== 'D' && hasBattery ? [powerBank] : [])];
    const sum = goods.reduce((s, item) => s + item[3], 0);
    $('#parts').innerHTML = `<div class="parts-top"><h2>Комплектующие <small>${goods.length}</small></h2>
    ${id === 'D' ? '<span class="included">LiPo учтён в смете</span>' : `<label class="toggle"><input type="checkbox" id="battery" ${hasBattery ? 'checked' : ''}><i></i>С пауэрбанком</label>`}
    <strong class="sum">≈ ${amount(Math.round(sum))}</strong></div>
    <div class="parts-list">${goods.map(([sym, name, desc, price, url]) => `<a class="part" href="${url}" rel="noopener" target="_blank"><span class="part-icon">${icon(sym)}</span><div><b>${name}</b><span>${desc}</span></div><small>1 шт.</small><strong>${amount(price)}</strong>${icon('arrow-up-right')}</a>`).join('')}</div>
    <div class="note">${icon('info')}<div>${kit.note} Цены на 14 декабря 2026 года без доставки, инструментов и расходников. <a href="${docs('hardware/README.md')}" target="_blank">Подробности о питании и деталях</a> ${id === 'C' ? '<br>Если объём памяти не подтвердят, есть <a href="https://onpad.ru/catalog/cubie/module_esp/3375.html" target="_blank" rel="noopener">вариант с заявленными 4 МБ PSRAM</a>. С ним комплект дороже на 377 ₽. Сверьте контакты с MB.' : ' '}</div></div>`;
    if (id === 'D') return;
    $('#battery').onchange = (e) => {
      hasBattery = e.target.checked;
      parts();
      $('#battery').focus({ preventScroll: true });
    };
  }
  function modelFiles() {
    if (id !== 'D' && id !== 'C') return '';
    const folder = id === 'C' ? 'hardware/compact/' : 'hardware/mini/';
    const file = (path, title) =>
      `<a class="btn" download="${path.split('/').pop()}" target="_blank" href="${folder + path}">${icon('download')}${title}</a>`;
    if (id === 'C')
      return `<section class="mini-files panel compact-files" aria-label="Габариты и файлы C">
      <div><h2>Габариты C <small>≈ 32 × 44 × 34 мм</small></h2>
      <p><b>Ø ≈ 54,4 мм</b> по диагонали лицевой стороны. Экран и кнопка расположены за базой MB. Объектив смотрит в обратную сторону. Размеры расчётные, без выступающих проводов, USB-кабеля и пауэрбанка.</p>
      <div class="file-links"><a class="btn" href="${folder}size.html" target="_blank" rel="noopener">${icon('external-link')}Шаблон 1∶1</a><a class="btn" href="${docs(folder + 'README.md')}" target="_blank" rel="noopener">${icon('layers')}Монтаж</a></div></div>
      <div><h2>Накладка <small>32 × 44 мм</small></h2>
      <p>Для печати нужна одна деталь. Перед сборкой измерьте базу, модуль экрана и высоту пайки. Модель STEP показывает расположение плат и зазоры.</p>
      <div class="file-links">${file('carrier.stl', 'Накладка · STL')}${file('assembly.step', 'Сборка · STEP')}</div></div>
    </section>`;
    return `<section class="mini-files panel" aria-label="Файлы Mini">
      <div><h2>Рамка Mini <small>42 × 48 × 17,3 мм</small></h2>
      <p>Размер указан с направляющими. С платами примерно 42 × 48 × 38 мм. Антенна, тумблер и провода выступают за эти границы. <a href="${docs(folder + 'case/README.md')}" target="_blank">Как печатать и крепить</a></p>
      <div class="file-links">${file('case/tray.stl', 'Основание · STL')}${file('case/lid.stl', 'Крышка · STL')}${file('case/studycam-d.step', 'Сборка · STEP')}</div></div>
      <div><h2>Переходник <small>22 × 22 мм</small></h2>
      <p>Упрощает разводку к экрану и кнопке. Для сборки без заказа платы используйте <a href="#scheme/A">прямое подключение A</a>. <a href="${docs(folder + 'adapter/README.md')}" target="_blank">Проверка платы</a></p>
      <div class="file-links">${file('adapter/StudyCam-D.kicad_pcb', 'Плата · KiCad')}${file('adapter/StudyCam-D-Gerber.zip', 'Gerber · ZIP')}<a class="btn" href="${folder}adapter/StudyCam-D.svg" target="_blank">${icon('external-link')}Чертёж · SVG</a></div></div>
    </section>`;
  }
  function build() {
    content.innerHTML = `<div class="workbench"><section class="viewer" aria-label="3D-модель макета ${id}">
    <canvas tabindex="0" aria-label="Вращайте модель мышью, пальцем или стрелками. Плюс и минус меняют масштаб. Home сбрасывает вид."></canvas>
    <svg class="leaders" aria-hidden="true"></svg>
    <div class="view-modes floating"><button data-mode="full">${icon('box')}В сборе</button><button data-mode="split">${icon('layers')}По частям</button>${id === 'D' || id === 'C' ? `<button data-mode="back">${icon('camera')}Камера</button>` : ''}</div>
    <div class="view-corner floating">${tool('expand', 'Развернуть модель', 'maximize')}</div>
    <div class="view-controls floating">${tool('in', 'Приблизить', 'plus')}${tool('out', 'Отдалить', 'minus')}<i></i>${tool('reset', 'Исходный ракурс', 'focus')}${tool('spin', 'Автовращение', 'rotate-3d')}${tool('labels', 'Подписи компонентов', 'tag')}</div>
    <span class="view-help">${icon('hand')}<span>Перетащите для вращения</span><i></i>${icon('mouse')}<span>Колесо для масштаба</span></span>
  </section>
  <section class="panel steps"><div class="steps-head"><h2>Пошаговая сборка</h2><span id="counter"></span></div>
    <div id="meter"></div><ol></ol><div class="actions"><button class="btn prev" aria-label="Предыдущий шаг">${icon('arrow-left')}</button><button class="btn primary next"></button></div>
  </section></div>
  ${modelFiles()}
  <section id="parts" class="panel"></section>
  <p class="fine">3D-модели показывают общий порядок сборки. Для пайки сверяйтесь со <a href="#scheme/${id}">схемой выводов</a> и маркировкой модулей. Прототипы пока не испытаны на физических платах.</p>`;
    const container = $('.viewer'),
      scene = window.mountViewer(container, id);
    const keys = new AbortController();
    function enlarge(isBig) {
      container.classList.toggle('enlarged', isBig);
      document.body.classList.toggle('lock', isBig);
      const btn = $('[data-view="expand"]');
      btn.innerHTML = icon(isBig ? 'minimize' : 'maximize');
      btn.title = isBig ? 'Свернуть модель (Esc)' : 'Развернуть модель';
      btn.setAttribute('aria-label', btn.title);
      $('.steps').inert = isBig;
      $('#parts').inert = isBig;
      if ($('.mini-files')) $('.mini-files').inert = isBig;
    }
    $('[data-view="expand"]').onclick = () => enlarge(!container.classList.contains('enlarged'));
    document.addEventListener(
      'keydown',
      (e) => {
        if (e.key === 'Escape') enlarge(false);
      },
      { signal: keys.signal },
    );
    const n = kit.steps.length;
    let current = 0;
    function jump(i, init = false) {
      const same = i === current;
      current = i;
      if (!init) scene.step(i, same);
      $('#counter').textContent = i + 1 + ' / ' + n;
      $('#meter').innerHTML = kit.steps.map((_, j) => `<div class="${j <= i ? 'filled' : ''}"></div>`).join('');
      $('.steps ol').innerHTML = kit.steps
        .map(
          ([title, info], j) => `<li class="${j === i ? 'current' : j < i ? 'past' : ''}">
      <button data-step="${j}" ${j === i ? 'aria-current="step"' : ''}><span class="num">${j < i ? icon('check') : j + 1}</span><span>${title}</span></button>
      ${i === j ? `<p>${info}${id === 'C' && i === 0 ? ' <a href="hardware/compact/size.html" target="_blank">Открыть шаблон</a>' : ''}${id === 'C' && (i === 3 || i === 4) ? ' <a href="#scheme/C" target="_blank">Схема C</a>' : ''}${id === 'D' && i === 4 ? ' <a href="#firmware/D" target="_blank">Скачать прошивку</a>' : ''}${id === 'D' && (i === 2 || i === 5) ? ' <a href="#scheme/D" target="_blank">Схема D</a>' : ''}</p><button class="replay">${icon('rotate-ccw')}Повторить анимацию</button>` : ''}</li>`,
        )
        .join('');
      $('.prev').disabled = i === 0;
      $('.next').innerHTML = (i + 1 === n ? 'К прошивке' : 'Следующий шаг') + icon('arrow-right');
      $('.replay').onclick = () => scene.step(i, true);
    }
    $('.steps ol').addEventListener('click', (e) => {
      const b = e.target.closest('[data-step]');
      if (b) {
        jump(+b.dataset.step);
        $('.current button').focus({ preventScroll: true });
      }
    });
    $('.prev').onclick = () => jump(Math.max(0, current - 1));
    $('.next').onclick = () => {
      if (current + 1 === n) location.hash = 'firmware/' + id;
      else jump(current + 1);
    };
    jump(0, true);
    parts();
    return () => {
      document.body.classList.remove('lock');
      keys.abort();
      scene.dispose();
    };
  }
  function scheme() {
    const pinout = 'hardware/wiring.html#' + id.toLowerCase();
    content.innerHTML = `<div class="workbench"><section class="panel circuit"><div class="row"><h2>${kit.board}</h2><a class="link" href="${pinout}" target="_blank">Для печати ${icon('external-link')}</a></div>
    <div class="drawing-scroll"><iframe title="Схема подключения ${id}" src="hardware/wiring.html?embed=1&v=compact1#${id.toLowerCase()}"></iframe></div><button class="drawing-zoom link" aria-pressed="false">Увеличить схему</button><p>${id === 'B' ? 'Совместите 5V и GND на гребёнках. Провода для сенсора и экрана уже разведены на Round.' : id === 'D' ? 'Нажимайте USB и BAT на схеме, чтобы проверить четыре режима питания. Нажмите на провод, чтобы выделить цепь.' : 'Наведите указатель или нажмите на провод, чтобы выделить цепь. Уточните порядок выводов на вашем дисплее.'}</p></section>
    <section class="panel pinout"><h2>Распиновка</h2><div class="pin labels"><span>Плата</span><span>Назначение</span></div>
    ${kit.pins.map(([a, b]) => `<div class="pin"><b>${a}</b><span>${b}</span></div>`).join('')}
    <p>${id === 'C' ? 'Оставьте microSD пустой. К GPIO12 подключайте только кнопку на GND. Для автономного питания используйте пауэрбанк через USB на MB.' : id === 'D' ? 'BAT находится на XIAO. Подключайте один защищённый LiPo 1S после проверки от USB. Уточните полярность и ток заряда для своей ревизии.' : id === 'A' ? 'На OLED подайте 3,3 В. Батарея подключается только к BAT через выключатель.' : 'Замкните KE/D6 на Round v1.1. Аккумулятор 1S подключайте к J1 на Round с проверкой полярности.'}</p>
    <a class="btn primary" href="#build/${id}">${icon('box')} Открыть 3D-сборку</a></section></div>
    <div class="note">${icon('info')}Отключайте USB и аккумулятор перед пайкой. Для первого запуска лучше использовать питание от USB.</div>${modelFiles()}`;
    const zoomButton = $('.drawing-zoom');
    zoomButton.onclick = () => {
      const big = $('.drawing-scroll').classList.toggle('wide');
      zoomButton.setAttribute('aria-pressed', big);
      zoomButton.textContent = big ? 'Показать целиком' : 'Увеличить схему';
    };
  }
  const cmd = (s) =>
    `<div class="cmd"><pre>${s}</pre><button class="tool" aria-label="Скопировать команду" title="Скопировать">${icon('copy')}</button></div>`;
  const bin = () => `studycam-${kit.file}.bin`;
  function firmware() {
    const py = '.\\local\\.venv\\Scripts\\python.exe';
    content.innerHTML = `<div id="sim"></div>
    <section class="panel flash"><div class="row"><div><h2>Прошивка ${id} · ${kit.display}</h2><p>${kit.board} · ${bin()} · начальный адрес 0x0</p></div><a download href="bin/${bin()}" class="btn primary">${icon('download')} Скачать .bin</a></div>
    ${id === 'D' ? '<p class="mini-hint">Для Mini и A подходит один образ. В командах и ответе платы он называется <b>oled</b>. Первую проверку по USB проводите с отключённой батареей.</p>' : ''}
    <details><summary>Установка по USB на Windows ${icon('chevron-down')}</summary>
      <p>Установите Python 3.12, скачайте и распакуйте <a href="${repo}/archive/refs/heads/main.zip">весь проект</a>. В PowerShell из его корня подготовьте окружение и найдите порт устройства.</p>
      ${cmd(`py -3.12 -m venv local\\.venv\n${py} -m pip install -r requirements.txt\n${py} tools/device.py list`)}
      <p>Подставьте свой порт вместо COM5. Запись заменит предыдущую прошивку и настройки. Утилита сверяет <a href="bin/SHA256SUMS.txt" target="_blank">SHA-256</a> перед запуском.</p>
      ${cmd(`${py} tools/device.py flash --port COM5 --board ${kit.file}\n${py} tools/device.py info --port COM5`)}
      <p>${id === 'C' ? 'Если подключение зависло, во время Connecting удерживайте IO0 на MB, нажмите и отпустите RST, затем отпустите IO0.' : 'Для ручного входа в загрузчик удерживайте BOOT при подключении USB. После записи проверьте номер порта.'} <a href="${docs('firmware/README.md')}" target="_blank">Сборка из исходников и диагностика</a></p>
    </details></section>`;
    return window.mountSimulator($('#sim'), id);
  }
  function cloud() {
    content.innerHTML = `<div class="panel network">
   ${[
     ['camera', kit.board, 'Фото после подтверждения'],
     ['server', 'Ваш сервер в РФ', 'HTTPS и токен устройства'],
     ['cloud', 'Yandex AI Studio', 'Qwen3.6-35B-A3B'],
   ]
     .map(
       ([ico, title, line]) =>
         `<div><span class="part-icon">${icon(ico)}</span><div><b>${title}</b><p>${line}</p></div></div>`,
     )
     .join(icon('arrow-right'))}</div>
   <div class="workbench cloud"><div class="panel"><h2>Настройка сервера</h2>
     <p>Для клиентов в России подготовлен сервер на Python с Caddy и Docker Compose. Понадобится свой домен, VPS и активный платёжный аккаунт Яндекса.</p>
     <h3>1. Подготовьте облако</h3><p>Направьте домен на VPS. Скопируйте файлы из ru-cloud по инструкции и запустите проверку в режиме mock. В этом режиме модель не вызывается.</p>
     <a class="link" target="_blank" href="${docs('ru-cloud/README.md')}">Инструкция по развёртыванию ${icon('external-link')}</a>
     <h3>2. Подключите модель</h3><p>Создайте сервисный аккаунт с ролью ai.languageModels.user и ключом для yc.ai.languageModels.execute. Храните ключ только на сервере. Включите AI_MODE=yandex и проверьте пробный снимок.</p>
     <a class="link" target="_blank" href="https://aistudio.yandex.ru/ru/docs/ai-studio/pricing">Тарифы Yandex AI Studio ${icon('external-link')}</a>
     <h3>3. Выдайте доступ</h3><p>Выполняйте сгенерированные команды из папки проекта в настроенном окружении Python. Для каждого устройства используйте отдельный ID и обновляйте реестр на VPS с одного доверенного компьютера.</p>
     <p>По умолчанию доступно до 30 запросов за сутки на камеру и до 150 на сервер. После перезапуска сервера счётчики сбрасываются.</p></div>
    <section class="panel configure"><h2>Подключить устройство</h2><p>Генератор команд для Windows. Данные остаются в браузере.</p>
    <label>Домен сервера<input id="host" value="server.example.ru" spellcheck="false" maxlength="128"></label>
    <div class="fields"><label>ID камеры<input id="device" value="cam01" maxlength="48"></label><label>USB-порт<input id="port" value="COM5" maxlength="7"></label></div>
    <div id="commands"></div><p>Пример использует пользователя admin. Замените его своим логином на VPS. Команда push заменяет реестр на сервере локальной копией. Сначала установите <a href="#firmware/${id}">прошивку ${id}</a>.</p></section>
   </div><div class="note">${icon('info')}В облачном режиме фото обрабатывает внешний сервис. Снимайте только свои задания без имён и лиц. Работу на реальном аккаунте и в сети клиента нужно проверить перед выдачей устройства.</div>`;
    function update() {
      const host = $('#host').value.trim().toLowerCase(),
        device = $('#device').value.trim(),
        port = $('#port').value.trim().toUpperCase();
      if (
        !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(host) ||
        !/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,47}$/.test(device) ||
        !/^COM[1-9]\d{0,3}$/.test(port)
      ) {
        $('#commands').textContent = 'Введите домен без https://, ID латиницей или цифрами и порт вида COM5.';
        return;
      }
      $('#commands').innerHTML =
        `<h4>Создать токен и обновить сервер</h4>${cmd(`python ru-cloud/devices.py add ${device}\npython ru-cloud/devices.py push admin@${host}`)}
      <h4>Настроить по USB</h4>${cmd(`python tools/device.py ru --host ${host} --port ${port} --device ${device}`)}
      <details><summary>Отозвать доступ ${icon('chevron-down')}</summary>${cmd(`python ru-cloud/devices.py revoke ${device}\npython ru-cloud/devices.py push admin@${host}`)}</details>`;
    }
    $('.configure').addEventListener('input', update);
    update();
  }
  content.addEventListener('click', async (e) => {
    const b = e.target.closest('.cmd button');
    if (!b) return;
    const pre = b.previousElementSibling;
    try {
      await navigator.clipboard.writeText(pre.textContent);
    } catch {
      const sel = getSelection();
      sel.selectAllChildren(pre);
      if (!document.execCommand('copy')) {
        b.title = 'Скопируйте выделенный текст';
        return;
      }
    }
    b.innerHTML = icon('check');
    setTimeout(() => (b.innerHTML = icon('copy')), 1450);
  });
  function render() {
    cleanup?.();
    const [p, i] = location.hash.slice(1).split('/');
    tab = Object.hasOwn(pages, p) ? p : 'build';
    id = Object.hasOwn(kits, i) ? i : 'A';
    kit = kits[id];
    document.title = pages[tab][2] + ' · ' + id + ' · StudyCam';
    $('h1').textContent = pages[tab][2];
    $('.nav').innerHTML = Object.entries(pages)
      .map(
        ([key, [sym, title]]) =>
          `<a href="#${key}/${id}" ${key === tab ? 'aria-current="page"' : ''}>${icon(sym)}${title}</a>`,
      )
      .join('');
    $('.variants').innerHTML = Object.entries(kits)
      .map(
        ([key, v]) =>
          `<a href="#${tab}/${key}" ${key === id ? 'aria-current="true"' : ''}><b>${key}</b>${v.name}</a>`,
      )
      .join('');
    cleanup = { build, scheme, firmware, cloud }[tab]();
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', render);
  render();
})();
