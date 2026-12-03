# Dependency RFCs

Cada dependencia de ejecución tiene su `[DEPENDENCY RFC]`. Las del template de Expo
(`expo`, `react`, `react-native`, `expo-status-bar`) se asumen como base.

---

## [DEPENDENCY RFC] expo-sqlite (+ SQLCipher)
- **Propósito:** base local offline-first (productos, movimientos, ventas, cierres, outbox).
- **Permisos del SO:** ninguno. El archivo vive en el sandbox privado de la app.
- **Seguridad:** se activa `useSQLCipher: true` (AES-256). La llave (256 bits, CSPRNG) se guarda
  en Keychain/KeyStore. Consultas siempre con parámetros enlazados (sin SQL injection).
- **Riesgo:** SQLCipher requiere build nativo; no corre en Expo Go. Aceptado.
- **Alternativas:** WatermelonDB, op-sqlite (más complejas de configurar), AsyncStorage (sin cifrado → rechazado).

## [DEPENDENCY RFC] expo-secure-store
- **Propósito:** token de sesión, perfil y llave de la base de datos.
- **Permisos:** `USE_BIOMETRIC` solo si se usa `requireAuthentication` (no se usa). iOS: Face ID description.
- **Seguridad:** iOS Keychain / Android KeyStore. `WHEN_UNLOCKED_THIS_DEVICE_ONLY`: no se migra a
  otro dispositivo ni a respaldos. El plugin agrega reglas de exclusión de backup.
- **Alternativas:** react-native-keychain (equivalente, fuera del ecosistema Expo).

## [DEPENDENCY RFC] expo-local-authentication
- **Propósito:** huella / Face ID / PIN del teléfono para ver costos y ganancias y cerrar el día.
- **Permisos:** Android `USE_BIOMETRIC`, `USE_FINGERPRINT`; iOS `NSFaceIDUsageDescription`.
- **Seguridad:** la app nunca recibe datos biométricos, solo éxito/fracaso del SO.
  `disableDeviceFallback: false` para teléfonos sin biometría (usa PIN del equipo).

## [DEPENDENCY RFC] expo-image-picker
- **Propósito:** foto de la hoja del cuaderno / factura como respaldo de cada movimiento.
- **Permisos:** solo cámara. `photosPermission: false` y `microphonePermission: false`; además
  `RECORD_AUDIO` y almacenamiento externo están en `blockedPermissions`.
- **Seguridad:** `exif: false` (sin GPS ni metadatos). La imagen se guarda en base64 dentro de la base
  cifrada; no se sube al servidor.
- **Alternativas:** expo-camera (UI propia, más código y mismo permiso).

## [DEPENDENCY RFC] expo-crypto
- **Propósito:** UUID v4, bytes aleatorios para las llaves y **AES-256-GCM** para el cifrado por
  registro (capa 1), que funciona en Expo Go.
- **Permisos:** ninguno. Usa el CSPRNG y las primitivas criptográficas del SO (CryptoKit en iOS,
  `javax.crypto` en Android). No se implementa criptografía propia: solo el formato del sobre
  (`v1:` + IV|cifrado|tag) y la codificación UTF-8.

## [DEPENDENCY RFC] @react-native-community/netinfo
- **Propósito:** detectar corte/retorno de red para el estado `offline` y disparar la sincronización.
- **Permisos:** `ACCESS_NETWORK_STATE` (normal, sin diálogo). No accede a SSID ni ubicación
  (no se usa `shouldFetchWiFiSSID`).

## [DEPENDENCY RFC] @react-navigation/native, native-stack, bottom-tabs (+ react-native-screens, react-native-safe-area-context)
- **Propósito:** grafo de navegación por rol.
- **Permisos:** ninguno.
- **Seguridad:** se usa en vez de Expo Router a propósito: Expo Router hace que **cada ruta sea un
  deep link** y exige un `scheme`. Aquí no se configura `linking` → no hay deep links que un
  atacante pueda invocar con un intent o URL.

## [DEPENDENCY RFC] expo-build-properties
- **Propósito:** activar R8/ProGuard (`enableMinifyInReleaseBuilds`) y reducir recursos en release.
- **Permisos:** ninguno (solo build).

## [DEPENDENCY RFC] expo-symbols
- **Propósito:** íconos nativos — SF Symbols en iOS y Material Symbols en Android — en lugar de
  emojis (registro único en `src/ui/icons.ts`).
- **Permisos:** ninguno. Solo dibuja; no hace red ni lee datos.
- **Alternativas:** `@expo/vector-icons` (fuentes de íconos, se ven menos nativos; el skill
  `expo-native-ui` recomienda expo-symbols).

## [DEPENDENCY RFC] expo-haptics
- **Propósito:** vibración de resultado (guardado / error), una por acción y siempre con un aviso
  visual. Solo se llama desde ViewModels vía `src/hardware/haptics.ts`.
- **Permisos:** Android `VIBRATE` (permiso normal, sin diálogo; ya lo declara Expo). iOS ninguno.
- **Seguridad:** ninguna superficie: no recibe datos.

## [DEPENDENCY RFC] @expo/ui
- **Propósito:** controles nativos reales (SwiftUI en iOS, Jetpack Compose en Android): `Switch` y
  `Picker` en el formulario de productos. Funciona en Expo Go.
- **Permisos:** ninguno.
- **Alternativas:** `Switch` de React Native (no es el control nativo completo); `@react-native-picker/picker`.

## [DEPENDENCY RFC] react-native-reanimated + react-native-worklets
- **Propósito:** micro-animaciones en el hilo de UI: escala al presionar (transición CSS de 120 ms)
  y fundido de entrada de los avisos (200 ms). Respeta "reducir movimiento" del sistema.
- **Permisos:** ninguno. `babel-preset-expo` configura el plugin de worklets solo.
- **Seguridad:** ninguna superficie: no maneja datos.
- **Alternativas:** `Animated` de React Native (no corre en el hilo de UI para todo; el skill
  `expo-animation` lo descarta).

## [DEPENDENCY RFC] expo-font + @expo-google-fonts/fraunces + @expo-google-fonts/inter
- **Propósito:** identidad visual "libro contable": Fraunces (serif) para cifras y títulos, Inter
  para la interfaz. Solo se importan los 6 pesos usados (`src/ui/theme/fonts.ts`).
- **Permisos:** ninguno. Las fuentes van **empaquetadas** en la app: no se descargan de Google en
  tiempo de ejecución (sin red, sin rastreo). Licencia SIL Open Font License 1.1.
- **Riesgo:** +≈1.2 MB de assets. Si la carga falla, la app sigue con las fuentes del sistema.

## Dependencias de desarrollo
`jest`, `jest-expo`, `@types/jest`, `@types/node` (solo para las pruebas que usan WebCrypto de Node), `typescript`: no se incluyen en el binario.

`react-native-web`, `react-dom`, `@expo/metro-runtime`: solo para la **vista previa de diseño** en
navegador (`preview/README.md`). Con `PREVIEW=1` Metro reemplaza los ViewModels por datos de
ejemplo; sin esa variable no cambia nada. Verificado: los datos de ejemplo no aparecen en el
bundle de Android/iOS.

## Servidor (`server/`)
**Cero dependencias**: solo módulos nativos de Node (`node:http`, `node:crypto`, `node:fs`, `node:test`).
