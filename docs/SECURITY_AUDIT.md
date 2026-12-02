# Auditoría de seguridad móvil (preparación para el Red-Team)

| Vector que busca el Red-Team | Mitigación | Dónde |
|---|---|---|
| Llaves de API embebidas en el binario | No existen. La app solo conoce la URL pública del servidor (`EXPO_PUBLIC_API_URL`). Cualquier servicio externo se llama desde `server/` (proxy) con llaves en variables de entorno del servidor. | `src/data/remote/apiClient.ts` |
| Token en texto plano | Token aleatorio de 256 bits guardado en Keychain/KeyStore (`WHEN_UNLOCKED_THIS_DEVICE_ONLY`). En el servidor solo se guarda su SHA-256 y vence a los 7 días. | `secureStorage.ts`, `server/src/auth.js` |
| SQLite sin cifrar | **Dos capas.** Capa 1 (siempre, también en Expo Go): cada registro se guarda cifrado con AES-256-GCM (`expo-crypto`), con el contexto `tabla:id` como datos autenticados → un registro manipulado o copiado a otra fila no descifra. Capa 2 (builds nativos): SQLCipher cifra el archivo completo. Dos llaves distintas de 256 bits del CSPRNG, solo en Keychain/KeyStore. La pantalla Inicio muestra qué capas están activas. | `src/data/secure/recordCipher.ts`, `src/data/db/database.ts`, `app.json` |
| Manipulación de la base local | AES-GCM autentica cada registro: un byte cambiado → `RecordIntegrityError` y la pantalla pasa a estado de error (no se usan datos alterados). Probado en `recordCipher.test.ts`. | `src/data/secure/recordCipher.ts` |
| Extracción por backup (`adb backup`, iCloud) | `allowBackup: false`; reglas de exclusión de expo-secure-store; ítems `THIS_DEVICE_ONLY`. | `app.json` |
| Deep links / intents vulnerables | No hay `scheme` ni `linking`. El único intent-filter del manifiesto es MAIN/LAUNCHER (verificado con `npx expo config --type introspect`). | `RootNavigator.tsx` |
| Ingeniería inversa del binario | JS compilado a bytecode Hermes (`.hbc`); R8/ProGuard y shrink de recursos en release; no hay secretos que extraer. | `app.json` (expo-build-properties) |
| Tráfico interceptado | Builds *release*: Android 9+ bloquea HTTP en claro por defecto (React Native solo lo habilita en *debug*) y iOS ATS con `NSAllowsArbitraryLoads: false`. El servidor de producción va detrás de HTTPS. | `app.json` |
| Fuerza bruta de PIN | scrypt con sal por usuario; 5 fallos → bloqueo de 5 min por usuario+IP; comparación en tiempo constante; mismo tiempo de respuesta si el usuario no existe. | `server/src/auth.js`, `server.js` |
| Suplantación / escalada de rol | El servidor fija `recordedBy`/`closedBy` desde el token. Permisos por rol: bodega solo sube movimientos; caja solo ventas y recepciones; bodega y caja **no pueden bajar** cierres ni ganancias. Una recepción solo se acepta si coincide con una salida real (mismo corte y día). | `server/src/validate.js`, `server/src/server.js` |
| Datos maliciosos desde el servidor | La app valida cada cambio recibido antes de escribirlo. | `src/data/sync/validation.ts` |
| Fotos con ubicación | `exif: false`; sin permiso de galería; las fotos no salen del teléfono. | `src/hardware/camera.ts` |
| Mirar ganancias en un teléfono prestado | Cierre y Pedido (costos y ganancias) detrás de biometría; se re-bloquea al pasar a segundo plano. El pedido que se comparte por WhatsApp no incluye precios ni costos. | `OwnerLockProvider.tsx`, `formatOrderMessage` |
| Permisos excesivos | `RECORD_AUDIO`, almacenamiento externo y `SYSTEM_ALERT_WINDOW` bloqueados. | `app.json` |
| Errores que filtran información | El servidor nunca devuelve stack traces; la app muestra mensajes genéricos. | `server.js`, `apiClient.ts` |

## Riesgos aceptados / pendientes
- **Metadatos en claro (capa 1):** ids, fechas (`business_date`, `created_at`, `updated_at`) y el
  tipo de tabla quedan sin cifrar porque se usan para buscar y ordenar. Revelan *cuándo* hubo
  actividad, no *qué* ni *cuánto*: libras, costos, precios, notas, fotos y ganancias están cifrados.
  En builds nativos SQLCipher cifra también esos metadatos.
- **Expo Go:** sin SQLCipher (no está incluido en Expo Go). Queda la capa 1, que cumple
  "datos locales cifrados con llave en Keychain/KeyStore". La entrega final se recomienda en build nativo (ambas capas).
- **Root/jailbreak:** con el teléfono rooteado y desbloqueado, un atacante podría leer la llave en
  memoria. Mitigación futura: detección de root (requiere otra RFC).
- **Certificate pinning:** no implementado; depende de HTTPS estándar. Mejora futura.
- **Servidor en JSON:** adecuado para una sola carnicería. En producción poner el servidor detrás de
  HTTPS (p. ej. Caddy) y respaldar `data/db.json` cifrado.
- **Builds de desarrollo:** el build *debug* de React Native permite HTTP para conectarse a Metro
  y al servidor local en la demo. Los builds *release* no.
