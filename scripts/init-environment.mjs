import { randomBytes } from 'node:crypto';
import { writeFile } from 'node:fs/promises';

const file = new URL('../deployment/.env', import.meta.url);
const content = [
  '# Local credentials. Do not commit or share this file.',
  `MYSQL_ROOT_PASSWORD=${randomBytes(24).toString('hex')}`,
  'MYSQL_USER=fanfei',
  `MYSQL_PASSWORD=${randomBytes(24).toString('hex')}`,
  `REDIS_PASSWORD=${randomBytes(24).toString('hex')}`,
  `LILI_JWT_SECRET=${randomBytes(32).toString('base64')}`,
  ''
].join('\n');
try {
  await writeFile(file, content, { flag: 'wx', mode: 0o600 });
  console.log('Created deployment/.env with unique local credentials. Keep it private.');
} catch (error) {
  if (error.code !== 'EEXIST') throw error;
  console.log('deployment/.env already exists; kept existing credentials.');
}
