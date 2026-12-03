# Mobile Systems Constitution (CLAUDE.md)

App: **Carnicería Control** — inventario de cuartos fríos, ventas y cierre del día
para una carnicería en Nicaragua que hoy lleva todo en cuadernos.
Stack: Expo SDK 58 · React Native 0.88 · TypeScript · MVVM con hooks.

Estas reglas son obligatorias para cualquier código generado por IA en este proyecto.

## 1. PATTERN — MVVM únicamente
- **View** (`src/ui/**`): solo dibuja y llama funciones del ViewModel. PROHIBIDO
  importar `src/data/**`, `fetch`, `expo-sqlite`, `expo-secure-store` o módulos de hardware.
- **ViewModel** (`src/viewmodels/**`): hooks `useXxxViewModel` que exponen
  `ScreenState` (`loading | success | offline | error`) y acciones.
- **Model** (`src/domain/**` puro, `src/data/**` I/O, `src/hardware/**` APIs del sistema).
- Nunca poner lógica de red dentro de una vista.

## 1b. DISEÑO — un solo sistema (`src/ui/theme/` + `src/ui/components/`)
- Colores, espaciados, tipografía, radios, sombras y tiempos SOLO desde `src/ui/theme/`
  (`colors`, `spacing`, `type`, `radius`, `shadows`, `motion`). En pantallas PROHIBIDO: hex,
  `fontSize`, `fontWeight`, `borderRadius` numérico, `<Text>` crudo (usar `<AppText variant>`).
- Estilo "libro contable": papel crema, tinta vino, detalles dorados. Fraunces (serif) para cifras
  y títulos, Inter para la interfaz — vía variantes de `type`, nunca `fontFamily` en pantallas.
  La cifra principal de cada pantalla va en `<HeroCard>`; montos en filas con `<StatRow>` (línea guía).
- Fechas y horas SOLO con `formatLongDate` / `formatShortDate` / `formatTime` (español, hora de Nicaragua).
- Íconos con `<Icon name>` (registro `src/ui/icons.ts`: SF Symbols / Material). Nada de emojis en la UI.
- Revisar cambios visuales con la vista previa (`preview/README.md`) antes de darlos por terminados.
- Títulos de pantalla en el header nativo (`headerLargeTitleEnabled` en raíces de pestaña), no dentro de la pantalla.
- Filas de lista con `ListRow`; tarjetas tocables con `Card onPress` (feedback de presión incluido).
- Animación: solo transform/opacity, ≤ 200 ms, sin animar cambios de pestaña. Vibración: solo de
  resultado, desde el ViewModel (`useSubmitState` → `src/hardware/haptics.ts`), nunca desde una vista.
- Auditoría: `grep -rn "fontSize:\|fontWeight:\|fontFamily:" src/ui/screens src/ui/components` debe salir vacío.

## 2. RESILIENCE — try/catch + respaldo local
- Toda llamada de red pasa por `src/data/remote/apiClient.ts`, que **nunca lanza**:
  devuelve `ApiResult` (`ok | offline | timeout | unauthorized | ...`).
- La base local cifrada es la fuente de verdad. Escribir local primero; la
  sincronización usa el outbox (`sync_outbox`) y se reintenta sola.
- "Sin red" es el estado `offline`, no un error: la UI sigue mostrando datos locales.

## 3. KEYSTORE PROTECTION — cero llaves en texto plano
- Tokens, sesión y las llaves (SQLCipher + cifrado por registro) SOLO en `src/data/secure/secureStorage.ts`
  (iOS Keychain / Android KeyStore, `WHEN_UNLOCKED_THIS_DEVICE_ONLY`).
- PROHIBIDO: AsyncStorage, llaves en el código, `.env` con secretos, `console.log` de datos sensibles.
- La app no contiene llaves de terceros. `EXPO_PUBLIC_API_URL` es pública por diseño;
  cualquier secreto va en `server/` (proxy).

## 4. LIFECYCLE DISPOSAL — liberar todo al salir
- Cada `useEffect` que suscribe (NetInfo, AppState, `onDataChanged`, timers) DEBE devolver cleanup.
- Respuestas asíncronas tardías se descartan con `alive`/`generation` refs (sin setState tras desmontar).
- `SyncManager.dispose()` cancela peticiones en vuelo (`AbortController`), timers y listeners.
- Timers solo en primer plano y con red. Al ir a segundo plano se bloquean costos/ganancias.

## 5. DEPENDENCIES — protocolo RFC
- Ninguna dependencia nueva sin una sección `[DEPENDENCY RFC]` en `docs/DEPENDENCY_RFC.md`
  (permisos del SO, superficie de seguridad, alternativas).
- Instalar con `npx expo install <pkg>` (usar `EXPO_OFFLINE=1` si la red bloquea api.expo.dev).

## 6. SECURITY
- No registrar deep links: no definir `scheme` ni `linking` en React Navigation.
- `android.allowBackup = false`; minificación R8 en release; sin tráfico HTTP en claro.
- Base local en DOS capas: todo registro nuevo se guarda con `cipher.seal(contexto, valor)` y se lee con
  `cipher.open(...)` (AES-256-GCM, `src/data/secure/recordCipher.ts`). PROHIBIDO guardar datos del
  negocio en columnas en claro; solo ids y fechas para índices. SQLCipher es la segunda capa (builds nativos).
- Validar todo dato que venga del servidor (`src/data/sync/validation.ts`) antes de escribirlo.
- Fotos: solo cámara, sin EXIF, guardadas dentro de la base cifrada, nunca sincronizadas.

## Comandos
```bash
npm test               # pruebas (jest-expo)
npm run typecheck      # tsc --noEmit
npx expo start         # Expo Go (solo capa 1 de cifrado)
npx expo run:android   # build nativo (capas 1 + 2: SQLCipher)
```
Ejecutar `npm test` y `npm run typecheck` antes de dar una tarea por terminada.

## Convenciones del dominio
- Dinero en **centavos de córdoba** (enteros). Peso en **libras**.
- Fecha de negocio = hora de Nicaragua (UTC-6) → `businessDateOf()`.
- Textos de la UI en español nicaragüense sencillo.
- Expo cambia entre SDKs: verificar APIs en los `.d.ts` de `node_modules` o en
  https://docs.expo.dev/versions/v58.0.0/ antes de usarlas; no confiar en la memoria.
