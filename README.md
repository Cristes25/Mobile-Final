# Carnicería Control 🥩

App móvil (React Native + Expo) para llevar el **inventario de los cuartos fríos, las ventas y el
cierre del día** de una carnicería en Nicaragua que hoy lo hace en cuadernos.

Proyecto final COP3655 — offline-first, MVVM, SQLite cifrado, KeyStore/Keychain, biometría y cámara.

## Qué hace
| Quién | Antes (cuaderno) | Ahora (app) |
|---|---|---|
| Bodega | Anota lo que descarga del cuarto frío | **Bodega → + Salida**: producto, libras, cuarto frío, foto de la hoja |
| Bodega | Anota lo que llega del proveedor | **Bodega → + Entrada**: libras y costo, foto de la factura |
| Caja | Cobra | **Ventas → + Nueva venta**: libras, precio, efectivo/transferencia/crédito |
| Dueño | Suma todo a mano en la noche | **Cierre** (con huella): venta, costo, ganancia, margen, sobrante/merma por corte y cuadre de caja |

Funciona **sin internet**: todo se guarda cifrado en el teléfono y se sincroniza solo cuando vuelve la red.
Puede usarse en un solo teléfono (sin servidor) o en varios (bodega, caja, dueño) con el servidor de `server/`.

## Requisitos
- Node 20+
- Android Studio (emulador) o Xcode. **No sirve Expo Go**: SQLCipher necesita un build de desarrollo.

## Correr
```bash
npm install
```
```bash
npx expo run:android
```

### Con servidor (varios teléfonos)
1. En otra terminal, levantar la carpeta `server/` (ver `server/README.md`) y crear usuarios.
2. Crear `.env.local` con la URL del servidor (no es secreta). En el emulador de Android,
   la PC es `10.0.2.2`:
   ```bash
   echo "EXPO_PUBLIC_API_URL=http://10.0.2.2:8787" > .env.local
   ```
3. Volver a correr `npx expo run:android`.

Sin `EXPO_PUBLIC_API_URL`, la app arranca en modo **solo este teléfono**.

## Pruebas
```bash
npm test
```
```bash
npm run typecheck
```

## Documentación
- [`CLAUDE.md`](CLAUDE.md): constitución del sistema (reglas para el código generado por IA)
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md): capas MVVM, grafo de navegación, máquina de estados, sincronización y guion de la demo sin red
- [`docs/SECURITY_AUDIT.md`](docs/SECURITY_AUDIT.md): preparación para el Red-Team
- [`docs/DEPENDENCY_RFC.md`](docs/DEPENDENCY_RFC.md): RFC de cada dependencia
