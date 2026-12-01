# Auditoría de seguridad móvil (preparación para el Red-Team)

| Vector que busca el Red-Team | Mitigación | Dónde |
|---|---|---|
| Llaves de API embebidas en el binario | No existen. La app solo conoce la URL pública del servidor (`EXPO_PUBLIC_API_URL`). Cualquier servicio externo se llama desde `server/` (proxy) con llaves en variables de entorno del servidor. | `src/data/remote/apiClient.ts` |
| Token en texto plano | Token aleatorio de 256 bits guardado en Keychain/KeyStore (`WHEN_UNLOCKED_THIS_DEVICE_ONLY`). En el servidor solo se guarda su SHA-256 y vence a los 7 días. | `secureStorage.ts`, `server/src/auth.js` |
| SQLite sin cifrar | SQLCipher (AES-256). Llave de 32 bytes del CSPRNG, solo en Keychain/KeyStore. Se verifica la llave al abrir. | `src/data/db/database.ts`, `app.json` |
| Extracción por backup (`adb backup`, iCloud) | `allowBackup: false`; reglas de exclusión de expo-secure-store; ítems `THIS_DEVICE_ONLY`. | `app.json` |
| Deep links / intents vulnerables | No hay `scheme` ni `linking`. El único intent-filter del manifiesto es MAIN/LAUNCHER (verificado con `npx expo config --type introspect`). | `RootNavigator.tsx` |
| Ingeniería inversa del binario | JS compilado a bytecode Hermes (`.hbc`); R8/ProGuard y shrink de recursos en release; no hay secretos que extraer. | `app.json` (expo-build-properties) |
| Tráfico interceptado | Builds *release*: Android 9+ bloquea HTTP en claro por defecto (React Native solo lo habilita en *debug*) y iOS ATS con `NSAllowsArbitraryLoads: false`. El servidor de producción va detrás de HTTPS. | `app.json` |
| Fuerza bruta de PIN | scrypt con sal por usuario; 5 fallos → bloqueo de 5 min por usuario+IP; comparación en tiempo constante; mismo tiempo de respuesta si el usuario no existe. | `server/src/auth.js`, `server.js` |
| Suplantación / escalada de rol | El servidor fija `recordedBy`/`closedBy` desde el token. Permisos por rol: bodega solo sube movimientos, caja solo ventas; bodega y caja **no pueden bajar** cierres ni ganancias. | `server/src/validate.js` |
| Datos maliciosos desde el servidor | La app valida cada cambio recibido antes de escribirlo. | `src/data/sync/validation.ts` |
| Fotos con ubicación | `exif: false`; sin permiso de galería; las fotos no salen del teléfono. | `src/hardware/camera.ts` |
| Mirar ganancias en un teléfono prestado | Costos y ganancias detrás de biometría; se re-bloquea al pasar a segundo plano. | `OwnerLockProvider.tsx` |
| Permisos excesivos | `RECORD_AUDIO`, almacenamiento externo y `SYSTEM_ALERT_WINDOW` bloqueados. | `app.json` |
| Errores que filtran información | El servidor nunca devuelve stack traces; la app muestra mensajes genéricos. | `server.js`, `apiClient.ts` |

## Riesgos aceptados / pendientes
- **Root/jailbreak:** con el teléfono rooteado y desbloqueado, un atacante podría leer la llave en
  memoria. Mitigación futura: detección de root (requiere otra RFC).
- **Certificate pinning:** no implementado; depende de HTTPS estándar. Mejora futura.
- **Servidor en JSON:** adecuado para una sola carnicería. En producción poner el servidor detrás de
  HTTPS (p. ej. Caddy) y respaldar `data/db.json` cifrado.
- **Builds de desarrollo:** el build *debug* de React Native permite HTTP para conectarse a Metro
  y al servidor local en la demo. Los builds *release* no.
