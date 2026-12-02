# Arquitectura

## El problema
Hoy, en la carnicería:
1. **Bodega** anota en un cuaderno cada descarga de carne de los cuartos fríos al mostrador.
2. **Caja** cobra y guarda el dinero.
3. Al final del día se pasa el cuaderno y se suma a mano para sacar costo, venta y ganancia.

La app reemplaza los cuadernos: cada persona anota en su teléfono (aunque no haya internet) y
el cierre del día se calcula solo.

## Capas (MVVM)

```
View (src/ui)            pantallas y componentes, sin I/O
   │  usa
ViewModel (src/viewmodels) hooks: estado de pantalla + acciones
   │  llama
Model
 ├─ domain/   cálculos puros (cierre, existencias, dinero)      ← 100% probado
 ├─ data/
 │   ├─ secure/       Keychain / KeyStore + cifrado por registro (AES-256-GCM)
 │   ├─ db/           SQLite (+ SQLCipher en builds nativos) + migraciones
 │   ├─ repositories/ lecturas/escrituras + outbox en la misma transacción
 │   ├─ remote/       apiClient (nunca lanza), authApi, syncApi
 │   └─ sync/         SyncEngine (puro, probado) + SyncManager (ciclo de vida)
 └─ hardware/  biometría, cámara
```

## Grafo de navegación

```mermaid
flowchart TD
  Start((App)) --> S{Sesión}
  S -- cargando --> Splash
  S -- sin sesión --> Login
  S -- con sesión --> Tabs
  Login -- usuario+PIN / solo este teléfono --> Tabs
  Tabs --> Inicio
  Tabs --> Bodega --> MovementForm & MovementDetail
  Tabs --> Recibir --> ReceptionForm
  Tabs --> Ventas --> SaleForm
  Tabs --> Cierre{{"Cierre (biometría)"}}
  Tabs --> Pedido{{"Pedido (biometría)"}} --> Products --> ProductForm
```

Pestañas por rol: **bodega**: Inicio + Bodega · **caja**: Inicio + Recibir + Ventas ·
**dueño**: Inicio + Bodega + Ventas + Cierre + Pedido. En modo "solo este teléfono" el dueño también ve Recibir.

## Flujo de la carne
```mermaid
flowchart LR
  M[Matadero] -- Entrada --> CF[(Cuarto frío)]
  CF -- "Salida (bodega anota)" --> T{{Traslado}}
  T -- "Recepción (caja confirma libras)" --> MO[Mostrador]
  MO -- Venta --> C[Cliente]
  CF -. existencia .-> P[Pedido sugerido]
  MO -. ventas 7 días .-> P
  P -- WhatsApp --> M
```
- **Faltante bodega → caja** = libras de la salida − libras confirmadas por caja. Si hay diferencia,
  caja debe escribir una nota. Cada salida se confirma una sola vez (registro inmutable).
- **Pedido sugerido** por corte = promedio diario vendido en los últimos 7 días completos
  (sin contar hoy; los días sin ventas cuentan como 0) × días que debe durar el pedido − existencia
  en el cuarto frío, redondeado hacia arriba. El dueño ajusta las cantidades y lo comparte;
  el mensaje no lleva precios ni costos.

## Máquina de estados de pantalla

```mermaid
stateDiagram-v2
  [*] --> Loading
  Loading --> Success: base local OK
  Loading --> Error: falla la base local
  Success --> Offline: se pierde la red
  Offline --> Success: vuelve la red
  Error --> Loading: Reintentar
```
`Offline` conserva los datos (vienen de la base local) y muestra cuántos cambios faltan por subir.

Formularios: `editing → saving → saved | error`. Sincronización: `idle ⇄ syncing → offline | error | unauthorized`.

## Almacenamiento cifrado (dos capas)

| | Expo Go | Build nativo |
|---|---|---|
| Capa 1: cada registro cifrado con AES-256-GCM | ✓ | ✓ |
| Capa 2: archivo completo cifrado con SQLCipher | — | ✓ |

Cada fila guarda `payload = "v1:" + base64(IV | cifrado | tag)`. El contexto `tabla:id` va como
datos autenticados (AAD). Solo ids y fechas quedan en claro para poder buscar por día. Los cálculos
(cierre, existencias) ya se hacen en el código de la app, así que la base no necesita leer los números.
Los registros descifrados se guardan en una caché en memoria por texto cifrado, para no
descifrar todo el historial en cada recarga.

## Sincronización offline-first
1. Cada escritura guarda la entidad **y** un registro en `sync_outbox` en una sola transacción.
2. `SyncManager` sincroniza cuando: vuelve la red, la app vuelve a primer plano, hay datos nuevos
   (con retraso de 1.5 s) o cada 60 s en primer plano.
3. `SyncEngine` sube el outbox por lotes; solo borra lo que el servidor aceptó. Luego baja los
   cambios de los otros teléfonos desde el último `cursor`.
4. Conflictos: ventas y movimientos son **inmutables** (ids UUID → sin conflictos); productos y
   cierres usan *last-writer-wins* por `updatedAt`/`closedAt`.

## Ciclo de vida y memoria
| Evento | Qué pasa |
|---|---|
| Rotación | Android no recrea la Activity (`configChanges` incluye `orientation|screenSize`); el estado de React se conserva. |
| Segundo plano | Se detiene el timer de sync; se bloquean costos/ganancias. |
| Volver a primer plano | Sincroniza de inmediato. |
| Salir de una pantalla | `useEffect` cleanup: se cancelan suscripciones; respuestas tardías se descartan. |
| Cerrar sesión | `SyncProvider` se desmonta → `SyncManager.dispose()` (abort, timers, listeners). |
| Corte de red a mitad de sync | `AbortController` cancela; el outbox queda intacto. |

## Guion de la demo "Offline Drop" (10%)
1. Iniciar el servidor (`server/`) y entrar con el usuario `dueno` en el emulador (o en el iPhone con Expo Go).
   En Inicio, la tarjeta **Protección de datos** muestra qué capas de cifrado están activas.
2. Mostrar Inicio: sincronización **● Al día**.
3. **Cortar la red** (modo avión en el emulador o `adb shell svc wifi disable && adb shell svc data disable`).
4. Aparece el aviso amarillo "Sin conexión…". Registrar una salida de bodega con foto y dos ventas.
   El contador muestra "3 pendientes". Rotar la pantalla en medio del formulario: no se pierde nada.
5. Mandar la app a segundo plano y volver: el cierre pide huella otra vez.
6. Abrir **Cierre**: la venta, el costo y la ganancia ya están calculados con los datos locales.
7. **Restaurar la red**: en segundos pasa a "Sincronizando…" → "Al día", 0 pendientes.
8. En la pizarra: explicar outbox + transacción + cursor (secciones anteriores), y mostrar
   `src/__tests__/syncEngine.test.ts` (prueba "corte de red a mitad").
