# carniceria-server

Servidor proxy de sincronización para **Carnicería Control**. Sin dependencias externas (solo Node 20+).

- Inicio de sesión con usuario + PIN (scrypt, bloqueo tras 5 intentos).
- Tokens aleatorios de 256 bits; solo se guarda su hash; vencen a los 7 días.
- Sincronización `push`/`pull` con cursor; permisos por rol (dueño / bodega / caja).
- Las llaves de cualquier servicio externo futuro viven aquí, nunca en la app.

## Uso
Crear usuarios (no hay usuarios por defecto):
```bash
npm run create-user -- dueno 4821 dueno
```
```bash
npm run create-user -- bodega1 1357 bodega
```
```bash
npm run create-user -- caja1 2468 caja
```
Arrancar (puerto 8787):
```bash
npm start
```
Pruebas:
```bash
npm test
```

Los datos quedan en `data/db.json` (permisos 0600, ignorado por git). Variables: `PORT`, `HOST`, `DATA_FILE`.
En producción, ponerlo detrás de HTTPS (por ejemplo, Caddy o un túnel).
