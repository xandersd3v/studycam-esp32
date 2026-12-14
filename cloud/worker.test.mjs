import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync, copyFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import worker from './worker.mjs';

const token = randomBytes(24).toString('hex');
const jpeg = Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAAIAAgBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAAB//EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8Af3//2Q==','base64');
function send({ headers, url = 'https://example.invalid/ask', body = jpeg, method = 'POST', env, output = 'Подсказка' } = {}) {
  const req = new Request(url, { method, body: method === 'GET' ? undefined : body,
    headers: { 'Content-Type': 'image/jpeg', Authorization: 'Bearer ' + token, ...headers } });
  const calls = [];
  const bindings = {
    DEVICE_TOKEN: token,
    AI: { run: async (model, input) => {
      calls.push({ model, input });
      return { choices: [{ message: { content: output } }] };
    } },
    ASK_LIMIT: { limit: async () => ({ success: true }) },
    ...env,
  };
  return worker.fetch(req, bindings).then(res => ({ res, calls }));
}

test('Получает байты JPEG, по умолчанию запрашивает подсказку', async () => {
  const { res, calls } = await send({ headers: { 'content-length': String(jpeg.length) } });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('Content-Type'), 'text/plain; charset=utf-8');
  assert.match(res.headers.get('Cache-Control'), /no-store/);
  assert.equal(await res.text(), 'Подсказка');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].model, '@cf/google/gemma-4-26b-a4b-it');
  const content = calls[0].input.messages[1].content;
  assert.match(content[0].text, /без готового ответа/);
  assert.equal(content[1].image_url.url, 'data:image/jpeg;base64,' + jpeg.toString('base64'));
  assert.equal(JSON.stringify(calls[0]).includes(token), false);
});
test('Режим решения возвращает читаемый текст', async () => {
  const { res, calls } = await send({ headers: { 'X-Study-Mode': 'solve' }, output: '<think>лишнее</think>\n**2 × 3**  =  6' });
  assert.match(calls[0].input.messages[1].content[0].text, /решение/);
  assert.equal(await res.text(), '2 * 3 = 6');
});
test('Ошибки до вызова модели', async () => {
  for (const [options, status] of [
    [{env:{DEVICE_TOKEN:undefined}}, 503], [{env:{ASK_LIMIT:undefined}}, 503], [{env:{AI:undefined}}, 503],
    [{headers:{Authorization:''}}, 401], [{headers:{Authorization:'Bearer ' + randomBytes(24).toString('hex')}}, 401],
    [{url:'http://example.invalid/ask'},400], [{method:'GET'},405], [{url:'https://example.invalid/other'},404],
    [{headers:{'X-Study-Mode':'toString'}},400], [{headers:{'Content-Type':'application/json'}},415],
    [{body:null},400], [{body:jpeg.subarray(0, jpeg.length-2)},400], [{body:Buffer.alloc(200)},400],
    [{body:Buffer.alloc(524289)},413], [{headers:{'Content-Length':'524289'}},413],
    [{headers:{'Content-Length':'abc'}},400], [{headers:{'Content-Length':'200'}},400],
    [{env:{ASK_LIMIT:{limit:async () => ({success:false})}}},429],
    [{env:{ASK_LIMIT:{limit:async () => { throw Error('test'); }}}},503],
  ]) {
    const { res, calls } = await send(options);
    assert.equal(res.status, status);
    assert.deepEqual(calls, []);
    assert.equal((await res.text()).includes(token), false);
  }
});
test('Лимиты UTF-8, непустой ответ и защита от утечки деталей сбоя', async () => {
  for (const output of ['ё'.repeat(900), '𝑥'.repeat(800), 'я'.repeat(600)]) {
    const { res } = await send({ output });
    const text = await res.text();
    assert.ok([...text].length <= 600 && Buffer.byteLength(text) <= 1800 && !text.includes('�'));
    assert.equal(text.endsWith('...'), output.length > 600);
  }
  const { res } = await send({ env: { AI: { run: async () => { throw new Error(token); } } } });
  assert.equal(res.status, 502);
  assert.ok(!(await res.text()).includes(token));
  assert.equal((await send({output:'   '})).res.status, 502);
  assert.equal((await send({output:'<think>...'})).res.status, 502);
});
test('Создание токена повторяемо, токен не попадает в консоль', () => {
  const work = fileURLToPath(new URL('./.wrangler/', import.meta.url));
  mkdirSync(work, { recursive: true });
  const dir = mkdtempSync(join(work, 'test-'));
  try {
    copyFileSync(new URL('./init.mjs', import.meta.url), join(dir, 'init.mjs'));
    const run = () => execFileSync(process.execPath, ['init.mjs'], { cwd: dir, encoding: 'utf8' });
    const read = () => JSON.parse(readFileSync(join(dir, 'state', 'secrets.json'), 'utf8')).DEVICE_TOKEN;
    const first = run(), secret = read();
    assert.match(secret, /^[a-f0-9]{48}$/);
    assert.ok(!first.includes(secret) && !run().includes(secret));
    assert.equal(secret, read());
  } finally {
    rmSync(dir, {recursive:true, force:true});
  }
});
