import { buildServer } from './server.js';
import { JsonStore } from './store.js';

const PORT = Number(process.env.PORT ?? 8787);
const HOST = process.env.HOST ?? '0.0.0.0';
const DATA_FILE = process.env.DATA_FILE ?? new URL('../data/db.json', import.meta.url).pathname;

const store = new JsonStore(DATA_FILE);
const server = buildServer(store, { log: (m) => console.log(new Date().toISOString(), m) });

server.listen(PORT, HOST, () => {
  console.log(`carniceria-server escuchando en http://${HOST}:${PORT}`);
  if (store.data.users.length === 0) {
    console.log('No hay usuarios. Crea uno con: npm run create-user -- <usuario> <pin> <dueno|bodega|caja>');
  }
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
