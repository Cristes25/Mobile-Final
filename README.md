# Carnicería Control 🥩

App móvil (React Native + Expo) para llevar el **inventario de los cuartos fríos, las ventas y el
cierre del día** de una carnicería en Nicaragua que hoy lo hace en cuadernos.

Proyecto final COP3655 — offline-first, MVVM, SQLite cifrado, KeyStore/Keychain, biometría y cámara.

![Pantallas de Carnicería Control — estilo libro contable](docs/screenshots/libro-contable.png)

## Qué hace
| Quién | Antes (cuaderno) | Ahora (app) |
|---|---|---|
| Bodega | Anota lo que descarga del cuarto frío | **Bodega → + Salida**: producto, libras, cuarto frío, foto de la hoja |
| Bodega | Anota lo que llega del matadero | **Bodega → + Entrada**: libras y costo, foto de la factura |
| Caja | Recibe la carne en el mostrador | **Recibir**: confirma cuántas libras llegaron de cada salida; si no cuadra, anota por qué |
| Caja | Cobra | **Ventas → + Nueva venta**: libras, precio, efectivo/transferencia/crédito |
| Dueño | Suma todo a mano en la noche | **Cierre** (con huella): venta, costo, ganancia, margen, faltante bodega→caja, sobrante por corte y cuadre de caja |
| Dueño | Calcula a ojo cuánto pedir | **Pedido** (con huella): sugerencia por corte según lo vendido en 7 días y lo que queda en el cuarto frío; se ajusta y se manda por WhatsApp |

Pestañas por rol: **bodega** → Inicio, Bodega · **caja** → Inicio, Recibir, Ventas ·
**dueño** → Inicio, Bodega, Ventas, Cierre, Pedido (Productos y precios está dentro de Pedido).

Funciona **sin internet**: todo se guarda cifrado en el teléfono y se sincroniza solo cuando vuelve la red.
Puede usarse en un solo teléfono (sin servidor) o en varios (bodega, caja, dueño) con el servidor de `server/`.

## Dos formas de correrla

| | **Opción 1: Expo Go** (rápida) | **Opción 2: build nativo** (entrega final) |
|---|---|---|
| Necesitas | Node 20+ y la app **Expo Go** en el teléfono | Node 20+ y Android Studio (o una Mac con Xcode) |
| Cifrado | Capa 1: cada registro con AES-256-GCM | Capas 1 + 2: AES-256-GCM + SQLCipher (archivo completo) |
| Comando | `npx expo start` | `npx expo run:android` |

En las dos se ve en **Inicio → Protección de datos** qué capas están activas.

### Opción 1: Expo Go (iPhone o Android)
1. Instala **Expo Go** desde la App Store o Play Store.
2. La PC y el teléfono deben estar en la **misma red Wi-Fi**.
3. En la carpeta del proyecto:
   ```bash
   npm install
   ```
   ```bash
   npx expo start
   ```
4. En iPhone, escanea el código QR con la **Cámara**; en Android, desde Expo Go.

Si el teléfono no conecta (redes de universidad o con aislamiento de clientes), usa un túnel:
```bash
npx expo start --tunnel
```

### Opción 2: build nativo (Android)
Con el emulador de Android Studio abierto:
```bash
npm install
```
```bash
npx expo run:android
```
La primera vez tarda varios minutos. Mantén el proyecto fuera de OneDrive y en una ruta corta (por ejemplo `C:\dev\Mobile-Final`).

### Opción 3: APK en un teléfono Android (sin Android Studio)
EAS compila la app en la nube con las dos capas de cifrado (SQLCipher incluido) y da un enlace/QR
para instalar el `.apk`. Usa minutos del plan gratuito de EAS; la cola puede tardar, hazlo con días de anticipación.
```bash
npx eas-cli@latest login
```
```bash
npx eas-cli@latest build -p android --profile preview
```
En el teléfono: abrir el enlace, descargar el APK y permitir "instalar apps desconocidas".

### Con servidor (varios teléfonos)
1. En otra terminal, levantar la carpeta `server/` (ver `server/README.md`) y crear usuarios.
2. Crear `.env.local` con la URL del servidor (no es secreta):
   - Emulador de Android: la PC es `10.0.2.2` → `EXPO_PUBLIC_API_URL=http://10.0.2.2:8787`
   - Teléfono real con Expo Go: la IP de tu PC en el Wi-Fi (ver `ipconfig`) → `EXPO_PUBLIC_API_URL=http://192.168.1.50:8787`
3. Volver a arrancar la app.

Sin `EXPO_PUBLIC_API_URL`, la app arranca en modo **solo este teléfono**.

## Vista previa de diseño (sin teléfono)
```bash
PREVIEW=1 npx expo start --web
```
Muestra las pantallas reales con datos de ejemplo. Detalles en [`preview/README.md`](preview/README.md).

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
