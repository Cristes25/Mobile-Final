// Uso: npm run create-user -- <usuario> <pin> <dueno|bodega|caja>
// No hay usuarios ni PINs por defecto en el código.
import { ROLES, hashPin } from '../src/auth.js';
import { JsonStore } from '../src/store.js';

const [username, pin, role] = process.argv.slice(2);
if (!username || !/^[a-z0-9._-]{2,30}$/.test(username) || !/^\d{4,8}$/.test(pin ?? '') || !ROLES.includes(role)) {
  console.error('Uso: npm run create-user -- <usuario> <pin 4-8 dígitos> <dueno|bodega|caja>');
  console.error('El usuario va en minúsculas, sin espacios.');
  process.exit(1);
}

const file = process.env.DATA_FILE ?? new URL('../data/db.json', import.meta.url).pathname;
const store = new JsonStore(file);
const { salt, hash } = await hashPin(pin);
store.upsertUser({ username, role, salt, hash });
console.log(`Usuario "${username}" (${role}) guardado.`);
