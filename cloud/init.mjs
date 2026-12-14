import { randomBytes } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';

const folder = new URL('./state/', import.meta.url);
mkdirSync(folder, { recursive: true, mode: 0o700 });
const file = new URL('secrets.json', folder);
try {
  const settings = { DEVICE_TOKEN: randomBytes(24).toString('hex') };
  writeFileSync(file, JSON.stringify(settings) + '\n', { flag: 'wx', mode: 0o600 });
  console.log('Готово. Храни cloud/state/secrets.json только на своём компьютере.');
} catch (e) {
  if (e.code !== 'EEXIST') throw e;
  console.log('Файл cloud/state/secrets.json уже существует. Токен сохранён без изменений.');
}
